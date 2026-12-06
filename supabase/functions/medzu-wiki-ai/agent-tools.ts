export const WIKI_AGENT_TOOLS = [
  {type:'function',function:{name:'inspect_article',description:'Изучи документ: метаданные, заголовки, длину и повторы.',parameters:{type:'object',properties:{},additionalProperties:false}}},
  {type:'function',function:{name:'find_in_article',description:'Найди термин или фразу в статье.',parameters:{type:'object',properties:{query:{type:'string',minLength:2,maxLength:160}},required:['query'],additionalProperties:false}}},
  {type:'function',function:{name:'get_section',description:'Прочитай один раздел по точному заголовку Markdown.',parameters:{type:'object',properties:{heading:{type:'string',minLength:1,maxLength:180}},required:['heading'],additionalProperties:false}}},
  {type:'function',function:{name:'replace_section',description:'Замени текст внутри существующего раздела.',parameters:{type:'object',properties:{heading:{type:'string',minLength:1,maxLength:180},content:{type:'string',minLength:1,maxLength:12000},reason:{type:'string',minLength:3,maxLength:500}},required:['heading','content','reason'],additionalProperties:false}}},
  {type:'function',function:{name:'add_section',description:'Добавь новый раздел в конец или после указанного заголовка.',parameters:{type:'object',properties:{heading:{type:'string',minLength:2,maxLength:180},content:{type:'string',minLength:1,maxLength:8000},after_heading:{type:'string',maxLength:180},reason:{type:'string',minLength:3,maxLength:500}},required:['heading','content','after_heading','reason'],additionalProperties:false}}},
  {type:'function',function:{name:'replace_text',description:'Замени точное вхождение текста, если оно единственное.',parameters:{type:'object',properties:{exact_text:{type:'string',minLength:2,maxLength:1200},replacement:{type:'string',maxLength:4000},reason:{type:'string',minLength:3,maxLength:500}},required:['exact_text','replacement','reason'],additionalProperties:false}}},
  {type:'function',function:{name:'update_metadata',description:'Измени название и краткое описание статьи.',parameters:{type:'object',properties:{title:{type:'string',minLength:2,maxLength:180},summary:{type:'string',maxLength:600},reason:{type:'string',minLength:3,maxLength:500}},required:['title','summary','reason'],additionalProperties:false}}}
];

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
    'Твоя задача — выбрать одну наиболее полезную и обоснованную правку, а не переписывать материал ради активности.',
    'Доступны только инструменты изменения: replace_section, add_section, replace_text, update_metadata.',
    'Если правка нужна, вызови ровно один подходящий инструмент с конкретными аргументами и содержательным reason.',
    'Если статья уже корректна либо фактов для правки недостаточно, верни обычный краткий текст и не вызывай инструмент.',
    'Не выдумывай языковые формы, грамматические правила, примеры, цитаты, источники и URL.',
    'Опирайся на эталонные статьи и предоставленные источники. Если утверждение не подтверждается, не заменяй его выдумкой — оставь замечание в финальном тексте.',
    'Не используй инструмент ради изменения заголовка или добавления общих фраз. Каждая правка должна улучшать точность, ясность, учебную ценность или навигацию.',
    'Инструмент автоматически отклонит совпадающую замену; не пытайся обойти эту проверку.',
    'Итог не считается успешным, пока операция не прошла локальную проверку и не изменила документ.'
  ].join(' ');
  const enriched=Array.isArray(messages)?messages.map((m)=>m?.role==='system'
    ?{...m,content:String(m.content||'')+'\\n\\n'+agentInstructions+'\\n\\nЛокальная диагностика inspect_article (результат до обращения к модели): '+JSON.stringify(inspection)}
    :m):[{role:'system',content:agentInstructions+'\\n'+JSON.stringify(inspection)}];
  const writeNames=new Set(['replace_section','add_section','replace_text','update_metadata']);
  const writeTools=WIKI_AGENT_TOOLS.filter((tool)=>writeNames.has(tool?.function?.name));
  let response;
  try {
    response=await callModel(enriched,Math.min(Number(maxTokens)||2200,2600),{
      tools:writeTools,
      toolChoice:'auto',
      parallelToolCalls:false,
      timeoutMs:tier==='ultra'?55000:35000
    });
  } catch(error) {
    const name=String(error?.name||'');
    const message=String(error?.message||error||'');
    const timeout=/timeout|timed out|abort|deadline/i.test(name+' '+message);
    return {
      ok:false,error:timeout?'provider_timeout':'provider_unavailable',
      message:timeout
        ?'Модель не уложилась в лимит одного обращения. Правки не подготовлены, квота Wiki AI не списана.'
        :'Не удалось получить ответ модели. Правки не подготовлены, квота Wiki AI не списана.',
      document,operations:[],stats:{toolCalls:0,changedOperations:0},summary:'Изменений нет.',
      changeSummary:'Инструментальная редактура не завершена.',
      reviewNotes:[message.slice(0,300)]
    };
  }
  if(!response?.ok){
    const status=Number(response?.status)||0;
    return {
      ok:false,error:status===429?'provider_rate_limited':'provider_error',
      message:status===429
        ?'NVIDIA ограничила частоту запросов. Изменения не подготовлены, квота Wiki AI не списана.'
        :'NVIDIA не приняла запрос редактора (HTTP '+status+'). Изменения не подготовлены, квота Wiki AI не списана.',
      document,operations:[],stats:{toolCalls:0,changedOperations:0},summary:'Изменений нет.',
      changeSummary:'Инструментальная редактура не завершена.',
      reviewNotes:[]
    };
  }
  let result;
  try { result=await response.json(); }
  catch {
    return {ok:false,error:'invalid_provider_response',message:'NVIDIA вернула некорректный ответ. Квота Wiki AI не списана.',
      document,operations:[],stats:{toolCalls:0,changedOperations:0},summary:'Изменений нет.',
      changeSummary:'Инструментальная редактура не завершена.',reviewNotes:[]};
  }
  const message=result?.choices?.[0]?.message;
  const calls=extractToolCalls(message);
  if(!calls.length){
    const finalText=typeof message?.content==='string'?message.content.trim():'';
    return {
      ok:false,error:'no_verified_changes',
      message:finalText||'Модель не предложила проверяемую правку. Содержимое статьи не изменено; квота не списана.',
      document,operations:[],stats:{toolCalls:0,changedOperations:0},
      summary:finalText||'Модель не подготовила содержательных изменений.',
      changeSummary:'Статья оставлена без изменений.',
      reviewNotes:['Операции редактирования не вызывались. Ничего не применено и не сохранено.']
    };
  }
  const call=calls[0],name=String(call?.function?.name||'');
  if(!writeNames.has(name)){
    return {ok:false,error:'invalid_tool_call',message:'Модель вызвала неизвестный инструмент. Изменения не применены, квота не списана.',
      document,operations:[],stats:{toolCalls:1,changedOperations:0},summary:'Недопустимый вызов инструмента.',
      changeSummary:'Правка отклонена.',reviewNotes:[name||'Инструмент без имени']};
  }
  let parsed;
  try { parsed=JSON.parse(call?.function?.arguments||'{}'); }
  catch {
    return {ok:false,error:'invalid_tool_arguments',message:'Модель вернула некорректные аргументы инструмента. Изменения не применены, квота не списана.',
      document,operations:[],stats:{toolCalls:1,changedOperations:0},summary:'Аргументы инструмента не прошли проверку.',
      changeSummary:'Правка отклонена.',reviewNotes:[]};
  }
  const applied=executeWikiTool(document,name,parsed);
  if(!applied?.ok||!applied.operation?.changed){
    return {ok:false,error:'operation_rejected',
      message:'Предложенная операция не прошла проверку: '+String(applied?.error||'изменение отсутствует')+'. Квота Wiki AI не списана.',
      document,operations:[],stats:{toolCalls:1,changedOperations:0},
      summary:'Изменение не прошло проверку и не было применено.',
      changeSummary:'Правка отклонена проверкой редактора.',
      reviewNotes:[String(applied?.error||'Операция не прошла проверку.')]
    };
  }
  const operation=applied.operation;
  const additional=calls.length>1
    ?['Модель предложила несколько операций одновременно; применена только первая, остальные намеренно отброшены.']
    :[];
  const summary=typeof message?.content==='string'&&message.content.trim()
    ?message.content.trim()
    :'Подготовлена одна содержательная правка: '+String(operation.target||operation.tool)+'.';
  return {
    ok:true,document,operations:[operation],
    stats:{toolCalls:1,changedOperations:1},
    summary,changeSummary:'Одна проверенная операция Slovo AI',
    reviewNotes:additional
  };
}
