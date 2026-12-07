const allowedOrigins = new Set([
  'https://medzuslovjansky-team.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
const ALLOWED_HOSTS = new Set([
  'en.wikipedia.org','ru.wikipedia.org','www.wikidata.org',
  'interslavic-dictionary.com','steen.free.fr',
  'en.wiktionary.org','ru.wiktionary.org'
]);
const MAX_BODY_CHARS=24000;
const MAX_SOURCE_BYTES=1000000;
const MAX_SOURCES=8;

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
  const response=await fetch(url+'/auth/v1/user',{headers:{apikey:publishable,Authorization:'Bearer '+token}});
  if(!response.ok)return null;
  const user=await response.json();return typeof user?.id==='string'?user:null;
}
async function restJson(url,secret,path,init={}){
  const response=await fetch(url+'/rest/v1/'+path,{
    ...init,
    headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json',...(init.headers||{})}
  });
  const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{};}catch{data={message:raw};}
  if(!response.ok)throw new Error(data.message||data.details||data.hint||data.code||'Research database operation failed.');
  return data;
}
async function rpc(url,secret,name,args){
  const response=await fetch(url+'/rest/v1/rpc/'+name,{
    method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},
    body:JSON.stringify(args)
  });
  const raw=await response.text();let data={};try{data=raw?JSON.parse(raw):{};}catch{data={message:raw};}
  if(!response.ok)throw new Error(data.message||data.details||data.hint||data.code||'Research database operation failed.');
  return Array.isArray(data)?data[0]:data;
}
async function isAdmin(url,secret,userId){
  const rows=await restJson(url,secret,'v5_dictionary_admins?select=user_id&user_id=eq.'+encodeURIComponent(userId)+'&limit=1');
  return Array.isArray(rows)&&rows.some(row=>row.user_id===userId);
}
function validatedUrl(raw){
  let value;
  try{value=new URL(clean(raw,2048));}catch{throw new Error('invalid_source_url');}
  if(value.protocol!=='https:'||value.username||value.password||(value.port&&value.port!=='443')||!ALLOWED_HOSTS.has(value.hostname))
    throw new Error('source_domain_not_allowed');
  value.hash='';
  return value;
}
async function readLimited(response,maxBytes){
  const length=Number(response.headers.get('content-length')||0);
  if(length>maxBytes)throw new Error('source_too_large');
  if(!response.body)return '';
  const reader=response.body.getReader(),chunks=[];let total=0;
  while(true){
    const part=await reader.read();if(part.done)break;
    total+=part.value.byteLength;
    if(total>maxBytes){try{await reader.cancel();}catch{}throw new Error('source_too_large');}
    chunks.push(part.value);
  }
  const bytes=new Uint8Array(total);let offset=0;
  for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}
  return new TextDecoder('utf-8',{fatal:false}).decode(bytes);
}
async function safeFetch(rawUrl,accept='text/html,application/json;q=0.9'){
  let target=validatedUrl(rawUrl);
  for(let redirects=0;redirects<=2;redirects++){
    const response=await fetch(target.href,{
      method:'GET',redirect:'manual',
      headers:{Accept:accept,'User-Agent':'SlovoResearcher/5.1 (+https://medzuslovjansky-team.github.io/)'},
      signal:AbortSignal.timeout(15000)
    });
    if([301,302,303,307,308].includes(response.status)){
      if(redirects===2)throw new Error('source_redirect_limit');
      const location=response.headers.get('location');
      if(!location)throw new Error('source_redirect_without_location');
      target=validatedUrl(new URL(location,target).href);
      if(target.hostname!==new URL(rawUrl).hostname)throw new Error('cross_domain_redirect_blocked');
      continue;
    }
    if(!response.ok)throw new Error('source_http_'+response.status);
    const type=(response.headers.get('content-type')||'').toLowerCase();
    if(!(type.includes('text/html')||type.includes('application/json')||type.includes('text/plain')))
      throw new Error('source_content_type_unsupported');
    const text=await readLimited(response,MAX_SOURCE_BYTES);
    return {text,contentType:type,finalUrl:target.href};
  }
  throw new Error('source_fetch_failed');
}
function decodeEntities(value){
  return String(value||'').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"')
    .replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
    .replace(/&#(\d+);/g,(_,n)=>{const code=Number(n);return code>0&&code<=0x10ffff?String.fromCodePoint(code):' ';});
}
function htmlToText(html){
  return decodeEntities(String(html||'')
    .replace(/<!--[\s\S]*?-->/g,' ')
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|aside)[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<(br|hr)\b[^>]*>/gi,'\n')
    .replace(/<\/(p|h1|h2|h3|h4|li|div|section|article|tr)>/gi,'\n')
    .replace(/<[^>]+>/g,' '))
    .replace(/[\t\r ]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
function htmlTitle(html){
  return decodeEntities(String(html||'').match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'').replace(/\s+/g,' ').trim().slice(0,300);
}
function licenseFor(host){
  if(host==='en.wikipedia.org'||host==='ru.wikipedia.org'||host.endsWith('.wiktionary.org'))return 'CC BY-SA 4.0';
  if(host==='www.wikidata.org')return 'CC0 1.0';
  if(host==='interslavic-dictionary.com')return 'CC BY-SA 4.0';
  return 'unknown';
}
function words(value,max=24){return String(value||'').trim().split(/\s+/).filter(Boolean).slice(0,max).join(' ');}
async function wikipediaSearch(topic){
  const url='https://en.wikipedia.org/w/rest.php/v1/search/page?q='+encodeURIComponent(topic)+'&limit=5';
  const fetched=await safeFetch(url,'application/json');
  const data=JSON.parse(fetched.text);
  const items=Array.isArray(data?.pages)?data.pages:[];
  return items.slice(0,5).map(item=>({
    title:clean(item.title,250),
    description:clean(item.description,500),
    excerpt:clean(item.excerpt,800),
    url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(String(item.key||item.title||'').replace(/ /g,'_'))
  })).filter(item=>item.title&&item.url);
}
async function fetchWikipedia(url){
  const parsed=validatedUrl(url),lang=parsed.hostname.startsWith('ru.')?'ru':'en';
  const path=parsed.pathname.match(/^\/wiki\/(.+)$/);
  if(!path)throw new Error('wikipedia_article_url_required');
  const title=decodeURIComponent(path[1]).replace(/_/g,' ');
  const endpoint='https://'+lang+'.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(title);
  const fetched=await safeFetch(endpoint,'application/json');
  const data=JSON.parse(fetched.text);
  const pageUrl=data?.content_urls?.desktop?.page||url;
  return {
    title:clean(data?.title||title,250),
    url:validatedUrl(pageUrl).href,
    host:parsed.hostname,
    text:clean(data?.extract,12000),
    license:'CC BY-SA 4.0',
    attribution:'Wikipedia contributors'
  };
}
async function fetchSource(rawUrl){
  const target=validatedUrl(rawUrl);
  if(target.hostname==='en.wikipedia.org'||target.hostname==='ru.wikipedia.org')return fetchWikipedia(target.href);
  if(target.hostname==='www.wikidata.org'){
    const match=target.pathname.match(/\/wiki\/(Q\d+)/i);
    if(match){
      const fetched=await safeFetch('https://www.wikidata.org/wiki/Special:EntityData/'+match[1]+'.json','application/json');
      const data=JSON.parse(fetched.text),entity=data?.entities?.[match[1]];
      const label=entity?.labels?.en?.value||entity?.labels?.ru?.value||match[1];
      const desc=entity?.descriptions?.en?.value||entity?.descriptions?.ru?.value||'';
      return {title:clean(label,250),url:target.href,host:target.hostname,text:clean(label+'. '+desc,2000),license:'CC0 1.0',attribution:'Wikidata contributors'};
    }
  }
  const fetched=await safeFetch(target.href);
  const title=htmlTitle(fetched.text)||target.hostname;
  const text=fetched.contentType.includes('application/json')
    ? clean(JSON.stringify(JSON.parse(fetched.text)),12000)
    : htmlToText(fetched.text).slice(0,12000);
  if(!text)throw new Error('source_text_empty');
  const host=target.hostname;
  return {
    title,url:fetched.finalUrl,host,text,license:licenseFor(host),
    attribution:host==='interslavic-dictionary.com'?'Interslavic community dictionary':'Unknown author'
  };
}
function slugify(title){
  const map={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',й:'j',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
  const base=clean(title,180).toLocaleLowerCase().replace(/[а-яё]/g,c=>map[c]||'')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,90);
  return (base||'research')+'-'+crypto.randomUUID().slice(0,8);
}
async function attachSource(url,secret,userId,revisionId,source){
  const sourceUrl=source.url;
  const existing=await restJson(url,secret,'wiki_sources?select=id&url=eq.'+encodeURIComponent(sourceUrl)+'&limit=1');
  let id=Array.isArray(existing)?existing[0]?.id:null;
  if(!id){
    const created=await restJson(url,secret,'wiki_sources',{
      method:'POST',headers:{Prefer:'return=representation'},
      body:JSON.stringify({
        title:source.title,url:sourceUrl,author:source.attribution||'',
        publisher:source.host,source_type:'web',license_label:source.license||'unknown',
        reliability:'unassessed',notes:'Slovo Researcher: источник собран автоматически; содержание и права требуют редакторской проверки.',
        created_by:userId
      })
    });
    id=Array.isArray(created)?created[0]?.id:created?.id;
  }
  if(id)await restJson(url,secret,'wiki_revision_sources',{
    method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},
    body:JSON.stringify({revision_id:revisionId,source_id:id,note:'Собрано Slovo Researcher; проверь утверждения, лицензии и надёжность.'})
  });
}
async function updateJob(url,secret,id,patch){
  await restJson(url,secret,'wiki_research_jobs?id=eq.'+encodeURIComponent(id),{
    method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({...patch,updated_at:new Date().toISOString()})
  });
}
Deno.serve(async(req)=>{
  const origin=req.headers.get('origin')||'';
  if(!allowedOrigins.has(origin))return new Response('Origin not allowed',{status:403});
  const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  if(req.method!=='POST')return json(405,{error:'method_not_allowed'},cors);
  try{
    const raw=await req.text();if(raw.length>MAX_BODY_CHARS)return json(413,{error:'request_too_large'},cors);
    let body;try{body=JSON.parse(raw);}catch{return json(400,{error:'invalid_json'},cors);}
    const {url, publishable, secret}=credentials();
    if(!url||!publishable||!secret)return json(503,{error:'backend_not_configured'},cors);
    const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'').trim();
    if(!token)return json(401,{error:'sign_in_required'},cors);
    const user=await authenticate(url,publishable,token);
    if(!user)return json(401,{error:'invalid_session'},cors);
    if(!await isAdmin(url,secret,user.id))return json(403,{error:'admin_only',message:'Researcher доступен только администратору Академии.'},cors);
    const action=clean(body?.action||'run',24);
    if(action==='list'){
      const jobs=await restJson(url,secret,'wiki_research_jobs?select=id,topic,instructions,status,preferred_tier,draft_page_id,source_manifest,result_summary,error_code,created_at,updated_at&order=created_at.desc&limit=50');
      const draftIds=[...new Set((Array.isArray(jobs)?jobs:[]).map(x=>x.draft_page_id).filter(Boolean))];
      let draftMap=new Map();
      if(draftIds.length){
        const pages=await restJson(url,secret,'wiki_pages?select=id,slug,title,status&id=in.('+draftIds.join(',')+')');
        draftMap=new Map((Array.isArray(pages)?pages:[]).map(x=>[x.id,x]));
      }
      return json(200,{jobs:(Array.isArray(jobs)?jobs:[]).map(x=>({...x,draft:draftMap.get(x.draft_page_id)||null}))},cors);
    }
    if(action!=='run')return json(400,{error:'unknown_action'},cors);

    const topic=clean(body?.topic,500);
    const instructions=clean(body?.instructions,4000);
    if(topic.length<3)return json(400,{error:'topic_required',message:'Укажи тему исследования (не менее трёх символов).'},cors);
    const urlLines=Array.isArray(body?.urls)?body.urls.map(x=>clean(x,2048)).filter(Boolean).slice(0,MAX_SOURCES):[];
    if(urlLines.some(x=>{try{validatedUrl(x);return false;}catch{return true;}}))
      return json(400,{error:'source_domain_not_allowed',message:'Поддерживаются только HTTPS-источники из списка: Wikipedia, Wikidata, Wiktionary, InterSlavic Dictionary и Steen.'},cors);

    const job=await restJson(url,secret,'wiki_research_jobs',{
      method:'POST',headers:{Prefer:'return=representation'},
      body:JSON.stringify({
        created_by:user.id,topic,instructions,status:'researching',
        preferred_tier:'pro',source_manifest:[]
      })
    });
    const jobId=Array.isArray(job)?job[0]?.id:null;
    if(!jobId)throw new Error('research_job_create_failed');

    try{
      const discovered=urlLines.length?[]:await wikipediaSearch(topic);
      const urls=[...urlLines,...discovered.map(x=>x.url)].slice(0,MAX_SOURCES);
      const sources=[],errors=[];
      for(const sourceUrl of urls){
        try{
          const source=await fetchSource(sourceUrl);
          if(!sources.some(x=>x.url===source.url))sources.push({...source,accessedAt:new Date().toISOString()});
        }catch(error){errors.push({url:sourceUrl,error:clean(error?.message||error,120)});}
      }
      if(!sources.length)throw Object.assign(new Error('no_research_sources'),{detail:errors});
      const manifest=sources.map((source,i)=>({
        id:'S'+(i+1),title:source.title,url:source.url,domain:source.host,
        license:source.license,attribution:source.attribution,
        accessed_at:source.accessedAt,excerpt:words(source.text,24),
        reliability:'unassessed',trust_status:'unverified'
      }));
      const dossier=[
        '# Исследовательское досье: '+topic,
        '',
        '> Статус: черновик. Внешние материалы собраны автоматически, но не проверены редактором. Не публикуй выводы без проверки.',
        '',
        '## Тема и задача',
        topic,
        instructions||'Собрать исходные материалы и подготовить основу для энциклопедической статьи.',
        '',
        '## План исследования и критерии сопоставления',
        '- Сопоставляй утверждения только там, где источники действительно описывают один и тот же вопрос.',
        '- Различай первичные нормативные описания, справочные страницы и пользовательские/вторичные материалы.',
        '- Отмечай расхождения и пробелы; не усредняй разные нормы.',
        '- Ни один источник пока не прошёл редакторскую оценку: статус всех источников остаётся unverified.',
        '',
        '## Матрица источников',
        '| ID | Домен | Лицензия | Проверка |',
        '|---|---|---|---|',
        ...manifest.map(item=>'| ['+item.id+'] '+item.title+' | '+item.domain+' | '+item.license+' | не оценено |'),
        '',
        '## Материалы и выдержки для проверки',
        ...sources.map((source,i)=>'### [S'+(i+1)+'] '+source.title+'\n'+
          'Источник: '+source.url+'\nЛицензия: '+source.license+' · автор/атрибуция: '+source.attribution+
          '\nПолучено: '+source.accessedAt+'\nКраткая выдержка (не более 24 слов): «'+words(source.text,24)+'»'),
        '',
        '## Что проверить перед написанием статьи',
        '- Сверить ключевые утверждения минимум по двум независимым источникам.',
        '- Проверить, соответствует ли источник предмету и дате исследования.',
        '- Подтвердить лицензию/условия повторного использования каждого источника.',
        '- Для межславянских языковых форм сверить написание, диакритику, часть речи и парадигму с утверждённой грамматикой/словарём.',
        '- Все сомнительные места оставить как вопросы редактору, а не исправлять предположением.',
        '',
        '## Источники',
        ...manifest.map(item=>'['+item.id+'] '+item.title+' — '+item.url+' (лицензия: '+item.license+'; доверие: не оценено)'),
        '',
        errors.length?'## Не удалось получить\n'+errors.map(x=>'- '+x.url+' — '+x.error).join('\n'):''
      ].join('\n');
      const summary='Получено источников: '+sources.length+'. Автоматический поиск: '+(urlLines.length?'не использовался (переданы ссылки)':'Wikipedia')+
        '. Источники не прошли редакторскую проверку.';
      const pageTitle='Исследование: '+topic.slice(0,160);
      const page=await rpc(url,secret,'wiki_create_page',{
        p_user_id:user.id,p_slug:slugify(pageTitle),p_title:pageTitle,
        p_summary:summary.slice(0,600),p_category_id:body?.categoryId||null,
        p_content:dossier.slice(0,100000),p_ai_assisted:true,p_ai_model:'Slovo Researcher · source collection'
      });
      for(const source of sources)await attachSource(url,secret,user.id,page.revision_id,source);
      await updateJob(url,secret,jobId,{
        status:'drafted',draft_page_id:page.page_id,source_manifest:manifest,
        result_summary:summary,error_code:errors.length?'partial_source_errors':''
      });
      return json(200,{
        jobId,jobStatus:'drafted',draftPageId:page.page_id,draftSlug:page.slug,
        sourceCount:sources.length,sourceManifest:manifest,summary,
        warnings:errors,aiSynthesis:false,evidenceMatrix:true,independentDomains:[...new Set(sources.map(source=>source.host))].length,
        note:'Создан черновик с матрицей источников и выдержками до 80 слов. AI-синтез не выполнялся; редактор должен проверить независимость, качество и расхождения источников.'
      },cors);
    }catch(error){
      await updateJob(url,secret,jobId,{
        status:'failed',error_code:clean(error?.message||'research_failed',120),
        result_summary:clean(error?.detail?JSON.stringify(error.detail):'Исследование не выполнено.',6000)
      });
      throw error;
    }
  }catch(error){
    const message=error instanceof Error?error.message:'Не удалось выполнить исследование.';
    return json(Number(error?.status)||502,{error:'wiki_research_failed',message},cors);
  }
});
