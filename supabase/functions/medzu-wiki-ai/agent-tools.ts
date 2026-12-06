export const WIKI_AGENT_TOOLS = [
  {type:'function',function:{name:'inspect_article',description:'Изучи документ: метаданные, заголовки, длину и повторы.',parameters:{type:'object',properties:{},additionalProperties:false}}},
  {type:'function',function:{name:'find_in_article',description:'Найди термин или фразу в статье.',parameters:{type:'object',properties:{query:{type:'string',minLength:2,maxLength:160}},required:['query'],additionalProperties:false}}},
  {type:'function',function:{name:'get_section',description:'Прочитай один раздел по точному заголовку Markdown.',parameters:{type:'object',properties:{heading:{type:'string',minLength:1,maxLength:180}},required:['heading'],additionalProperties:false}}},
  {type:'function',function:{name:'replace_section',description:'Замени текст внутри существующего раздела.',parameters:{type:'object',properties:{heading:{type:'string',minLength:1,maxLength:180},content:{type:'string',minLength:1,maxLength:12000},reason:{type:'string',minLength:3,maxLength:500}},required:['heading','content','reason'],additionalProperties:false}}},
  {type:'function',function:{name:'add_section',description:'Добавь новый раздел в конец или после указанного заголовка.',parameters:{type:'object',properties:{heading:{type:'string',minLength:2,maxLength:180},content:{type:'string',minLength:1,maxLength:8000},after_heading:{type:'string',maxLength:180},reason:{type:'string',minLength:3,maxLength:500}},required:['heading','content','after_heading','reason'],additionalProperties:false}}},
  {type:'function',function:{name:'replace_text',description:'Замени точное вхождение текста, если оно единственное.',parameters:{type:'object',properties:{exact_text:{type:'string',minLength:2,maxLength:1200},replacement:{type:'string',maxLength:4000},reason:{type:'string',minLength:3,maxLength:500}},required:['exact_text','replacement','reason'],additionalProperties:false}}},
  {type:'function',function:{name:'update_metadata',description:'Измени название и краткое описание статьи.',parameters:{type:'object',properties:{title:{type:'string',minLength:2,maxLength:180},summary:{type:'string',maxLength:600},reason:{type:'string',minLength:3,maxLength:500}},required:['title','summary','reason'],additionalProperties:false}}}
];

const APPLY_EDITS_TOOL={type:'function',function:{name:'apply_edits',
  description:'Применить пакет из 1–4 реальных правок к статье атомарно. Поддерживаются replace_section, add_section, replace_text и update_metadata. Если любая правка не проходит проверку, весь пакет отклоняется без изменений.',
  parameters:{type:'object',properties:{operations:{type:'array',minItems:1,maxItems:4,items:{type:'object',
    properties:{
      tool:{type:'string',enum:['replace_section','add_section','replace_text','update_metadata']},
      heading:{type:'string',maxLength:180},content:{type:'string',maxLength:12000},
      after_heading:{type:'string',maxLength:180},exact_text:{type:'string',maxLength:1200},
      replacement:{type:'string',maxLength:4000},title:{type:'string',maxLength:180},
      summary:{type:'string',maxLength:600},reason:{type:'string',minLength:3,maxLength:500}
    },required:['tool','reason'],additionalProperties:false}}},
    required:['operations'],additionalProperties:false}}}};
 
