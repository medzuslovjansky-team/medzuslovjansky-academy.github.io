const allowedOrigins = new Set([
  'https://medzuslovjansky-team.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
const MAX_BODY_CHARS = 140000;

function json(status,payload,headers){
  return new Response(JSON.stringify(payload),{status,headers:{...headers,'Content-Type':'application/json','Cache-Control':'no-store'}});
}
function clean(v,max){return String(v??'').replace(/\u0000/g,'').trim().slice(0,max);}
function parseKey(raw,fallback){
  if(!raw)return fallback||'';
  try{const parsed=JSON.parse(raw);return parsed?.default||fallback||'';}catch{return fallback||'';}
}
function credentials(){
  return {
    url:Deno.env.get('SUPABASE_URL')||'',
    publishable:parseKey(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS'),Deno.env.get('SUPABASE_PUBLISHABLE_KEY')||Deno.env.get('SUPABASE_ANON_KEY')),
    secret:parseKey(Deno.env.get('SUPABASE_SECRET_KEYS'),Deno.env.get('SUPABASE_SECRET_KEY')||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'))
  };
}
async function authenticate(url,publishable,token){
  if(!token)return null;
  const response=await fetch(url+'/auth/v1/user',{headers:{apikey:publishable,Authorization:'Bearer '+token}});
  if(!response.ok)return null;
  const user=await response.json();return typeof user?.id==='string'?user:null;
}
async function restJson(url,secret,path,init={}){
  const response=await fetch(url+'/rest/v1/'+path,{...init,headers:{apikey:secret,'Content-Type':'application/json',...(init.headers||{})}});
  const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{};}catch{data={message:raw};}
  if(!response.ok)throw new Error(data.message||data.details||data.hint||data.code||'Wiki database request failed.');
  return data;
}
async function rpc(url,secret,name,args){
  const response=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:secret,'Content-Type':'application/json'},body:JSON.stringify(args)});
  const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{};}catch{data={message:raw};}
  if(!response.ok)throw new Error(data.message||data.details||data.hint||data.code||'Wiki database operation failed.');
  // PostgREST table-returning RPCs return arrays; never collapse a list to its first row.
  return data;
}
async function isAdmin(url,secret,userId){
  const rows=await restJson(url,secret,'v5_dictionary_admins?select=user_id&user_id=eq.'+encodeURIComponent(userId)+'&limit=1');
  return Array.isArray(rows)&&rows.some((row)=>row.user_id===userId);
}
function requireUser(user){
  if(!user)throw Object.assign(new Error('Войди в аккаунт, чтобы сохранить статью.'),{status:401,code:'sign_in_required'});
}
function slugify(title){
  const map={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',й:'j',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
  const base=clean(title,180).toLocaleLowerCase().replace(/[а-яё]/g,(c)=>map[c]||'')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,90);
  return (base||'article')+'-'+crypto.randomUUID().slice(0,8);
}
async function pageWithRevision(url,secret,page,preferLatest=false,preferredAuthor=null){
  if(!page?.id)return {page,revision:null,sources:[]};
  const fields='select=id,page_id,revision_no,title,summary,content,change_summary,status,created_at,ai_assisted,ai_model';
  let revisions=[];
  if(preferLatest&&preferredAuthor){
    revisions=await restJson(url,secret,'wiki_revisions?'+fields+'&page_id=eq.'+encodeURIComponent(page.id)+
      '&created_by=eq.'+encodeURIComponent(preferredAuthor)+'&status=in.(draft,pending_review)&order=revision_no.desc&limit=1');
  }
  if(!Array.isArray(revisions)||revisions.length===0){
    if(page.current_revision_id){
      revisions=await restJson(url,secret,'wiki_revisions?'+fields+'&id=eq.'+encodeURIComponent(page.current_revision_id)+'&limit=1');
    }else{
      const authorFilter=preferredAuthor?'&created_by=eq.'+encodeURIComponent(preferredAuthor):'';
      revisions=await restJson(url,secret,'wiki_revisions?'+fields+'&page_id=eq.'+encodeURIComponent(page.id)+authorFilter+'&order=revision_no.desc&limit=1');
    }
  }
  const revision=Array.isArray(revisions)?revisions[0]||null:null;
  let sources=[];
  if(revision?.id){
    const links=await restJson(url,secret,'wiki_revision_sources?select=note,wiki_sources(id,title,url,author,publisher,source_type,license_label,reliability)&revision_id=eq.'+encodeURIComponent(revision.id));
    sources=Array.isArray(links)?links:[];
  }
  return {page,revision,sources};
}
async function attachSources(url,secret,userId,revisionId,rawSources){
  const sources=Array.isArray(rawSources)?rawSources.slice(0,15):[];
  for(const raw of sources){
    let parsed;try{parsed=new URL(clean(raw?.url,2048));}catch{continue;}
    if(!['http:','https:'].includes(parsed.protocol))continue;
    const sourceUrl=parsed.href,title=clean(raw?.title,300)||sourceUrl;
    const existing=await restJson(url,secret,'wiki_sources?select=id&url=eq.'+encodeURIComponent(sourceUrl)+'&limit=1');
    let sourceId=Array.isArray(existing)?existing[0]?.id:null;
    if(!sourceId){
      const created=await restJson(url,secret,'wiki_sources',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({
        title,url:sourceUrl,created_by:userId,source_type:'web',license_label:'unknown',reliability:'unassessed'
      })});
      sourceId=Array.isArray(created)?created[0]?.id:created?.id;
    }
    if(sourceId)await restJson(url,secret,'wiki_revision_sources',{
      method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},
      body:JSON.stringify({revision_id:revisionId,source_id:sourceId,note:''})
    });
  }
}
Deno.serve(async(req)=>{
  const origin=req.headers.get('origin')||'';
  // Enforce the allowlist when a browser Origin is supplied. Origin-less server-side
  // requests remain valid; authorization and action-level checks still protect writes.
  if(origin&&!allowedOrigins.has(origin))return new Response('Origin not allowed',{status:403});
  const cors={...(origin?{'Access-Control-Allow-Origin':origin}:{}),'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  if(req.method!=='POST')return json(405,{error:'method_not_allowed'},cors);
  try{
    const raw=await req.text();if(raw.length>MAX_BODY_CHARS)return json(413,{error:'request_too_large'},cors);
    let body;try{body=JSON.parse(raw);}catch{return json(400,{error:'invalid_json'},cors);}
    const {url,publishable,secret}=credentials();
    if(!url||!publishable||!secret)return json(503,{error:'backend_not_configured'},cors);
    const authHeader=req.headers.get('authorization')||'',token=authHeader.replace(/^Bearer\s+/i,'').trim();
    const user=token?await authenticate(url,publishable,token):null;
    if(token&&!user)return json(401,{error:'invalid_session',message:'Сессия истекла. Войди снова.'},cors);
    const admin=user?await isAdmin(url,secret,user.id):false;
    const action=clean(body?.action,32);
    if(action==='status')return json(200,{signedIn:Boolean(user),isAdmin:admin,canCreate:Boolean(user)},cors);
    if(action==='categories'){
      const rows=await restJson(url,secret,'wiki_categories?select=id,slug,title,description,parent_id,sort_order&order=sort_order.asc,title.asc');
      return json(200,{categories:Array.isArray(rows)?rows:[]},cors);
    }
    if(action==='list'){
      const result=await rpc(url,secret,'wiki_search_published',{p_query:clean(body?.query,300),p_limit:60});
      const cats=await restJson(url,secret,'wiki_categories?select=id,title,slug');
      const map=new Map((Array.isArray(cats)?cats:[]).map((x)=>[x.id,x]));
      const categoryId=clean(body?.categoryId,64);
      const pages=(Array.isArray(result)?result:[]).filter((x)=>!categoryId||x.category_id===categoryId)
        .map((x)=>({...x,category:map.get(x.category_id)||null}));
      return json(200,{pages},cors);
    }
    if(action==='get'){
      const slug=clean(body?.slug,120),pageId=clean(body?.pageId,64);
      if(!slug&&!pageId)return json(400,{error:'page_identifier_required'},cors);
      const fields='select=id,slug,title,summary,category_id,status,current_revision_id,created_by,updated_at,created_at,published_at';
      const filter=slug?'&slug=eq.'+encodeURIComponent(slug):'&id=eq.'+encodeURIComponent(pageId);
      const rows=await restJson(url,secret,'wiki_pages?'+fields+filter+'&limit=1');
      const page=Array.isArray(rows)?rows[0]||null:null;
      if(!page)return json(404,{error:'page_not_found'},cors);
      const ownerPreview=Boolean(user&&page.created_by===user.id);
      if(page.status!=='published'&&!ownerPreview&&!admin)return json(404,{error:'page_not_found'},cors);
      let ownProposal=false;
      if(user&&!ownerPreview){const own=await restJson(url,secret,'wiki_revisions?select=id&page_id=eq.'+encodeURIComponent(page.id)+'&created_by=eq.'+encodeURIComponent(user.id)+'&status=in.(draft,pending_review)&limit=1');ownProposal=Array.isArray(own)&&own.length>0;}
      const showOwnDraft=ownerPreview||ownProposal;
      const result=await pageWithRevision(url,secret,page,showOwnDraft,showOwnDraft?user.id:null);
      if(result.revision?.status!=='approved'&&!ownerPreview&&!admin&&!ownProposal)return json(404,{error:'revision_not_published'},cors);
      return json(200,result,cors);
    }
    if(action==='mine'){
      requireUser(user);
      const rows=await restJson(url,secret,'wiki_pages?select=id,slug,title,summary,category_id,status,current_revision_id,updated_at,created_at&created_by=eq.'+encodeURIComponent(user.id)+'&order=updated_at.desc&limit=100');
      const proposals=await restJson(url,secret,'wiki_revisions?select=page_id&created_by=eq.'+encodeURIComponent(user.id)+'&order=created_at.desc&limit=100');
      const ids=[...new Set([...(Array.isArray(rows)?rows:[]).map((x)=>x.id),...(Array.isArray(proposals)?proposals:[]).map((x)=>x.page_id)])];
      const byId=new Map((Array.isArray(rows)?rows:[]).map((x)=>[x.id,x]));
      const missing=ids.filter((id)=>!byId.has(id));
      if(missing.length){
        const extra=await restJson(url,secret,'wiki_pages?select=id,slug,title,summary,category_id,status,current_revision_id,updated_at,created_at&id=in.('+missing.join(',')+')');
        for(const page of (Array.isArray(extra)?extra:[]))byId.set(page.id,page);
      }
      const pages=[];for(const id of ids){const page=byId.get(id);if(page)pages.push(await pageWithRevision(url,secret,page,true,user.id));}
      return json(200,{pages},cors);
    }
    if(action==='create'){
      requireUser(user);
      const title=clean(body?.title,180),summary=clean(body?.summary,600),content=String(body?.content??'').replace(/\u0000/g,'').trim();
      const categoryId=clean(body?.categoryId,64)||null;
      if(title.length<2||!content||content.length>100000)return json(400,{error:'invalid_article',message:'Укажи название и текст статьи.'},cors);
      const result=await rpc(url,secret,'wiki_create_page',{
        p_user_id:user.id,p_slug:slugify(title),p_title:title,p_summary:summary,p_category_id:categoryId,
        p_content:content,p_ai_assisted:body?.aiAssisted===true,p_ai_model:clean(body?.aiModel,120)
      });
      const sourceWarnings=await attachSources(url,secret,user.id,result.revision_id,body?.sources);
      return json(200,{page:result,sourceWarnings},cors);
    }
    if(action==='save'){
      requireUser(user);
      const pageId=clean(body?.pageId,64),title=clean(body?.title,180),summary=clean(body?.summary,600),content=String(body?.content??'').replace(/\u0000/g,'').trim();
      if(!pageId||title.length<2||!content||content.length>100000)return json(400,{error:'invalid_revision',message:'Проверь название и текст.'},cors);
      const result=await rpc(url,secret,'wiki_save_revision',{
        p_user_id:user.id,p_page_id:pageId,p_title:title,p_summary:summary,p_content:content,
        p_change_summary:clean(body?.changeSummary,600),p_ai_assisted:body?.aiAssisted===true,p_ai_model:clean(body?.aiModel,120)
      });
      const sourceWarnings=await attachSources(url,secret,user.id,result.id,body?.sources);
      return json(200,{revision:result,sourceWarnings},cors);
    }
    if(action==='submit'){
      requireUser(user);
      const revisionId=clean(body?.revisionId,64);if(!revisionId)return json(400,{error:'revision_required'},cors);
      const result=await rpc(url,secret,'wiki_submit_revision',{p_user_id:user.id,p_revision_id:revisionId});
      return json(200,{result},cors);
    }
    if(action==='admin-ai-settings'){
      if(!admin)return json(403,{error:'admin_only'},cors);
      const [limits,prompts,usage]=await Promise.all([
        restJson(url,secret,'wiki_ai_limits?select=role,tier,daily_limit,monthly_limit,max_input_chars,max_output_tokens,enabled&order=role.asc,tier.asc'),
        restJson(url,secret,'wiki_ai_prompt_profiles?select=tier,prompt_version,system_prompt,enabled,updated_at&order=tier.asc'),
        restJson(url,secret,'wiki_ai_requests?select=tier,status,input_chars,output_chars,model,error_code,created_at&order=created_at.desc&limit=100')
      ]);
      return json(200,{limits:Array.isArray(limits)?limits:[],prompts:Array.isArray(prompts)?prompts:[],usage:Array.isArray(usage)?usage:[]},cors);
    }
    if(action==='admin-ai-limit'){
      if(!admin)return json(403,{error:'admin_only'},cors);
      const role=['guest','student','contributor','admin'].includes(body?.role)?body.role:'';
      const tier=['flash','pro','ultra'].includes(body?.tier)?body.tier:'';
      const daily=Number(body?.dailyLimit),monthly=Number(body?.monthlyLimit),maxInput=Number(body?.maxInputChars),maxOutput=Number(body?.maxOutputTokens);
      if(!role||!tier||!Number.isInteger(daily)||daily<0||daily>10000||!Number.isInteger(monthly)||monthly<0||monthly>100000||
        !Number.isInteger(maxInput)||maxInput<500||maxInput>50000||!Number.isInteger(maxOutput)||maxOutput<100||maxOutput>(tier==='pro'?131072:32768)||typeof body?.enabled!=='boolean')
        return json(400,{error:'invalid_limit_settings'},cors);
      const updated=await restJson(url,secret,'wiki_ai_limits?role=eq.'+role+'&tier=eq.'+tier,{
        method:'PATCH',headers:{Prefer:'return=representation'},
        body:JSON.stringify({daily_limit:daily,monthly_limit:monthly,max_input_chars:maxInput,max_output_tokens:maxOutput,enabled:body.enabled,updated_at:new Date().toISOString()})
      });
      return json(200,{limit:Array.isArray(updated)?updated[0]||null:null},cors);
    }
    if(action==='admin-ai-prompt'){
      if(!admin)return json(403,{error:'admin_only'},cors);
      const tier=['flash','pro','ultra'].includes(body?.tier)?body.tier:'';
      const prompt=String(body?.systemPrompt??'').replace(/\u0000/g,'').trim();
      if(!tier||prompt.length<100||prompt.length>12000||typeof body?.enabled!=='boolean')
        return json(400,{error:'invalid_prompt_settings'},cors);
      const current=await restJson(url,secret,'wiki_ai_prompt_profiles?select=prompt_version&tier=eq.'+tier+'&limit=1');
      const nextVersion=(Number(current?.[0]?.prompt_version)||0)+1;
      const updated=await restJson(url,secret,'wiki_ai_prompt_profiles?tier=eq.'+tier,{
        method:'PATCH',headers:{Prefer:'return=representation'},
        body:JSON.stringify({system_prompt:prompt,prompt_version:nextVersion,enabled:body.enabled,updated_by:user.id,updated_at:new Date().toISOString()})
      });
      return json(200,{prompt:Array.isArray(updated)?updated[0]||null:null},cors);
    }
    if(action==='admin-ai-override'){
      if(!admin)return json(403,{error:'admin_only'},cors);
      const userId=clean(body?.userId,64),tier=['flash','pro','ultra'].includes(body?.tier)?body.tier:'';
      const daily=Number(body?.dailyLimit),monthly=Number(body?.monthlyLimit),enabled=body?.enabled!==false;
      if(!/^[0-9a-f-]{36}$/i.test(userId)||!tier||!Number.isInteger(daily)||daily<0||daily>10000||!Number.isInteger(monthly)||monthly<0||monthly>100000)
        return json(400,{error:'invalid_user_override'},cors);
      const result=await restJson(url,secret,'wiki_ai_limit_overrides?on_conflict=user_id,tier',{
        method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},
        body:JSON.stringify({user_id:userId,tier,daily_limit:daily,monthly_limit:monthly,enabled,updated_by:user.id,updated_at:new Date().toISOString()})
      });
      return json(200,{override:Array.isArray(result)?result[0]||null:null},cors);
    }
    if(action==='review-queue'){
      if(!admin)return json(403,{error:'admin_only'},cors);
      const revisions=await restJson(url,secret,'wiki_revisions?select=id,page_id,revision_no,title,summary,content,change_summary,created_by,created_at,ai_assisted,ai_model&status=eq.pending_review&order=created_at.asc&limit=100');
      const ids=[...new Set((Array.isArray(revisions)?revisions:[]).map((x)=>x.page_id))];
      const pages=ids.length?await restJson(url,secret,'wiki_pages?select=id,slug,title,summary,category_id,status,created_by&id=in.('+ids.join(',')+')'):[];
      const map=new Map((Array.isArray(pages)?pages:[]).map((x)=>[x.id,x]));
      return json(200,{queue:(Array.isArray(revisions)?revisions:[]).map((x)=>({...x,page:map.get(x.page_id)||null}))},cors);
    }
    if(action==='history'){
      const slug=clean(body?.slug,120),pageId=clean(body?.pageId,64);
      if(!slug&&!pageId)return json(400,{error:'page_identifier_required'},cors);
      const filter=slug?'slug=eq.'+encodeURIComponent(slug):'id=eq.'+encodeURIComponent(pageId);
      const rows=await restJson(url,secret,'wiki_pages?select=id,slug,title,status,created_by,current_revision_id&'+filter+'&limit=1');
      const page=Array.isArray(rows)?rows[0]||null:null;
      if(!page||(page.status!=='published'&&page.created_by!==user?.id&&!admin))return json(404,{error:'page_not_found'},cors);
      const privateHistory=Boolean(admin||(user&&page.created_by===user.id));
      const statusFilter=privateHistory?'':'&status=eq.approved';
      const revisions=await restJson(url,secret,'wiki_revisions?select=id,revision_no,title,summary,status,change_summary,created_by,created_at,reviewed_at,review_note,ai_assisted,ai_model&page_id=eq.'+encodeURIComponent(page.id)+statusFilter+'&order=revision_no.desc&limit=100');
      return json(200,{page,revisions:Array.isArray(revisions)?revisions:[],canRestore:admin},cors);
    }
    if(action==='restore'){
      if(!admin)return json(403,{error:'admin_only'},cors);
      const pageId=clean(body?.pageId,64),revisionId=clean(body?.revisionId,64);
      if(!pageId||!revisionId)return json(400,{error:'restore_target_required'},cors);
      const result=await rpc(url,secret,'wiki_restore_revision',{p_admin_id:user.id,p_page_id:pageId,p_source_revision_id:revisionId});
      return json(200,{result},cors);
    }
    if(action==='review'){
      if(!admin)return json(403,{error:'admin_only'},cors);
      const revisionId=clean(body?.revisionId,64),decision=['approve','reject','return'].includes(body?.decision)?body.decision:'';
      if(!revisionId||!decision)return json(400,{error:'invalid_review'},cors);
      const result=await rpc(url,secret,'wiki_review_revision',{p_admin_id:user.id,p_revision_id:revisionId,p_decision:decision,p_note:clean(body?.note,1200)});
      return json(200,{result},cors);
    }
    return json(400,{error:'unknown_action'},cors);
  }catch(error){
    return json(Number(error?.status)||502,{error:error?.code||'wiki_api_failed',message:error instanceof Error?error.message:'Не удалось обработать Wiki-запрос.'},cors);
  }
});
