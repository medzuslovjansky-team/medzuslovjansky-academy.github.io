const allowedOrigins = new Set([
  'https://medzuslovjansky-team.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
const MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
const MAX_REQUEST_CHARS = 20000;

function jsonResponse(status,payload,corsHeaders) {
  return new Response(JSON.stringify(payload),{status,headers:{...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'}});
}
function parseNamedKey(raw,fallback) {
  if(!raw)return fallback||'';
  try{const keys=JSON.parse(raw);return keys?.default||fallback||'';}catch{return fallback||'';}
}
function clean(value,max) { return String(value??'').replace(/\u0000/g,'').trim().slice(0,max); }
function exactKey(value) { return clean(value,80).normalize('NFC').toLocaleLowerCase(); }
function normalizeEntry(raw) {
  const e=raw&&typeof raw==='object'?raw:{};
  const result={latin:clean(e.latin,80),cyrillic:clean(e.cyrillic,80),russian:clean(e.russian,240),
    part_of_speech:clean(e.part_of_speech,80),example_isv:clean(e.example_isv,240),example_ru:clean(e.example_ru,240)};
  if(!result.latin||!result.cyrillic||!result.russian||!result.part_of_speech)throw new Error('Модель не заполнила обязательные поля словарной карточки.');
  return result;
}
async function authenticateUser(url,publishableKey,token) {
  const response=await fetch(url+'/auth/v1/user',{headers:{apikey:publishableKey,Authorization:'Bearer '+token}});
  if(!response.ok)return null;
  const user=await response.json();
  return typeof user?.id==='string'?user:null;
}
function restHeaders(secretKey) { return {apikey:secretKey,'Content-Type':'application/json'}; }
async function restJson(url,secretKey,path,init={}) {
  const response=await fetch(url+'/rest/v1/'+path,{...init,headers:{...restHeaders(secretKey),...(init.headers||{})}});
  const raw=await response.text();let payload={};
  try{payload=raw?JSON.parse(raw):{};}catch{payload={message:raw};}
  if(!response.ok)throw new Error(payload.message||payload.details||payload.hint||payload.code||'Ошибка серверного хранилища.');
  return payload;
}
async function restRpc(url,secretKey,name,payload) {
  const response=await fetch(url+'/rest/v1/rpc/'+name,{
    method:'POST',headers:restHeaders(secretKey),body:JSON.stringify(payload)
  });
  const raw=await response.text();let data={};
  try{data=raw?JSON.parse(raw):{};}catch{data={message:raw};}
  if(!response.ok)throw new Error(data.message||data.details||data.hint||data.code||'Ошибка RPC сервера.');
  return data;
}

async function isAdmin(url,secretKey,userId) {
  const query=new URLSearchParams({select:'user_id',user_id:'eq.'+userId,limit:'1'});
  const rows=await restJson(url,secretKey,'v5_dictionary_admins?'+query.toString());
  return Array.isArray(rows)&&rows.some(row=>row.user_id===userId);
}
function extractJson(content) {
  let text=typeof content==='string'?content:'';
  text=text.replace(/<think>[\s\S]*?<\/think>/gi,'').trim();
  const first=text.indexOf('{'),last=text.lastIndexOf('}');
  if(first<0||last<=first)throw new Error('Модель не вернула структурированное предложение.');
  return JSON.parse(text.slice(first,last+1));
}
async function askForProposal(apiKey,operation,requestText,sourceNote,currentEntry) {
  const system=[
    'Ты — редактор-кандидат словаря Medžuslovjansky Academy, не главный редактор.',
    'Верни только один JSON-объект без Markdown и HTML.',
    'Схема: {"entry":{"latin":"...","cyrillic":"...","russian":"...","part_of_speech":"...","example_isv":"...","example_ru":"..."},"rationale":"...","uncertainties":["..."]}.',
    'Используй только данные задачи и явно переданный источник/контекст. Не выдумывай цитаты, ссылки, этимологию или статус нормативности.',
    'Если источник не подтверждает форму, обязательно укажи это в uncertainties и сформулируй осторожное предложение.',
    'Сохраняй диакритические знаки и не смешивай латиницу с кириллицей в одном поле.',
    'Примеры должны соответствовать лемме; не выдавай сомнительные падежные окончания как универсальную норму.',
    'При редактировании сохраняй смысл существующей карточки, если администратор не попросил изменить его.'
  ].join('\n');
  const user=JSON.stringify({operation,request:requestText,source_note:sourceNote,current_entry:currentEntry||null});
  const response=await fetch('https://integrate.api.nvidia.com/v1/chat/completions',{
    method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
    body:JSON.stringify({model:MODEL,messages:[{role:'system',content:system},{role:'user',content:user}],
      temperature:0.1,top_p:0.8,max_tokens:1200,chat_template_kwargs:{enable_thinking:false},stream:false}),
    signal:AbortSignal.timeout(40000)
  });
  if(!response.ok){if(response.status===429)throw new Error('NVIDIA временно ограничила частоту запросов. Попробуй позже.');throw new Error('NVIDIA не смогла подготовить предложение ('+response.status+').');}
  const result=await response.json();
  return extractJson(result?.choices?.[0]?.message?.content);
}
Deno.serve(async(req)=>{
  const origin=req.headers.get('origin')||'';
  if(!allowedOrigins.has(origin))return new Response('Origin not allowed',{status:403});
  const corsHeaders={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST')return jsonResponse(405,{error:'method_not_allowed'},corsHeaders);
  try{
    const rawBody=await req.text();
    if(rawBody.length>MAX_REQUEST_CHARS)return jsonResponse(413,{error:'request_too_large'},corsHeaders);
    let body;try{body=JSON.parse(rawBody);}catch{return jsonResponse(400,{error:'invalid_json'},corsHeaders);}
    const action=clean(body?.action,32);
    const authHeader=req.headers.get('authorization')||'';
    const token=authHeader.replace(/^Bearer\s+/i,'').trim();
    if(!token||token===authHeader)return jsonResponse(401,{error:'sign_in_required'},corsHeaders);
    const supabaseUrl=Deno.env.get('SUPABASE_URL')||'';
    const publishableKey=parseNamedKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'),Deno.env.get('SUPABASE_PUBLISHABLE_KEY')||Deno.env.get('SUPABASE_ANON_KEY'));
    const secretKey=parseNamedKey(Deno.env.get('SUPABASE_SECRET_KEYS'),Deno.env.get('SUPABASE_SECRET_KEY')||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
    if(!supabaseUrl||!publishableKey||!secretKey)return jsonResponse(503,{error:'supabase_not_configured'},corsHeaders);
    const user=await authenticateUser(supabaseUrl,publishableKey,token);
    if(!user)return jsonResponse(401,{error:'invalid_session'},corsHeaders);
    const admin=await isAdmin(supabaseUrl,secretKey,user.id);
    if(action==='status')return jsonResponse(200,{isAdmin:admin},corsHeaders);
    if(!admin)return jsonResponse(403,{error:'admin_only',message:'Редактор словаря доступен только администратору Академии.'},corsHeaders);
    if(action==='list'){
      const [proposals,audit,trainingExamples]=await Promise.all([
        restJson(supabaseUrl,secretKey,'v5_dictionary_proposals?select=id,operation,target_latin,request_text,source_note,proposed_entry,rationale,uncertainties,status,created_at&status=eq.pending&order=created_at.desc&limit=20'),
        restJson(supabaseUrl,secretKey,'v5_dictionary_audit?select=id,proposal_id,action,entity_type,entity_key,created_at,rolled_back_at&order=created_at.desc&limit=30'),
        restRpc(supabaseUrl,secretKey,'v45_list_slovo_training_examples',{p_admin_id:user.id,p_status:'all',p_limit:100})
      ]);
      return jsonResponse(200,{proposals,audit,trainingExamples:Array.isArray(trainingExamples)?trainingExamples:[]},corsHeaders);
    }
    if(action==='training-propose'){
      const prompt=clean(body?.prompt,2000);
      const expectedAnswer=clean(body?.expectedAnswer,6000);
      const sourceNote=clean(body?.sourceNote,1200);
      const targetTier=['all','flash','pro'].includes(body?.targetTier)?body.targetTier:'all';
      if(prompt.length<3||expectedAnswer.length<10||sourceNote.length<3){
        return jsonResponse(400,{error:'invalid_training_example',message:'Вопрос, эталонный ответ и источник обязательны.'},corsHeaders);
      }
      const result=await restRpc(supabaseUrl,secretKey,'v45_create_slovo_training_example',{
        p_admin_id:user.id,p_prompt:prompt,p_expected_answer:expectedAnswer,p_source_note:sourceNote,p_target_tier:targetTier
      });
      return jsonResponse(200,{example:result},corsHeaders);
    }
    if(action==='training-review'){
      const exampleId=clean(body?.exampleId,64);
      const decision=body?.decision==='approve'?'approve':body?.decision==='reject'?'reject':'';
      if(!exampleId||!decision)return jsonResponse(400,{error:'invalid_training_review'},corsHeaders);
      const result=await restRpc(supabaseUrl,secretKey,'v45_review_slovo_training_example',{
        p_admin_id:user.id,p_example_id:exampleId,p_decision:decision
      });
      return jsonResponse(200,{result},corsHeaders);
    }
    if(action==='training-export'){
      const examples=await restRpc(supabaseUrl,secretKey,'v45_list_slovo_training_examples',{
        p_admin_id:user.id,p_status:'approved',p_limit:500
      });
      return jsonResponse(200,{examples:Array.isArray(examples)?examples:[]},corsHeaders);
    }
    if(action==='propose'){
      const operation=body?.operation==='edit'?'edit':body?.operation==='add'?'add':'';
      const requestText=clean(body?.request,1200),sourceNote=clean(body?.sourceNote,1000);
      if(!operation||requestText.length<3||sourceNote.length<3)return jsonResponse(400,{error:'invalid_proposal',message:'Укажи задачу и источник или отметку «не проверено».'},corsHeaders);
      const targetLatin=operation==='edit'?clean(body?.targetLatin,80):'';
      const knownLatin=Array.isArray(body?.knownLatin)?body.knownLatin.slice(0,1200).map(exactKey).filter(Boolean):[];
      let currentEntry=null;
      if(operation==='edit'){
        if(!targetLatin||!knownLatin.includes(exactKey(targetLatin)))return jsonResponse(400,{error:'invalid_target',message:'Выбери существующее слово из Академии.'},corsHeaders);
        currentEntry=normalizeEntry(body?.currentEntry);
      }
      const apiKey=Deno.env.get('NVIDIA_API_KEY')||'';
      if(!apiKey)return jsonResponse(503,{error:'nvidia_not_configured',message:'AI-сервис пока не настроен.'},corsHeaders);
      const modelJson=await askForProposal(apiKey,operation,requestText,sourceNote,currentEntry);
      const entry=normalizeEntry(modelJson?.entry),candidate=exactKey(entry.latin);
      const rationale=clean(modelJson?.rationale,1200);
      const uncertainties=Array.isArray(modelJson?.uncertainties)?modelJson.uncertainties.slice(0,8).map(item=>clean(item,240)).filter(Boolean):[];
      if(operation==='add'&&knownLatin.includes(candidate))return jsonResponse(409,{error:'duplicate_candidate',message:'Это слово уже присутствует в Академии. Выбери исправление существующей карточки.'},corsHeaders);
      if(operation==='edit'){
        const currentCardKeys=new Set([exactKey(targetLatin),exactKey(currentEntry?.latin)]);
        if(knownLatin.some(key=>key===candidate&&!currentCardKeys.has(key))){
          return jsonResponse(409,{error:'duplicate_static_word',message:'Такое написание уже используется другой карточкой встроенного словаря.'},corsHeaders);
        }
      }
      const [duplicateEntries,duplicateOverrides]=await Promise.all([
        restJson(supabaseUrl,secretKey,'dictionary_entries?select=latin&latin=eq.'+encodeURIComponent(entry.latin)+'&limit=1'),
        restJson(supabaseUrl,secretKey,'v5_dictionary_overrides?select=target_latin,latin&latin=eq.'+encodeURIComponent(entry.latin)+'&limit=2')
      ]);
      if(Array.isArray(duplicateEntries)&&duplicateEntries.some(row=>exactKey(row.latin)!==exactKey(targetLatin)))return jsonResponse(409,{error:'duplicate_database_word',message:'Такое написание уже есть в дополнительном словаре.'},corsHeaders);
      if(Array.isArray(duplicateOverrides)&&duplicateOverrides.some(row=>exactKey(row.target_latin)!==exactKey(targetLatin)))return jsonResponse(409,{error:'duplicate_override_word',message:'Такое написание уже занято другой словарной карточкой.'},corsHeaders);
      const rows=await restJson(supabaseUrl,secretKey,'v5_dictionary_proposals',{
        method:'POST',headers:{Prefer:'return=representation'},
        body:JSON.stringify({created_by:user.id,operation,target_latin:operation==='edit'?targetLatin:null,request_text:requestText,source_note:sourceNote,proposed_entry:entry,rationale,uncertainties,status:'pending'})
      });
      return jsonResponse(200,{proposal:Array.isArray(rows)?rows[0]:rows},corsHeaders);
    }
    if(action==='review'){
      const proposalId=clean(body?.proposalId,64);
      const decision=body?.decision==='approve'?'approve':body?.decision==='reject'?'reject':'';
      if(!proposalId||!decision)return jsonResponse(400,{error:'invalid_review'},corsHeaders);
      const result=await restJson(supabaseUrl,secretKey,'rpc/v5_review_dictionary_proposal',{method:'POST',body:JSON.stringify({p_proposal_id:proposalId,p_admin_id:user.id,p_decision:decision})});
      return jsonResponse(200,result,corsHeaders);
    }
    if(action==='rollback'){
      const auditId=clean(body?.auditId,64);
      if(!auditId)return jsonResponse(400,{error:'invalid_audit_id'},corsHeaders);
      const result=await restJson(supabaseUrl,secretKey,'rpc/v5_rollback_dictionary_change',{method:'POST',body:JSON.stringify({p_audit_id:auditId,p_admin_id:user.id})});
      return jsonResponse(200,result,corsHeaders);
    }
    return jsonResponse(400,{error:'unknown_action'},corsHeaders);
  }catch(error){
    return jsonResponse(502,{error:'dictionary_admin_failed',message:error instanceof Error?error.message:'Не удалось обработать предложение.'},corsHeaders);
  }
});