function headingInfo(content) {
  return String(content || '').replace(/\r/g, '').split('\n').map((line, index) => {
    const m = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
    return m ? { index, level:m[1].length, title:m[2].trim(), line } : null;
  }).filter(Boolean);
}
function findSectionRange(content, heading) {
  const lines = String(content || '').replace(/\r/g, '').split('\n');
  const target = String(heading || '').replace(/^#{1,3}\s*/, '').trim().toLocaleLowerCase();
  const matches = headingInfo(content).filter((h) => h.title.toLocaleLowerCase() === target);
  if (matches.length !== 1) return { error: matches.length ? 'Найдено несколько одноимённых разделов.' : 'Раздел не найден.' };
  const item = matches[0]; let end = lines.length;
  for (let i=item.index+1; i<lines.length; i++) {
    const m = /^(#{1,3})\s+/.exec(lines[i]);
    if (m && m[1].length <= item.level) { end=i; break; }
  }
  return { lines, start:item.index, end, headingLine:lines[item.index], text:lines.slice(item.index,end).join('\n') };
}
function previewText(value, max=600) {
  const s = String(value || '').trim();
  return s.length > max ? s.slice(0,max) + '…' : s;
}
export function executeWikiTool(doc, name, args) {
  if(name==='apply_edits'){
    const items=Array.isArray(args?.operations)?args.operations:[];
    if(items.length<1||items.length>4)return {ok:false,error:'Пакет должен содержать от одной до четырёх операций.'};
    const working={...doc},operations=[];
    const allowed=new Set(['replace_section','add_section','replace_text','update_metadata']);
    for(let i=0;i<items.length;i++){
      const item=items[i]||{},tool=String(item.tool||'');
      if(!allowed.has(tool))return {ok:false,error:'Операция '+(i+1)+': неизвестный инструмент.'};
      const result=executeWikiTool(working,tool,item);
      if(!result?.ok||!result.operation?.changed){
        return {ok:false,error:'Пакет отклонён на операции '+(i+1)+': '+String(result?.error||'изменение не подтверждено')+'. Ни одна операция не применена.'};
      }
      operations.push(result.operation);
    }
    doc.title=working.title;doc.summary=working.summary;doc.content=working.content;
    return {ok:true,operations};
  }
  const content = String(doc.content || '');
  if (name === 'inspect_article') {
    const repeats = content.split(/\r?\n/).map(x=>x.trim()).filter(x=>x.length>=24)
      .reduce((m,x)=>m.set(x,(m.get(x)||0)+1),new Map());
    return {ok:true,title:doc.title,summary:doc.summary,characters:content.length,
      words:content.trim()?content.trim().split(/\s+/).length:0,
      headings:headingInfo(content).map(h=>({level:h.level,title:h.title,line:h.index+1})),
      repeated_lines:[...repeats.entries()].filter(([,n])=>n>1).slice(0,12).map(([line,count])=>({line:previewText(line,180),count}))};
  }
  if (name === 'find_in_article') {
    const q=String(args.query||'').trim(),matches=[];
    if(q.length<2)return {ok:false,error:'Поисковый запрос слишком короткий.'};
    content.split(/\r?\n/).forEach((line,i)=>{if(line.toLocaleLowerCase().includes(q.toLocaleLowerCase())&&matches.length<15)matches.push({line:i+1,text:previewText(line,300)});});
    return {ok:true,query:q,matches};
  }
  if (name === 'get_section') {
    const s=findSectionRange(content,args.heading);
    return 'error' in s ? {ok:false,error:s.error} : {ok:true,heading:s.headingLine,content:s.text};
  }
  if (name === 'replace_section') {
    const s=findSectionRange(content,args.heading); if('error' in s)return {ok:false,error:s.error};
    const proposed=String(args.content||'').trim(); if(!proposed)return {ok:false,error:'Нельзя заменить раздел пустым содержимым.'};
    const title=s.headingLine.replace(/^#{1,3}\s+/,'').trim().toLocaleLowerCase();
    const first=proposed.split('\n',1)[0].trim().replace(/^#{1,3}\s+/,'').toLocaleLowerCase();
    const body=first===title?proposed:s.headingLine+'\n\n'+proposed;
    if(body.trim()===s.text.trim())return {ok:false,error:'Нет изменений: предложенный текст полностью совпадает с текущим разделом. Не засчитывай это как правку; найди реальную проблему или оставь раздел без изменений.'};
    const next=[...s.lines.slice(0,s.start),body,...s.lines.slice(s.end)].join('\n').replace(/\n{3,}/g,'\n\n');
    if(next.length>50000)return {ok:false,error:'Статья превысит допустимый размер.'};
    doc.content=next;
    return {ok:true,operation:{tool:name,target:args.heading,reason:args.reason,before:s.text,after:body,changed:true}};
  }
  if (name === 'add_section') {
    const title=String(args.heading||'').replace(/^#{1,3}\s*/,'').trim();
    if(!title)return {ok:false,error:'Нужен заголовок раздела.'};
    if(headingInfo(content).some(h=>h.title.toLocaleLowerCase()===title.toLocaleLowerCase()))return {ok:false,error:'Такой раздел уже существует.'};
    const block='## '+title+'\n\n'+String(args.content||'').trim(); let next='';
    if(String(args.after_heading||'').trim()){
      const s=findSectionRange(content,args.after_heading); if('error' in s)return {ok:false,error:s.error};
      next=[...s.lines.slice(0,s.end),'\n'+block,...s.lines.slice(s.end)].join('\n');
    } else next=content.trimEnd()+'\n\n'+block;
    next=next.replace(/\n{3,}/g,'\n\n'); if(next.length>50000)return {ok:false,error:'Статья превысит допустимый размер.'};
    if(next===content)return {ok:false,error:'Раздел не изменил статью. Не засчитывай вызов как правку.'};
    doc.content=next;
    return {ok:true,operation:{tool:name,target:title,reason:args.reason,before:'(новый раздел)',after:block,changed:true}};
  }
  if (name === 'replace_text') {
    const exact=String(args.exact_text||''),replacement=String(args.replacement??''),count=exact?content.split(exact).length-1:0;
    if(count!==1)return {ok:false,error:count?'Фрагмент встречается несколько раз; замена отменена.':'Точный фрагмент не найден.'};
    const next=content.replace(exact,replacement); if(next.length>50000)return {ok:false,error:'Статья превысит допустимый размер.'};
    if(next===content)return {ok:false,error:'Нет изменений: замена совпадает с исходным текстом. Найди фактическую ошибку либо не выполняй замену.'};
    doc.content=next;
    return {ok:true,operation:{tool:name,target:previewText(exact,180),reason:args.reason,before:exact,after:replacement,changed:true}};
  }
  if (name === 'update_metadata') {
    const title=String(args.title||'').trim(),summary=String(args.summary??'').trim();
    if(title.length<2||title.length>180||summary.length>600)return {ok:false,error:'Название или описание не проходит проверку длины.'};
    const before={title:doc.title,summary:doc.summary};
    if(before.title===title&&before.summary===summary)return {ok:false,error:'Метаданные уже совпадают. Не засчитывай вызов как изменение.'};
    doc.title=title; doc.summary=summary;
    return {ok:true,operation:{tool:name,target:'Название и описание',reason:args.reason,before:JSON.stringify(before,null,2),after:JSON.stringify({title,summary},null,2),changed:true}};
  }
  return {ok:false,error:'Инструмент не разрешён.'};
}
function parseAgentFinal(value) {
  const fence=String.fromCharCode(96).repeat(3),text=String(value||'').trim()
    .replace(new RegExp('^'+fence+'(?:json)?\\s*','i'),'').replace(new RegExp('\\s*'+fence+'$'),'');
  try{return JSON.parse(text);}catch{return {summary:text,changeSummary:'Правки Slovo AI',reviewNotes:[]};}
}
function extractToolCalls(message) {
  if (Array.isArray(message?.tool_calls) && message.tool_calls.length) return message.tool_calls;
  if (message?.function_call && typeof message.function_call.name === 'string') {
    return [{
      id: 'legacy_' + crypto.randomUUID(),
      type: 'function',
      function: {
        name: message.function_call.name,
        arguments: message.function_call.arguments || '{}'
      }
    }];
  }
  return [];
}

export async function runWikiAgent(args) {
  const {messages,document,tier,maxTokens,callModel}=args;
  const inspection=executeWikiTool(document,'inspect_article',{});
  const agentInstructions=[
    'Ты — старший научный редактор Slovo Wiki.',
    'Перед тобой вся текущая статья, эталонный корпус и фактический результат локального inspect_article.',
    'Проведи содержательную редактуру и выбери от одной до четырёх наиболее полезных правок.',
    'Все изменения должны быть объединены в один вызов инструмента apply_edits. Каждая операция в нём должна быть точечной и обоснованной.',
    'Поддерживаемые операции: replace_section, add_section, replace_text, update_metadata.',
    'Если статья уже корректна либо фактов для правки недостаточно, верни обычный краткий текст и не вызывай инструмент.',
    'Не выдумывай языковые формы, грамматические правила, примеры, цитаты, источники и URL.',
    'Опирайся на эталонные статьи и предоставленные источники. Если утверждение не подтверждается, не заменяй его выдумкой.',
    'Не используй инструмент ради изменения заголовка или добавления общих фраз. Каждая правка должна улучшать точность, ясность, учебную ценность или навигацию.',
    'В каждой операции укажи reason. Замена раздела должна использовать точный существующий заголовок; replace_text — единственный точный фрагмент.',
    'Пакет применится атомарно: если хотя бы одна операция неверна или не меняет текст, отклоняется весь пакет.',
    'Не возвращай статью целиком обычным текстом.'
  ].join(' ');
  const enriched=Array.isArray(messages)?messages.map((m)=>m?.role==='system'
    ?{...m,content:String(m.content||'')+'\\n\\n'+agentInstructions+'\\n\\nЛокальная диагностика inspect_article: '+JSON.stringify(inspection)}
    :m):[{role:'system',content:agentInstructions+'\\n'+JSON.stringify(inspection)}];
  let response;
  try {
    response=await callModel(enriched,Math.min(Number(maxTokens)||2600,3400),{
      tools:[APPLY_EDITS_TOOL],toolChoice:'auto',parallelToolCalls:false,
      timeoutMs:tier==='ultra'?55000:35000
    });
  } catch(error) {
    const obj=error&&typeof error==='object'?error:{};
    const name=String(obj.name||''),message=String(obj.message||error||'');
    const timeout=/timeout|timed out|abort|deadline/i.test(name+' '+message);
    return {ok:false,error:timeout?'provider_timeout':'provider_unavailable',
      message:timeout?'Модель не уложилась в лимит одного обращения. Правки не подготовлены, квота Wiki AI не списана.':'Не удалось получить ответ модели. Правки не подготовлены, квота Wiki AI не списана.',
      document,operations:[],stats:{toolCalls:0,changedOperations:0},summary:'Изменений нет.',
      changeSummary:'Инструментальная редактура не завершена.',reviewNotes:[message.slice(0,300)]};
  }
  if(!response?.ok){
    const status=Number(response?.status)||0;
    return {ok:false,error:status===429?'provider_rate_limited':'provider_error',
      message:status===429?'NVIDIA ограничила частоту запросов. Изменения не подготовлены, квота Wiki AI не списана.':'NVIDIA не приняла запрос редактора (HTTP '+status+'). Изменения не подготовлены, квота Wiki AI не списана.',
      document,operations:[],stats:{toolCalls:0,changedOperations:0},summary:'Изменений нет.',
      changeSummary:'Инструментальная редактура не завершена.',reviewNotes:[]};
  }
  let result;
  try { result=await response.json(); }
  catch {
    return {ok:false,error:'invalid_provider_response',message:'NVIDIA вернула некорректный ответ. Квота Wiki AI не списана.',
      document,operations:[],stats:{toolCalls:0,changedOperations:0},summary:'Изменений нет.',
      changeSummary:'Инструментальная редактура не завершена.',reviewNotes:[]};
  }
  const message=result?.choices?.[0]?.message,calls=extractToolCalls(message);
  if(!calls.length){
    const content=typeof message?.content==='string'?message.content.trim():'';
    return {ok:false,error:'no_verified_changes',
      message:content||'Модель не предложила проверяемых правок. Статья не изменена; квота Wiki AI не списана.',
      document,operations:[],stats:{toolCalls:0,changedOperations:0},
      summary:content||'Модель не подготовила содержательных изменений.',
      changeSummary:'Статья оставлена без изменений.',
      reviewNotes:['Инструмент apply_edits не был вызван. Ничего не применено и не сохранено.']};
  }
  const call=calls[0];
  if(String(call?.function?.name||'')!=='apply_edits'){
    return {ok:false,error:'invalid_tool_call',message:'Модель вызвала неизвестный инструмент. Изменения не применены, квота не списана.',
      document,operations:[],stats:{toolCalls:1,changedOperations:0},summary:'Недопустимый вызов инструмента.',
      changeSummary:'Правка отклонена.',reviewNotes:[String(call?.function?.name||'Без имени')]};
  }
  let parsed;
  try { parsed=JSON.parse(call?.function?.arguments||'{}'); }
  catch {
    return {ok:false,error:'invalid_tool_arguments',message:'Модель вернула некорректные аргументы инструмента. Изменения не применены, квота не списана.',
      document,operations:[],stats:{toolCalls:1,changedOperations:0},summary:'Аргументы инструмента не прошли проверку.',
      changeSummary:'Правка отклонена.',reviewNotes:[]};
  }
  const applied=executeWikiTool(document,'apply_edits',parsed);
  const operations=Array.isArray(applied?.operations)?applied.operations:[];
  if(!applied?.ok||operations.length<1||operations.some((item)=>item?.changed!==true)){
    const why=String(applied?.error||'пакет не содержит подтверждённых изменений');
    return {ok:false,error:'operation_rejected',message:'Предложенные правки не прошли проверку: '+why+'. Квота Wiki AI не списана.',
      document:{...document},operations:[],stats:{toolCalls:1,changedOperations:0},
      summary:'Изменения отклонены локальной проверкой.',changeSummary:'Пакет правок отклонён.',
      reviewNotes:[why]};
  }
  const summary=typeof message?.content==='string'&&message.content.trim()?message.content.trim():
    'Slovo подготовил '+operations.length+' проверенных изменений.';
  return {ok:true,document,operations,stats:{toolCalls:1,changedOperations:operations.length},
    summary,changeSummary:'Пакет из '+operations.length+' проверенных операций Slovo AI',reviewNotes:[]};
}
