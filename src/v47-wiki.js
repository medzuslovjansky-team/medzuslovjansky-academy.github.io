import { buildWikiAiPayload, formatWikiQuota, parseWikiSourceLines, slugifyWikiTitle, WIKI_AI_MODES } from './lib/v47-wiki.js';

const cloud = () => window.medzuCloud;
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const signedIn = () => Boolean(cloud()?.getSession?.()?.user?.id);
const toast = (message) => { const node=$('toast'); if(!node){console.info(message);return;} node.textContent=String(message??''); node.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>node.classList.remove('show'),2800); };
let categories=[], pages=[], article=null, draft=null, quota=null, quotaError='', quotaLoading=false, admin=false, busy=false, searchDelay=null, captchaId=null, captchaToken='', categoryFilter='';

function headingSlug(value){
  const base=String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'section';
  return base;
}
function extractWikiHeadings(value){
  const counts=new Map();
  return String(value||'').replace(/\r/g,'').split('\n').map((line)=>{
    const m=/^(#{1,3})\s+(.+?)\s*$/.exec(line);if(!m)return null;
    const level=m[1].length,title=m[2].trim(),base=headingSlug(title),count=(counts.get(base)||0)+1;
    counts.set(base,count);
    return {level,title,id:'wiki-'+base+(count>1?'-'+count:'')};
  }).filter(Boolean);
}
function inlineMarkdown(value){
  let html=esc(value);
  html=html.replace(/!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)/g,'<figure class="wiki-inline-figure"><img src="$2" alt="$1" loading="lazy" decoding="async"><figcaption>$1</figcaption></figure>');
  html=html.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(_match,title,label)=>{
    const target=String(title||'').trim();
    return '<a class="wiki-internal-link" href="#" data-wiki-action="open" data-slug="'+esc(slugifyWikiTitle(target))+'">'+esc(label||target)+'</a>';
  });
  html=html.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const tick=String.fromCharCode(96);
  html=html.replace(new RegExp(tick+'([^'+tick+']+)'+tick,'g'),'<code>$1</code>');
  html=html.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  return html;
}
function markdown(value){
  const out=[];let listType='',headingIndex=0,codeMode=false,codeLines=[],codeLanguage='';
  const headings=extractWikiHeadings(value);
  const close=()=>{if(listType){out.push('</'+listType+'>');listType='';}};
  for(const raw of String(value||'').replace(/\r/g,'').split('\n')){
    const line=raw.trimEnd();
    if(/^```/.test(line)){close();if(!codeMode){codeMode=true;codeLines=[];codeLanguage=line.slice(3).trim();}else{out.push('<pre class="wiki-code-block" data-language="'+esc(codeLanguage)+'"><code>'+esc(codeLines.join('\n'))+'</code></pre>');codeMode=false;codeLines=[];}continue;}
    if(codeMode){codeLines.push(line);continue;}
    if(!line.trim()){close();continue;}
    const h=/^(#{1,3})\s+(.+)$/.exec(line);
    if(h){
      close();const n=h[1].length+1,info=headings[headingIndex++];
      out.push('<h'+n+' id="'+esc(info?.id||'wiki-section')+'">'+inlineMarkdown(h[2])+'</h'+n+'>');
    }else if(/^\s*[-*]\s+/.test(line)||/^\s*\d+[.)]\s+/.test(line)){
      const nextType=/^\s*[-*]\s+/.test(line)?'ul':'ol';
      if(listType!==nextType){close();out.push('<'+nextType+'>');listType=nextType;}
      out.push('<li>'+inlineMarkdown(line.replace(/^\s*(?:[-*]|\d+[.)])\s+/,''))+'</li>');
    }else if(line.trim()==='---'||line.trim()==='***'){
      close();out.push('<hr class="wiki-divider">');
    }else if(/^>\s?/.test(line)){
      close();out.push('<blockquote>'+inlineMarkdown(line.replace(/^>\s?/,''))+'</blockquote>');
    }else{close();out.push('<p>'+inlineMarkdown(line)+'</p>');}
  }
  close();if(codeMode)out.push('<pre class="wiki-code-block"><code>'+esc(codeLines.join('\n'))+'</code></pre>');return out.join('');
}
function statusName(v){return ({draft:'Черновик',pending_review:'На проверке',published:'Опубликована',archived:'В архиве',approved:'Одобрена',rejected:'Отклонена'})[v]||v||'Черновик';}
function activate(){
  const p=$('page');if(p)p.innerHTML='';
  document.querySelectorAll('[data-view="wiki"]').forEach((n)=>n.classList.add('active'));
  document.querySelectorAll('[data-view]:not([data-view="wiki"])').forEach((n)=>n.classList.remove('active'));
  if($('crumb'))$('crumb').textContent='АКАДЕМИЯ / SLOVO WIKI';
}
function getSiteKey(){return document.querySelector('meta[name="turnstile-site-key"]')?.content?.trim()||'';}
function mountCaptcha(){
  if(signedIn())return;
  const key=getSiteKey(),holder=$('wiki-turnstile');
  if(!holder||!key||key.startsWith('%'))return;
  const mount=()=>{if(window.turnstile&&holder.isConnected&&captchaId===null){
    captchaId=window.turnstile.render(holder,{sitekey:key,theme:'light',callback:(t)=>captchaToken=t,'expired-callback':()=>captchaToken='','error-callback':()=>captchaToken=''});
  }};
  if(window.turnstile){mount();return;}
  let script=document.querySelector('script[data-wiki-turnstile]');
  if(!script){script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;script.dataset.wikiTurnstile='1';script.onload=mount;document.head.append(script);}
  else script.addEventListener('load',mount,{once:true});
}
function resetCaptcha(){if(window.turnstile&&captchaId!==null){try{window.turnstile.reset(captchaId);}catch{}}captchaToken='';}

async function loadHome(){
  activate();$('page').innerHTML='<div class="wiki-loading"><span class="wiki-spinner"></span><p>Загружаем энциклопедию…</p></div>';
  try{
    const r=await Promise.all([cloud().wikiApi({action:'categories'}),cloud().wikiApi({action:'list',query:'',categoryId:''}),cloud().wikiApi({action:'status'})]);
    categories=r[0].categories||[];pages=r[1].pages||[];admin=r[2].isAdmin===true;renderHome();
  }catch(e){$('page').innerHTML='<section class="wiki-empty"><h2>Не удалось открыть Wiki</h2><p>'+esc(e.message)+'</p><button class="wiki-button" data-wiki-action="reload">Повторить</button></section>';}
}
function renderHome(){
  activate();
  const total=pages.length;
  const categoryButtons=categories.map((c)=>{
    const count=pages.filter((p)=>String(p.category_id||p.category?.id||'')===String(c.id)).length;
    return '<button class="wiki-rail-category '+(categoryFilter===c.id?'active':'')+'" data-wiki-category="'+esc(c.id)+'">'+
      '<span class="wiki-rail-category-mark">◈</span><span class="wiki-rail-category-copy"><b>'+esc(c.title)+'</b><small>'+count+' материалов в текущей выборке</small></span><span class="wiki-rail-arrow">›</span></button>';
  }).join('');
  let html='<div class="wiki-shell wiki-home-v2">';
  html+='<header class="wiki-home-heading"><div><div class="wiki-eyebrow">OPEN KNOWLEDGE · MEDŽUSLOVJANSKY</div><h1>Slovo Wiki</h1><p>Живая энциклопедия межславянского языка: грамматика, произношение, словарь, история и культура. Статьи связаны между собой и проходят редакционную проверку.</p></div>';
  html+='<div class="wiki-home-actions"><button class="wiki-button primary" data-wiki-action="new">＋ Создать статью</button><button class="wiki-button" data-wiki-action="mine">Мои материалы</button>'+(admin?'<button class="wiki-button" data-wiki-action="queue">Очередь проверки</button><button class="wiki-button" data-wiki-action="ai-settings">Настройки AI</button><button class="wiki-button" data-wiki-action="research">Исследователь</button>':'')+'</div></header>';
  html+='<section class="wiki-search-panel wiki-search-v2"><div class="wiki-search-box"><span>⌕</span><input id="wiki-search" placeholder="Поиск по названию, термину и содержимому статей…" autocomplete="off"></div><select id="wiki-category-filter"><option value="">Все категории</option>'+categories.map((c)=>'<option value="'+esc(c.id)+'" '+(categoryFilter===c.id?'selected':'')+'>'+esc(c.title)+'</option>').join('')+'</select><span class="wiki-search-hint">Поиск по Wiki</span></section>';
  html+='<div class="wiki-home-layout"><aside class="wiki-home-rail"><div class="wiki-rail-heading"><b>Разделы знаний</b><span>'+categories.length+'</span></div><button class="wiki-rail-category '+(!categoryFilter?'active':'')+'" data-wiki-category=""><span class="wiki-rail-category-mark">⌂</span><span class="wiki-rail-category-copy"><b>Все статьи</b><small>'+total+' материалов</small></span><span class="wiki-rail-arrow">›</span></button>'+categoryButtons+
    '<div class="wiki-rail-note"><b>Редакционный стандарт</b><p>Существенные изменения сохраняются как новые редакции. Источники и спорные места остаются видимыми проверяющим.</p></div></aside>';
  html+='<section class="wiki-home-results"><div class="wiki-section-heading wiki-results-heading"><div><div class="wiki-eyebrow">БИБЛИОТЕКА</div><h2>'+(categoryFilter?esc(categories.find((c)=>c.id===categoryFilter)?.title||'Выбранный раздел'):'Последние статьи')+'</h2><p>Материалы, доступные в текущем разделе</p></div><span class="wiki-results-count">'+total+' '+(total===1?'статья':'статей')+'</span></div>';
  html+='<div class="wiki-article-grid wiki-article-grid-v2" id="wiki-article-grid">'+articleCards(pages)+'</div></section></div>';
  html+='<footer class="wiki-home-footer"><span>Slovo Wiki · Академическая энциклопедия</span><span>Черновики не публикуются автоматически</span></footer></div>';
  $('page').innerHTML=html;
}
function articleCards(items){
  if(!items.length)return '<div class="wiki-empty-inline wiki-empty-v2"><span>⌕</span><b>Ничего не найдено</b><small>Измени запрос или выбери другую категорию.</small></div>';
  return items.map((p)=>{
    const category=p.category?.title||categories.find((c)=>String(c.id)===String(p.category_id))?.title||'Slovo Wiki';
    
    const excerpt=p.summary||p.excerpt||'Открыть энциклопедическую статью';
    return '<button class="wiki-article-card wiki-article-card-v2" data-wiki-action="open" data-slug="'+esc(p.slug)+'">'+
      '<span class="wiki-card-meta"><span>'+esc(category)+'</span></span>'+
      '<strong>'+esc(p.title)+'</strong><span class="wiki-card-excerpt">'+esc(excerpt)+'</span>'+
      '<span class="wiki-card-link">Открыть статью <b>↗</b></span></button>';
  }).join('');
}
async function search(query,categoryId){
  categoryFilter=categoryId||'';
  try{
    const r=await cloud().wikiApi({action:'list',query,categoryId:categoryFilter});
    pages=r.pages||[];
    if($('wiki-article-grid'))$('wiki-article-grid').innerHTML=articleCards(pages);
    document.querySelectorAll('[data-wiki-category]').forEach((node)=>{
      node.classList.toggle('active',String(node.dataset.wikiCategory||'')===String(categoryFilter));
    });
    const count=$('wiki-results-count');if(count)count.textContent=String(pages.length);
  }catch(e){toast(e.message);}
}
async function openArticle(slug){
  activate();$('page').innerHTML='<div class="wiki-loading"><span class="wiki-spinner"></span><p>Открываем статью…</p></div>';
  try{article=await cloud().wikiApi({action:'get',slug});renderArticle();}
  catch(e){$('page').innerHTML='<section class="wiki-empty"><h2>Статья недоступна</h2><p>'+esc(e.message)+'</p><button class="wiki-button" data-wiki-action="home">К энциклопедии</button></section>';}
}
function renderArticle(){
  activate();const p=article?.page,r=article?.revision;if(!p||!r)return loadHome();
  const category=categories.find((c)=>String(c.id)===String(p.category_id))?.title||'Slovo Wiki';
  const sources=(article.sources||[]).map((s)=>{
    const a=s.wiki_sources||{};
    return '<li><a href="'+esc(a.url||'#')+'" target="_blank" rel="noopener noreferrer">'+esc(a.title||a.url||'Источник')+'</a>'+(a.publisher?'<small>'+esc(a.publisher)+'</small>':'')+'</li>';
  }).join('');
  const headings=extractWikiHeadings(r.content||'');
  const text=String(r.content||'').replace(/[#>*_\-\[\]()!]/g,' ').trim();
  const wordCount=text?text.split(/\s+/).length:0;
  const readMinutes=Math.max(1,Math.ceil(wordCount/220));
  const toc=headings.length?headings.map((h)=>'<a class="wiki-toc-link level-'+h.level+'" href="#'+esc(h.id)+'">'+esc(h.title)+'</a>').join(''):'<span class="wiki-toc-empty">В статье пока нет заголовков</span>';
  
  const state=r.status==='approved'?statusName(p.status):statusName(r.status)+' · предпросмотр';
  let html='<div class="wiki-shell wiki-reader-v2">';
  html+='<nav class="wiki-breadcrumbs"><button data-wiki-action="home">Slovo Wiki</button><span>›</span><span>'+esc(category)+'</span><span>›</span><b>'+esc(r.title)+'</b></nav>';
  html+='<div class="wiki-reader-layout-v2"><aside class="wiki-reader-toc"><div class="wiki-reader-toc-sticky"><div class="wiki-toc-kicker">НАВИГАЦИЯ ПО СТАТЬЕ</div><b class="wiki-toc-title">Содержание</b><nav>'+toc+'</nav><div class="wiki-toc-rule"></div><div class="wiki-toc-facts"><span><b>'+wordCount.toLocaleString('ru-RU')+'</b><small>слов</small></span><span><b>'+readMinutes+' мин</b><small>чтение</small></span><span><b>'+(article.sources||[]).length+'</b><small>источников</small></span></div></div></aside>';
  html+='<main class="wiki-reader-main"><article class="wiki-article wiki-article-v2"><header class="wiki-article-header"><div class="wiki-article-kicker"><span class="wiki-category-label">'+esc(category)+'</span><span>·</span><span>РЕДАКЦИЯ '+esc(r.revision_no)+'</span></div>';
  html+='<h1>'+esc(r.title)+'</h1><p class="wiki-lead">'+esc(r.summary||'')+'</p><div class="wiki-article-meta"><span class="wiki-meta-status">'+esc(state)+'</span>'+(r.ai_assisted?'<span>Подготовлено с AI</span>':'')+'<span>'+readMinutes+' мин чтения</span></div></header>';
  html+='<div class="wiki-prose wiki-prose-v2">'+markdown(r.content)+'</div>';
  html+='<section class="wiki-sources wiki-sources-v2"><div class="wiki-sources-heading"><div><div class="wiki-eyebrow">ПРОВЕРЯЕМОСТЬ</div><h3>Источники и литература</h3></div><span>'+((article.sources||[]).length)+' ссылок</span></div>'+(sources?'<ol>'+sources+'</ol>':'<p>Источники пока не добавлены. Проверяющий может запросить подтверждения для отдельных утверждений.</p>')+'</section>';
  html+='<div class="wiki-article-footer wiki-article-footer-v2"><div><b>Нашёл неточность или хочешь дополнить материал?</b><small>Предложенная правка создаст новую редакцию и не изменит опубликованный текст до проверки.</small></div><div class="wiki-footer-actions"><button class="wiki-button" data-wiki-action="history" data-page-id="'+esc(p.id)+'">История версий</button><button class="wiki-button primary" data-wiki-action="edit" data-page-id="'+esc(p.id)+'">Предложить правку</button></div></div></article></main>';
  html+='<aside class="wiki-reader-tools"><div class="wiki-reader-tools-card"><div class="wiki-eyebrow">О СТАТЬЕ</div><b>'+esc(r.title)+'</b><p>Каждая редакция хранится отдельно. Изменения проходят редакционную проверку.</p><div class="wiki-tool-fact"><span>Статус</span><b>'+esc(state)+'</b></div><div class="wiki-tool-fact"><span>Редакция</span><b>№ '+esc(r.revision_no)+'</b></div><button class="wiki-button primary" data-wiki-action="edit" data-page-id="'+esc(p.id)+'">Редактировать статью</button><button class="wiki-button" data-wiki-action="history" data-page-id="'+esc(p.id)+'">Смотреть историю</button></div></aside>';
  html+='</div></div>';
  $('page').innerHTML=html;
}
function emptyDraft(){return {pageId:'',revisionId:'',title:'',summary:'',categoryId:categories[0]?.id||'',content:'',sources:'',changeSummary:'Первоначальная статья',aiAssisted:false,aiModel:'',tier:'flash',task:'compose',instruction:'',result:'',imageDataUrl:'',imageName:'',generatedImage:null,imagePrompt:'',editorMode:'source',proposal:null,proposalBase:null};}
async function openEditor(pageId){
  draft=emptyDraft();activate();
  if(pageId){
    $('page').innerHTML='<div class="wiki-loading"><span class="wiki-spinner"></span><p>Загружаем редакцию…</p></div>';
    try{
      const data=await cloud().wikiApi({action:'get',pageId});
      draft.pageId=data.page.id;draft.revisionId=data.revision?.id||'';draft.title=data.revision?.title||data.page.title||'';
      draft.summary=data.revision?.summary||data.page.summary||'';draft.categoryId=data.page.category_id||categories[0]?.id||'';
      draft.content=data.revision?.content||'';draft.sources=(data.sources||[]).map((s)=>s.wiki_sources?.url||'').filter(Boolean).join('\n');
      draft.changeSummary='Предложение новой редакции';draft.task='agent';draft.tier=quota?.ultraAllowed?'ultra':'pro';
    }catch(e){toast(e.message);return loadHome();}
  }
  renderEditor();
  await loadWikiAiStatus();
}
async function loadWikiAiStatus(){
  quotaLoading=true;quotaError='';refreshQuota();
  try{
    const q=await cloud().wikiAiStatus();
    quota=q;quotaLoading=false;
    if(draft?.task==='agent'&&!draft.imageDataUrl&&q.ultraAllowed&&draft.tier!=='ultra'){
      draft.tier='ultra';renderEditor();return;
    }
    refreshQuota();
  }catch(error){
    quota=null;quotaLoading=false;
    quotaError=String(error?.message||'Не удалось проверить подключение к Slovo AI.').slice(0,240);
    refreshQuota();
  }
}
function quotaText(tier){
  const row=quota?.tiers?.find((x)=>x.tier===tier);
  if(!row)return quotaError?'Ошибка проверки':quotaLoading?'Проверяем…':'Нет данных';
  return formatWikiQuota(row.used?.daily,row.limit?.daily_limit)+' сегодня · '+formatWikiQuota(row.used?.monthly,row.limit?.monthly_limit)+' за месяц';
}
function refreshQuota(){
  const node=$('wiki-ai-status');if(!node)return;
  const providerClass=quotaError?'pending':quota?.providerReady?'ready':'pending';
  const providerMessage=quotaLoading?'Проверяем модельный шлюз…':quotaError?'Не удалось проверить статус: '+esc(quotaError):quota?.providerReady?'Модельный шлюз подключён.':'AI-шлюз ожидает production-провайдера.';
  const imageMessage=quotaLoading?'проверяется':quotaError?'не проверено':quota?.imageGenerationReady?'провайдер настроен; для генерации нужен вход в аккаунт':'провайдер не настроен';
  node.innerHTML='<div class="wiki-ai-status-head"><span class="wiki-ai-spark">✦</span><strong>Slovo AI</strong><span class="wiki-ai-separate">Отдельные лимиты</span></div><div class="wiki-quota-list"><div><b>Flash</b><span>'+esc(quotaText('flash'))+'</span></div><div><b>Pro</b><span>'+esc(quotaText('pro'))+'</span></div><div><b>Ultra</b><span>'+esc(quotaText('ultra'))+'</span></div></div><div class="wiki-provider-note '+providerClass+'">'+providerMessage+'</div><div class="wiki-ultra-access-note">'+(quota?.ultraAllowed?'Ultra разрешён этому аккаунту.':'Ultra доступен администраторам и по индивидуальному разрешению.')+'</div><div class="wiki-ultra-access-note">Генерация иллюстраций: '+imageMessage+'.</div>'+(quotaError?'<button class="wiki-button" data-wiki-action="refresh-ai-status">Повторить проверку</button>':'');
  const ultraButton=document.querySelector('[data-wiki-tier="ultra"]');
  if(ultraButton){ultraButton.disabled=quota?.ultraAllowed!==true||Boolean(draft?.imageDataUrl);ultraButton.title=ultraButton.disabled?'Ultra требует индивидуального разрешения и не принимает изображения.':'';}
  const generateButton=document.querySelector('[data-wiki-action="generate"]');
  if(generateButton){
    const selected=quota?.tiers?.find((x)=>x.tier===(draft?.tier||'flash'));
    const available=selected?.providerReady===true&&(!draft?.imageDataUrl||draft?.tier==='pro')&&(draft?.task!=='agent'||draft?.tier!=='flash');
    generateButton.disabled=busy||!available;
    generateButton.title=available?'':'Проверь доступ к выбранной модели. Для OCR прикреплённого изображения требуется Pro.';
    generateButton.textContent=busy?'Модель работает…':available?'✦ Выполнить задачу':'Выбранная модель недоступна';
  }
  const imageButton=document.querySelector('[data-wiki-action="generate-image"]');if(imageButton){const imageAllowed=signedIn()&&quota?.imageGenerationReady===true;imageButton.disabled=busy||!imageAllowed;imageButton.title=imageAllowed?'':'Для создания иллюстраций нужны вход в аккаунт Академии и настроенный NVIDIA_API_KEY.';}
}
function renderEditor(){
  activate();
  const opts=categories.map((c)=>'<option value="'+esc(c.id)+'" '+(c.id===draft.categoryId?'selected':'')+'>'+esc(c.title)+'</option>').join('');
  const words=draft.content.trim()?draft.content.trim().split(/\s+/).length:0;
  const chars=draft.content.length;
  const sourceMode=draft.editorMode!=='preview';
  let html='<div class="wiki-shell wiki-editor-shell wiki-editor-v49">';
  html+='<div class="wiki-editor-top"><button class="wiki-back" data-wiki-action="home">← Назад к энциклопедии</button><div class="wiki-editor-top-meta"><span class="wiki-draft-state">● Черновик</span><span class="wiki-save-hint">Ничего не публикуется без твоего подтверждения</span></div></div>';
  html+='<header class="wiki-editor-head-v49"><div><div class="wiki-eyebrow">SLOVO WIKI · РЕДАКЦИОННОЕ ПРОСТРАНСТВО</div><h1>'+(draft.pageId?'Редактирование статьи':'Новая статья')+'</h1><p>Пиши в Markdown, проверяй отображение и используй Slovo AI для содержательных правок. Каждое изменение можно проверить до сохранения.</p></div><div class="wiki-editor-head-actions"><button class="wiki-button" data-wiki-action="save">Сохранить черновик</button><button class="wiki-button primary" data-wiki-action="submit">Отправить на проверку</button></div></header>';
  html+='<div class="wiki-editor-grid wiki-editor-grid-v49"><section class="wiki-editor-main wiki-editor-main-v49">';
  html+='<div class="wiki-editor-fields-grid"><label class="wiki-field"><span>Название статьи</span><input id="wiki-title" maxlength="180" value="'+esc(draft.title)+'" placeholder="Например, Система падежей"></label>';
  html+='<label class="wiki-field"><span>Раздел энциклопедии</span><select id="wiki-cat">'+opts+'</select></label>';
  html+='<label class="wiki-field wiki-field-wide"><span>Краткое описание</span><input id="wiki-summary" maxlength="600" value="'+esc(draft.summary)+'" placeholder="Что читатель узнает из этой статьи"></label></div>';
  html+='<section class="wiki-content-workspace"><div class="wiki-content-workspace-head"><div><div class="wiki-eyebrow">СОДЕРЖАНИЕ</div><h2>Текст статьи</h2><p>Один раздел — одна мысль. Подтверждай примеры и отделяй варианты от основной нормы.</p></div><div class="wiki-editor-mode-switch"><button class="'+(sourceMode?'active':'')+'" data-wiki-action="editor-mode" data-mode="source">✎ Текст</button><button class="'+(!sourceMode?'active':'')+'" data-wiki-action="editor-mode" data-mode="preview">◉ Предпросмотр</button></div></div>';
  html+='<div class="wiki-markdown-toolbar"><div class="wiki-markdown-tools">';
  html+='<button type="button" data-wiki-action="format" data-format="h2">H2</button><button type="button" data-wiki-action="format" data-format="h3">H3</button><span></span><button type="button" data-wiki-action="format" data-format="bold"><b>B</b></button><button type="button" data-wiki-action="format" data-format="italic"><i>I</i></button><button type="button" data-wiki-action="format" data-format="quote">❝</button><button type="button" data-wiki-action="format" data-format="list">• Список</button><button type="button" data-wiki-action="format" data-format="number">1. Список</button><button type="button" data-wiki-action="format" data-format="link">↗ Ссылка</button><button type="button" data-wiki-action="format" data-format="image">▧ Рисунок</button></div>';
  html+='<div class="wiki-content-stats" id="wiki-content-stats">'+words.toLocaleString('ru-RU')+' слов · '+chars.toLocaleString('ru-RU')+' знаков</div></div>';
  html+='<div class="wiki-content-source-wrap" '+(sourceMode?'':'hidden')+'><textarea id="wiki-content" rows="26" spellcheck="true" placeholder="# Название раздела&#10;&#10;Объясни понятие, затем приведи проверенный пример и перевод…">'+esc(draft.content)+'</textarea></div>';
  html+='<article id="wiki-content-preview" class="wiki-content-preview wiki-prose-v2" '+(sourceMode?'hidden':'')+'>'+(draft.content.trim()?markdown(draft.content):'<div class="wiki-empty-inline">Предпросмотр появится здесь после ввода текста.</div>')+'</article></section>';
  html+='<div class="wiki-editor-lower-grid"><label class="wiki-field"><span>Источники и литература</span><textarea id="wiki-sources" rows="4" placeholder="https://...">'+esc(draft.sources)+'</textarea><small>Один URL на строку. Источник должен подтверждать конкретный тезис.</small></label>';
  html+='<label class="wiki-field"><span>Комментарий к редакции</span><textarea id="wiki-change" rows="4" maxlength="600" placeholder="Что изменено и почему">'+esc(draft.changeSummary)+'</textarea><small>Этот комментарий будет показан в истории версий.</small></label></div>';
  html+='<div class="wiki-editor-actions wiki-editor-actions-v49"><button class="wiki-button" data-wiki-action="save">Сохранить черновик</button><button class="wiki-button primary" data-wiki-action="submit">Отправить на проверку</button></div>';
  html+='<p class="wiki-editor-footnote">Публикация возможна только после проверки. Предложенная правка опубликованной статьи не меняет текущую версию до одобрения.</p></section>';
  html+='<aside class="wiki-ai-panel wiki-ai-panel-v49"><div id="wiki-ai-status" class="wiki-ai-status"><p>Загружаем квоты…</p></div><div class="wiki-ai-title"><h3>Помощник редактора · Slovo AI</h3><p>Сначала анализ, затем конкретные изменения с полным сравнением. Если правка не нужна, AI должен честно оставить раздел без изменений.</p></div>';
  html+='<div class="wiki-ai-mode-grid wiki-ai-mode-grid-v49">';
  html+='<button class="wiki-ai-mode '+(draft.tier==='flash'?'active':'')+'" data-wiki-tier="flash" '+(draft.task==='agent'||draft.imageDataUrl?'disabled':'')+'><span>Slovo AI V1.5</span><b>Flash</b><small>Nemotron 3.5 Lightning 30B · общий помощник</small></button>';
  html+='<button class="wiki-ai-mode '+(draft.tier==='pro'?'active':'')+'" data-wiki-tier="pro" '+(draft.imageDataUrl?'disabled':'')+'><span>Slovo AI V1.5</span><b>Pro</b><small>Nemotron 3.5 Super-VL 120B · сложные задачи и Vision</small></button>';
  html+='<button class="wiki-ai-mode wiki-ai-mode-ultra '+(draft.tier==='ultra'?'active':'')+'" data-wiki-tier="ultra" '+(quota?.ultraAllowed!==true||draft.imageDataUrl?'disabled':'')+'><span>Отдельная экспертная модель</span><b>Slovo AI V1 Ultra</b><small>Nemotron 3 Ultra 550B · глубокий анализ и инструменты</small></button></div>';
  html+='<label class="wiki-field"><span>Режим работы</span><select id="wiki-ai-task">'+
    '<option value="agent" '+(draft.task==='agent'?'selected':'')+'>Работа с инструментами</option>'+
    '<option value="basic" '+(draft.task==='basic'?'selected':'')+'>Базовая работа</option></select></label>';
  html+='<label class="wiki-field"><span>Задание редактору</span><textarea id="wiki-ai-instruction" rows="5" placeholder="Например: найди фактические неточности, проверь формы по эталонным статьям, убери повторы и добавь недостающие объяснения с примерами…">'+esc(draft.instruction)+'</textarea></label>';
  html+='<div class="wiki-ai-tools-note"><b>Инструменты редактора</b><span>Обзор структуры · поиск · чтение раздела · точечная замена · добавление раздела · обновление метаданных</span><small>Агент может работать на Pro или Ultra. Для OCR и анализа изображений используется Pro.</small></div>';
  html+='<label class="wiki-field wiki-image-upload"><span>Изображение для OCR и анализа (Pro)</span><input id="wiki-ai-image" type="file" accept="image/*"><small>Браузер уменьшит изображение до 1024 px перед отправкой.</small></label>';
  html+='<div id="wiki-ai-image-preview" class="wiki-ai-image-preview" '+(draft.imageDataUrl?'':'hidden')+'>'+(draft.imageDataUrl?'<img src="'+esc(draft.imageDataUrl)+'" alt="Прикреплённое изображение"><div><b>'+esc(draft.imageName||'Изображение')+'</b><button type="button" class="wiki-button" data-wiki-action="remove-image">Убрать</button></div>':'')+'</div>';
  html+='<section class="wiki-image-generator"><div class="wiki-eyebrow">NVIDIA FLUX · ИЛЛЮСТРАЦИИ</div><b>Создать иллюстрацию для статьи</b><textarea id="wiki-ai-image-prompt" rows="3" placeholder="Опиши конкретный рисунок или схему…">'+esc(draft.imagePrompt||'')+'</textarea><button class="wiki-button" data-wiki-action="generate-image" '+(quota?.imageGenerationReady?'':'disabled')+'>✦ Создать иллюстрацию</button><small>Flash подготовит английское описание, FLUX.1-schnell сохранит готовое изображение в Wiki Media.</small></section>';
  if(draft.generatedImage)html+='<section class="wiki-generated-image"><img src="'+esc(draft.generatedImage.url)+'" alt="Сгенерированная иллюстрация"><div><b>Иллюстрация готова</b><small>Сохранена в Wiki Media · '+esc(draft.generatedImage.seed??'')+'</small><button class="wiki-button primary" data-wiki-action="insert-generated-image">Вставить в статью</button></div></section>';
  html+='<div class="wiki-ai-selection">Инструментальный режим передаёт всю статью и обращается к эталонному корпусу Wiki. Обычные задачи могут использовать выделенный фрагмент.</div><button class="wiki-button ai-run" data-wiki-action="generate" disabled>✦ Выполнить задачу</button>';
  html+='<div id="wiki-ai-preview" class="wiki-ai-preview" '+(draft.result?'':'hidden')+'><div class="wiki-preview-heading"><b>Предложение Slovo AI</b><span>Не опубликовано</span></div><div class="wiki-preview-text">'+markdown(draft.result)+'</div><div class="wiki-preview-actions"><button class="wiki-button primary" data-wiki-action="insert">Вставить в редактор</button><button class="wiki-button" data-wiki-action="replace">Заменить выделенное</button></div></div>';
  if(!signedIn())html+='<div class="wiki-guest-challenge"><b>Гостевой режим</b><p>Для защиты от автоматических запросов нужна короткая проверка.</p><div id="wiki-turnstile"></div><small>Сохранение и отправка на проверку доступны после входа в аккаунт.</small></div>';
  html+='</aside></div>';
  html+='<div id="wiki-agent-preview-root">'+(draft.proposal?renderAgentProposal():'')+'</div>';
  html+='</div>';
  $('page').innerHTML=html;refreshQuota();refreshContentStats();mountCaptcha();
}
function refreshContentStats(){
  const field=$('wiki-content'),node=$('wiki-content-stats');
  if(!field||!node)return;
  const content=String(field.value||'');
  const words=content.trim()?content.trim().split(/\s+/).length:0;
  node.textContent=words.toLocaleString('ru-RU')+' слов · '+content.length.toLocaleString('ru-RU')+' знаков';
}
function formatWikiContent(kind){
  const field=$('wiki-content');if(!field||draft?.editorMode==='preview'){toast('Переключись в режим «Текст», чтобы форматировать.');return;}
  const value=field.value,start=field.selectionStart??value.length,end=field.selectionEnd??start;
  const selected=value.slice(start,end);
  let replacement=selected,caretStart=0,caretEnd=0;
  if(kind==='h2'||kind==='h3'||kind==='quote'||kind==='list'||kind==='number'){
    const prefix=kind==='h2'?'## ':kind==='h3'?'### ':kind==='quote'?'> ':kind==='number'?'1. ':'- ';
    const lineStart=value.lastIndexOf('\n',Math.max(0,start-1))+1;
    replacement=prefix+selected;caretStart=lineStart;caretEnd=lineStart+replacement.length;
    const updated=value.slice(0,lineStart)+replacement+value.slice(end);
    field.value=updated;draft.content=updated;
    field.focus();field.setSelectionRange(caretStart,caretEnd);refreshContentStats();return;
  }
  if(kind==='bold'||kind==='italic'){
    const marker=kind==='bold'?'**':'*';
    replacement=marker+selected+marker;caretStart=start+marker.length;caretEnd=caretStart+selected.length;
  }else if(kind==='link'){
    replacement='['+(selected||'текст ссылки')+'](https://...)';
    caretStart=start+1;caretEnd=caretStart+(selected||'текст ссылки').length;
  }else if(kind==='image'){
    replacement='!['+(selected||'описание изображения')+'](https://...)';
    caretStart=start+2;caretEnd=caretStart+(selected||'описание изображения').length;
  }
  const updated=value.slice(0,start)+replacement+value.slice(end);
  field.value=updated;draft.content=updated;field.focus();field.setSelectionRange(caretStart,caretEnd);refreshContentStats();
}
function syncDraft(){
  if(!draft)return;const val=(id)=>$(id)?.value;
  draft.title=val('wiki-title')??draft.title;draft.summary=val('wiki-summary')??'';
  draft.categoryId=val('wiki-cat')??draft.categoryId;draft.content=val('wiki-content')??draft.content;
  draft.sources=val('wiki-sources')??draft.sources;draft.changeSummary=val('wiki-change')??'';
  draft.instruction=val('wiki-ai-instruction')??draft.instruction;draft.task=val('wiki-ai-task')??draft.task;draft.imagePrompt=val('wiki-ai-image-prompt')??draft.imagePrompt;
}
async function saveDraft(){
  syncDraft();if(!signedIn()){toast('Чтобы сохранить статью, войди в аккаунт Академии.');return false;}
  if(draft.title.trim().length<2||!draft.content.trim()){toast('Добавь название и текст статьи.');return false;}
  const sources=parseWikiSourceLines(draft.sources);
  try{
    let result;
    if(!draft.pageId){
      result=await cloud().wikiApi({action:'create',title:draft.title,summary:draft.summary,categoryId:draft.categoryId,content:draft.content,aiAssisted:draft.aiAssisted,aiModel:draft.aiModel,sources});
      draft.pageId=result.page.page_id;draft.revisionId=result.page.revision_id;
      if(result.sourceWarnings?.length)toast('Черновик сохранён, но часть источников не привязалась. Проверь список URL.');
    }else{
      result=await cloud().wikiApi({action:'save',pageId:draft.pageId,title:draft.title,summary:draft.summary,content:draft.content,changeSummary:draft.changeSummary,aiAssisted:draft.aiAssisted,aiModel:draft.aiModel,sources});
      draft.revisionId=result.revision.id;
      if(result.sourceWarnings?.length)toast('Редакция сохранена, но часть источников не привязалась. Проверь список URL.');
    }
    toast('Черновик сохранён.');return true;
  }catch(e){toast(e.message);return false;}
}
async function submitDraft(){
  syncDraft();
  const wordCount=(draft.content.match(/[\p{L}\p{N}]+/gu)||[]).length;
  const headings=(draft.content.match(/^#{1,3}\s+.+$/gm)||[]).length;
  const sources=parseWikiSourceLines(draft.sources);
  const checks=[['Краткое описание',draft.summary.trim().length>=30],['Объём текста (не менее 120 слов)',wordCount>=120],['Структура (не менее двух заголовков)',headings>=2],['Источники (желательно два и более)',sources.length>=2]];
  const failed=checks.filter(([,ok])=>!ok).map(([label])=>label);
  if(failed.length&&!confirm('Перед отправкой стоит проверить:\n• '+failed.join('\n• ')+'\n\nОтправить материал на редакционную проверку всё равно?'))return;
  if(!await saveDraft())return;
  try{await cloud().wikiApi({action:'submit',revisionId:draft.revisionId});toast('Материал отправлен на проверку.');resetCaptcha();await loadHome();}
  catch(e){toast(e.message);}
}
async function compressWikiImage(file){
  if(!file||!String(file.type||'').startsWith('image/'))throw new Error('Выбери файл изображения.');
  if(file.size>20*1024*1024)throw new Error('Исходное изображение больше 20 MB.');
  if(typeof createImageBitmap!=='function')throw new Error('Этот браузер не поддерживает обработку изображений.');
  const bitmap=await createImageBitmap(file);
  try{
    const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d',{alpha:false});
    if(!context)throw new Error('Не удалось подготовить изображение.');
    context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    let output=canvas.toDataURL('image/jpeg',0.82);
    if(output.length>5200000)output=canvas.toDataURL('image/jpeg',0.68);
    if(output.length>5200000)throw new Error('Изображение слишком большое даже после сжатия.');
    return output;
  }finally{bitmap.close?.();}
}
async function generateWikiImage(){
  syncDraft();
  if(!signedIn()){toast('Для сохранения иллюстрации войди в аккаунт Академии.');return;}
  if(quota?.imageGenerationReady!==true){toast('NVIDIA API сейчас не подключён к Wiki.');return;}
  const prompt=String(draft.imagePrompt||'').trim();
  if(prompt.length<4){toast('Опиши, какую иллюстрацию создать.');return;}
  const button=document.querySelector('[data-wiki-action="generate-image"]');
  if(button){button.disabled=true;button.textContent='Создаём иллюстрацию…';}
  busy=true;
  const id=crypto.randomUUID();
  try{
    const result=await cloud().wikiAiGenerateImage({prompt,requestId:id,idempotencyKey:id});
    if(!result?.url)throw new Error('Сервер не вернул ссылку на изображение.');
    draft.generatedImage=result;
    const panel=document.querySelector('.wiki-ai-panel');
    const old=document.querySelector('.wiki-generated-image');if(old)old.remove();
    if(panel)panel.insertAdjacentHTML('beforeend','<section class="wiki-generated-image"><img src="'+esc(result.url)+'" alt="Сгенерированная иллюстрация"><div><b>Иллюстрация готова</b><small>Сохранена в Wiki Media · '+esc(result.seed??'')+'</small><button class="wiki-button primary" data-wiki-action="insert-generated-image">Вставить в статью</button></div></section>');
    toast('Иллюстрация создана и сохранена в Wiki Media.');
    await cloud().wikiAiStatus().then(v=>{quota=v;refreshQuota();}).catch(()=>{});
  }catch(error){toast(error.message||'Не удалось создать иллюстрацию.');}
  finally{
    busy=false;
    const b=document.querySelector('[data-wiki-action="generate-image"]');
    if(b){b.disabled=quota?.imageGenerationReady!==true;b.textContent='✦ Создать иллюстрацию';}
  }
}
function insertGeneratedImage(){
  if(!draft?.generatedImage?.url)return;
  syncDraft();
  const field=$('wiki-content');if(!field)return;
  const start=field.selectionStart||field.value.length,end=field.selectionEnd||start;
  const alt=String(draft.title||'Иллюстрация').replace(/[\[\]\r\n]/g,' ').trim();
  const markdownImage='!['+alt+']('+draft.generatedImage.url+')';
  const prefix=start>0&&field.value[start-1]!=='\n'?'\n\n':'';
  const suffix=end<field.value.length&&field.value[end]!=='\n'?'\n\n':'\n';
  draft.content=field.value.slice(0,start)+prefix+markdownImage+suffix+field.value.slice(end);
  field.value=draft.content;field.focus();
  const position=start+prefix.length+markdownImage.length+suffix.length;
  field.setSelectionRange(position,position);
  toast('Иллюстрация добавлена в текст. Сохрани черновик отдельно.');
}
async function generate(){
  syncDraft();
  const selectedTier=quota?.tiers?.find((x)=>x.tier===draft.tier);
  if(!selectedTier?.providerReady){toast('Slovo AI ещё не подключён к production-провайдеру. Черновики можно создавать и редактировать без AI.');return;}
  if(draft.task==='agent'&&!draft.content.trim()){toast('Сначала создай или открой статью с содержанием. Инструментальный режим редактирует уже существующий текст.');return;}
  const text=$('wiki-content');const start=text?.selectionStart||0,end=text?.selectionEnd||0;
  const selection=draft.task==='agent'?'':end>start?draft.content.slice(start,end):'';
  let token='';
  if(!signedIn()){token=window.turnstile&&captchaId!==null?window.turnstile.getResponse(captchaId)||'':'';if(!token){toast('Пройди проверку гостевого доступа.');return;}}
  const id=crypto.randomUUID(),tier=draft.tier,task=draft.task||'compose';
  const category=categories.find((c)=>c.id===draft.categoryId)?.title||'';
  const base={title:draft.title,summary:draft.summary,content:draft.content,sources:draft.sources,changeSummary:draft.changeSummary};
  const payload=buildWikiAiPayload({tier,task,title:draft.title,summary:draft.summary,content:draft.content,sources:draft.sources,selection,instruction:draft.instruction,category,image:draft.imageDataUrl,requestId:id,idempotencyKey:id,turnstileToken:token});
  busy=true;const button=document.querySelector('[data-wiki-action="generate"]');if(button){button.disabled=true;button.textContent=task==='agent'?'Slovo изучает и редактирует…':'Slovo работает…';}
  try{
    const result=await cloud().wikiAiGenerate(payload);
    draft.aiAssisted=true;draft.aiModel=result.model||WIKI_AI_MODES[tier].model;
    if(task==='agent'&&result.agent===true&&result.document){
      draft.proposal=result;draft.proposalBase=base;draft.result='';
      $('wiki-ai-preview')?.remove();
      const old=$('wiki-agent-preview');if(old)old.remove();
      const root=$('wiki-agent-preview-root');
      if(root)root.innerHTML=renderAgentProposal();
      const changed=Array.isArray(result.operations)?result.operations.length:0;
      const refs=Number(result.referenceCount)||0;
      toast(changed?'Подготовлено '+changed+' содержательных изменений. Проверь полный diff ниже.':'AI не подготовил реальных изменений. Статья осталась без изменений.');
      if(root)root.scrollIntoView({behavior:'smooth',block:'start'});
    }else{
      draft.result=result.text||'';
      const preview=$('wiki-ai-preview');if(preview){preview.hidden=false;preview.querySelector('.wiki-preview-text').innerHTML=markdown(draft.result);}
      toast('Предложение подготовлено. Проверь его перед вставкой.');
    }
    await cloud().wikiAiStatus().then((v)=>{quota=v;refreshQuota();}).catch(()=>{});
    resetCaptcha();
  }catch(e){toast(e.message||'Не удалось выполнить AI-запрос.');resetCaptcha();}
  finally{busy=false;const b=document.querySelector('[data-wiki-action="generate"]');if(b){b.disabled=false;b.textContent='✦ Выполнить задачу';}}
}
function renderAgentProposal(){
  const proposal=draft?.proposal;if(!proposal)return '';
  const operations=Array.isArray(proposal.operations)?proposal.operations:[];
  const notes=Array.isArray(proposal.reviewNotes)?proposal.reviewNotes:[];
  const stats=proposal.stats||{};
  const refs=Number(proposal.referenceCount)||0;
  const rows=operations.map((op,i)=>{
    const before=String(op.before??'—'),after=String(op.after??'—');
    const changed=op.changed===true&&before!==after;
    return '<article class="wiki-agent-operation-v49 '+(changed?'is-changed':'')+'"><div class="wiki-agent-op-head"><div><span class="wiki-agent-op-index">'+String(i+1).padStart(2,'0')+'</span><b>'+esc(op.target||op.tool||('Операция '+(i+1)))+'</b></div><span>'+esc(op.tool||'правка')+'</span></div><p>'+esc(op.reason||'Содержательное изменение')+'</p>'+
      '<div class="wiki-agent-diff wiki-agent-diff-v49"><div><small>БЫЛО</small><pre>'+esc(before)+'</pre></div><div><small>СТАЛО</small><pre>'+esc(after)+'</pre></div></div>'+
      (changed?'<div class="wiki-agent-change-meta"><span>Изменение подготовлено</span><span>'+before.length.toLocaleString('ru-RU')+' → '+after.length.toLocaleString('ru-RU')+' знаков</span></div>':'<div class="wiki-agent-no-change">Нет подтверждённого изменения</div>')+'</article>';
  }).join('');
  const usable=operations.filter((x)=>x.changed===true&&String(x.before??'')!==String(x.after??'')).length;
  return '<section id="wiki-agent-preview" class="wiki-agent-preview wiki-agent-preview-v49"><div class="wiki-agent-preview-head"><div><div class="wiki-eyebrow">РЕЗУЛЬТАТ РЕДАКТУРЫ</div><b>Изменения Slovo AI</b><span>'+usable+' реальных изменений · '+(stats.toolCalls||0)+' вызовов инструментов · не сохранено</span></div><span class="wiki-agent-status">'+esc(proposal.tier||draft.tier||'Ultra')+'</span></div>'+
    '<p class="wiki-agent-summary">'+esc(proposal.summary||'Изменения подготовлены.')+'</p>'+
    '<div class="wiki-agent-metrics"><span><b>'+usable+'</b><small>изменений</small></span><span><b>'+refs+'</b><small>эталонных статей</small></span><span><b>'+esc(proposal.model||'Nemotron')+'</b><small>модель</small></span></div>'+
    (rows?'<div class="wiki-agent-operation-list wiki-agent-operation-list-v49">'+rows+'</div>':'<div class="wiki-agent-empty"><b>Реальных правок нет</b><p>Модель не изменила текст статьи. Никаких изменений не будет применено или сохранено. Уточни задачу или проверь замечания.</p></div>')+
    (notes.length?'<div class="wiki-agent-notes"><b>Нужно проверить</b><ul>'+notes.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':'')+
    '<div class="wiki-agent-actions wiki-agent-actions-v49"><button class="wiki-button primary" data-wiki-action="apply-agent" '+(usable?'':'disabled')+'>Применить '+usable+' изменений к редактору</button><button class="wiki-button" data-wiki-action="discard-agent">Отменить</button></div>'+
    '<small class="wiki-agent-footnote">Применение обновит поля формы, но не сохранит статью. Для сохранения нажми «Сохранить черновик» отдельно. Никакие правки не публикуются автоматически.</small></section>';
}
function applyAgentProposal(){
  syncDraft();
  const proposal=draft?.proposal,base=draft?.proposalBase;if(!proposal?.document||!base)return;
  const current={title:draft.title,summary:draft.summary,content:draft.content,sources:draft.sources,changeSummary:draft.changeSummary};
  if(current.title!==base.title||current.summary!==base.summary||current.content!==base.content||current.sources!==base.sources||current.changeSummary!==base.changeSummary){
    toast('Статья изменилась после запуска AI. Чтобы не затереть твою правку, запусти инструментальный режим ещё раз.');return;
  }
  const doc=proposal.document;
  draft.title=String(doc.title??draft.title);draft.summary=String(doc.summary??draft.summary);
  draft.content=String(doc.content??draft.content);
  draft.sources=Array.isArray(doc.sources)?doc.sources.join('\n'):String(doc.sources??draft.sources);
  draft.changeSummary=String(proposal.changeSummary||'Инструментальная редактура Slovo AI');
  draft.aiAssisted=true;draft.aiModel=proposal.model||draft.aiModel;
  $('wiki-title').value=draft.title;$('wiki-summary').value=draft.summary;
  $('wiki-content').value=draft.content;$('wiki-sources').value=draft.sources;
  $('wiki-change').value=draft.changeSummary;
  draft.proposal=null;draft.proposalBase=null;
  $('wiki-agent-preview-root').innerHTML='';
  draft.editorMode='source';
  renderEditor();
  toast('Содержательные изменения применены к форме. Теперь отдельно сохрани черновик.');
}
function discardAgentProposal(){
  if(!draft)return;draft.proposal=null;draft.proposalBase=null;
  $('wiki-agent-preview-root').innerHTML='';toast('Предложенные изменения отменены.');
}
function applySuggestion(replace){
  if(!draft?.result)return;const field=$('wiki-content');if(!field)return;
  const start=field.selectionStart||0,end=field.selectionEnd||0;
  if(replace&&end>start)draft.content=draft.content.slice(0,start)+draft.result+draft.content.slice(end);
  else draft.content=draft.content.trim()?draft.content.trimEnd()+'\n\n'+draft.result:draft.result;
  field.value=draft.content;field.focus();const pos=replace&&end>start?start+draft.result.length:draft.content.length;
  field.setSelectionRange(pos,pos);draft.result='';$('wiki-ai-preview').hidden=true;toast('Предложение вставлено. Сохрани черновик отдельно.');
}

async function showHistory(pageId){
  activate();$('page').innerHTML='<div class="wiki-loading"><span class="wiki-spinner"></span><p>Загружаем историю версий…</p></div>';
  try{
    const result=await cloud().wikiApi({action:'history',pageId});
    const rows=result.revisions||[];
    $('page').innerHTML='<div class="wiki-shell"><button class="wiki-back" data-wiki-action="open" data-slug="'+esc(result.page.slug)+'">← К статье</button><div class="wiki-eyebrow">VERSION HISTORY</div><h1>История редакций</h1><p class="wiki-lead">Каждое одобренное изменение сохраняется как отдельная версия. Восстановление создаёт новую редакцию, не удаляя историю.</p>'+
      (rows.length?'<div class="wiki-history-list">'+rows.map((r)=>'<section class="wiki-history-card"><div class="wiki-history-top"><b>Редакция №'+esc(r.revision_no)+' · '+esc(r.title)+'</b><span>'+esc(statusName(r.status))+'</span></div><p>'+esc(r.change_summary||'Без комментария')+'</p><small>'+esc(new Date(r.created_at).toLocaleString('ru-RU'))+(r.ai_assisted?' · AI-assisted':'')+'</small>'+(result.canRestore&&r.status==='approved'&&String(r.id)!==String(result.page.current_revision_id)?'<button class="wiki-button" data-wiki-action="restore" data-page-id="'+esc(pageId)+'" data-revision-id="'+esc(r.id)+'">Восстановить эту версию</button>':'')+'</section>').join('')+'</div>':'<div class="wiki-empty-inline">История пока пуста.</div>')+'</div>';
  }catch(e){$('page').innerHTML='<section class="wiki-empty"><h2>Не удалось открыть историю</h2><p>'+esc(e.message)+'</p></section>';}
}

async function showMine(){
  activate();if(!signedIn()){$('page').innerHTML='<section class="wiki-empty"><h2>Мои материалы</h2><p>Войди в аккаунт, чтобы сохранять и продолжать работу над статьями.</p><button class="wiki-button primary" data-wiki-action="account">Открыть аккаунт</button></section>';return;}
  $('page').innerHTML='<div class="wiki-loading"><span class="wiki-spinner"></span><p>Загружаем твои материалы…</p></div>';
  try{const r=await cloud().wikiApi({action:'mine'});const items=r.pages||[];
    $('page').innerHTML='<div class="wiki-shell"><button class="wiki-back" data-wiki-action="home">← Slovo Wiki</button><div class="wiki-section-heading"><div><div class="wiki-eyebrow">AUTHOR DESK</div><h1>Мои материалы</h1></div><button class="wiki-button primary" data-wiki-action="new">＋ Новая статья</button></div>'+
    (items.length?'<div class="wiki-my-list">'+items.map((x)=>'<div class="wiki-my-card"><div><b>'+esc(x.revision?.title||x.page.title)+'</b><small>'+esc(statusName(x.revision?.status||x.page.status))+'</small></div><button class="wiki-button" data-wiki-action="edit" data-page-id="'+esc(x.page.id)+'">Открыть</button></div>').join('')+'</div>':'<div class="wiki-empty-inline">Сохранённых материалов пока нет.</div>')+'</div>';
  }catch(e){$('page').innerHTML='<section class="wiki-empty"><h2>Ошибка</h2><p>'+esc(e.message)+'</p></section>';}
}

async function showResearcher(){
  activate();
  $('page').innerHTML='<div class="wiki-loading"><span class="wiki-spinner"></span><p>Загружаем исследовательские задания…</p></div>';
  try{
    const result=await cloud().wikiResearch({action:'list'});
    const jobs=Array.isArray(result.jobs)?result.jobs:[];
    const categoryOptions=categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join('');
    const statusLabels={queued:'В очереди',researching:'Сбор источников',drafted:'Черновик готов',needs_review:'Требует проверки',failed:'Ошибка',cancelled:'Отменено'};
    const jobCards=jobs.length?jobs.map(job=>{
      const sources=Array.isArray(job.source_manifest)?job.source_manifest:[];
      const draft=job.draft;
      return '<article class="wiki-research-job">'+
        '<div class="wiki-research-job-head"><span class="wiki-research-status">'+esc(statusLabels[job.status]||job.status)+'</span><span class="wiki-research-job-date">'+esc(new Date(job.created_at).toLocaleString('ru-RU'))+'</span></div>'+
        '<h3>'+esc(job.topic)+'</h3>'+
        (job.result_summary?'<p>'+esc(job.result_summary)+'</p>':'')+
        '<div class="wiki-research-job-meta"><span>'+sources.length+' источников</span><span>'+esc(job.preferred_tier||'pro')+'</span></div>'+
        (sources.length?'<ul class="wiki-research-sources">'+sources.map(x=>'<li><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.title||x.url)+'</a><small>'+esc(x.domain||'')+' · '+esc(x.license||'лицензия не установлена')+'</small></li>').join('')+'</ul>':'')+
        (draft?.slug?'<button class="wiki-button" data-wiki-action="open" data-slug="'+esc(draft.slug)+'">Открыть черновик исследования</button>':'')+
        (job.error_code?'<small class="wiki-research-error">'+esc(job.error_code)+'</small>':'')+
      '</article>';
    }).join(''):'<div class="wiki-empty-inline"><b>Исследований пока нет</b><small>Укажи тему — Researcher соберёт открытые источники и создаст приватный черновик.</small></div>';
    let html='<div class="wiki-shell wiki-researcher-shell">'+
      '<button class="wiki-back" data-wiki-action="home">← Slovo Wiki</button>'+
      '<div class="wiki-eyebrow">SOURCE COLLECTION · ADMIN ONLY</div>'+
      '<h1>Slovo Researcher</h1>'+
      '<p class="wiki-lead">Сборщик источников для подготовки энциклопедических материалов. Он не пишет факты от себя, не публикует статьи и не запускает платную AI-генерацию.</p>'+
      '<section class="wiki-research-form">'+
        '<label>Тема исследования<input id="wiki-research-topic" maxlength="500" placeholder="Например: система падежей в межславянском языке"></label>'+
        '<label>Что именно выяснить<textarea id="wiki-research-instructions" rows="4" maxlength="4000" placeholder="Укажи вопросы, термины, временные рамки и спорные моменты, которые нужно сравнить."></textarea></label>'+
        '<label>Ссылки на источники (необязательно, по одной на строку)<textarea id="wiki-research-urls" rows="4" placeholder="https://en.wikipedia.org/wiki/...&#10;https://interslavic-dictionary.com/..."></textarea></label>'+
        '<label>Категория Wiki<select id="wiki-research-category"><option value="">Без категории</option>'+categoryOptions+'</select></label>'+
        '<div class="wiki-research-allowlist"><b>Автоматический поиск и загрузка разрешены только на:</b><span>Wikipedia · Wikidata · Wiktionary · Interslavic Dictionary · steen.free.fr</span><small>Только HTTPS. Максимум 8 источников, до 1 МБ на источник. Другие домены блокируются.</small></div>'+
        '<button class="wiki-button primary" data-wiki-action="research-run">Собрать источники и создать черновик</button>'+
        '<p id="wiki-research-status" class="wiki-research-status-note" aria-live="polite">Результат будет создан как приватный Wiki-черновик. Каждый источник останется связан с редакцией и потребует проверки лицензии и достоверности.</p>'+
      '</section>'+
      '<div class="wiki-section-heading"><div><div class="wiki-eyebrow">RESEARCH LOG</div><h2>Последние задания</h2></div><button class="wiki-button" data-wiki-action="research">Обновить</button></div>'+
      '<div class="wiki-research-jobs">'+jobCards+'</div>'+
    '</div>';
    $('page').innerHTML=html;
  }catch(e){
    $('page').innerHTML='<section class="wiki-empty"><h2>Исследователь недоступен</h2><p>'+esc(e.message)+'</p><button class="wiki-button" data-wiki-action="home">← Slovo Wiki</button></section>';
  }
}

const ROLE_LABELS={guest:'Гость',student:'Ученик',contributor:'Проверенный участник',admin:'Администратор'};
const TIER_LABELS={flash:'V1.5 Flash',pro:'V1.5 Pro',ultra:'V1 Ultra'};
async function showAiSettings(){
  activate();$('page').innerHTML='<div class="wiki-loading"><span class="wiki-spinner"></span><p>Загружаем настройки Slovo AI…</p></div>';
  try{
    const data=await cloud().wikiApi({action:'admin-ai-settings'});
    const limits=data.limits||[],prompts=data.prompts||[],usage=data.usage||[];
    let html='<div class="wiki-shell"><button class="wiki-back" data-wiki-action="home">← Slovo Wiki</button><div class="wiki-eyebrow">ADMINISTRATION</div><h1>Настройки Slovo Wiki AI</h1><p class="wiki-lead">Счётчики Wiki AI независимы от учебного наставника. Для администратора дневные и месячные квоты отключены: запросы не ограничиваются счётчиком Академии. На один ответ действует максимальный размер, разрешённый выбранной моделью NVIDIA.</p><h2 class="wiki-admin-heading">Квоты по ролям и моделям</h2><div class="wiki-limit-grid">';
    html+=limits.map((x)=>{
      const key=x.role+'-'+x.tier;
      const modelCap=x.tier==='pro'?131072:32768;
      const requestFields=x.role==='admin'
        ? '<div class="wiki-admin-unlimited">Количество запросов: <b>не ограничено</b></div><input type="hidden" id="lim-day-'+esc(x.role)+'-'+esc(x.tier)+'" value="'+esc(x.daily_limit)+'"><input type="hidden" id="lim-month-'+esc(x.role)+'-'+esc(x.tier)+'" value="'+esc(x.monthly_limit)+'">'
        : '<label>В день<input type="number" min="0" max="10000" id="lim-day-'+esc(x.role)+'-'+esc(x.tier)+'" value="'+esc(x.daily_limit)+'"></label><label>В месяц<input type="number" min="0" max="100000" id="lim-month-'+esc(x.role)+'-'+esc(x.tier)+'" value="'+esc(x.monthly_limit)+'"></label>';
      const enabledField=x.role==='admin'
        ? '<label class="wiki-limit-enabled"><input type="checkbox" id="lim-enabled-'+esc(x.role)+'-'+esc(x.tier)+'" checked disabled> Всегда активно для администратора</label>'
        : '<label class="wiki-limit-enabled"><input type="checkbox" id="lim-enabled-'+esc(x.role)+'-'+esc(x.tier)+'" '+(x.enabled?'checked':'')+'> Режим активен</label>';
      return '<section class="wiki-limit-card"><div class="wiki-limit-title"><b>'+esc(ROLE_LABELS[x.role]||x.role)+'</b><span>'+esc(TIER_LABELS[x.tier]||x.tier)+'</span></div>'+
        requestFields+
        '<label>Вход (символов)<input type="number" min="500" max="50000" id="lim-input-'+esc(x.role)+'-'+esc(x.tier)+'" value="'+esc(x.max_input_chars)+'"></label>'+
        '<label>Ответ (токенов; максимум модели '+modelCap.toLocaleString('ru-RU')+')<input type="number" min="100" max="'+modelCap+'" id="lim-output-'+esc(x.role)+'-'+esc(x.tier)+'" value="'+esc(x.max_output_tokens)+'"></label>'+
        enabledField+
        '<button class="wiki-button primary" data-wiki-action="save-limit" data-role="'+esc(x.role)+'" data-tier="'+esc(x.tier)+'">Сохранить</button></section>';
    }).join('');
    html+='</div><h2 class="wiki-admin-heading">Системные промпты моделей</h2><div class="wiki-prompt-grid">';
    html+=prompts.map((x)=>'<section class="wiki-prompt-card"><div class="wiki-limit-title"><b>'+esc(TIER_LABELS[x.tier]||x.tier)+'</b><span>Версия '+esc(x.prompt_version)+'</span></div><textarea id="prompt-'+esc(x.tier)+'" rows="9">'+esc(x.system_prompt)+'</textarea><label class="wiki-limit-enabled"><input type="checkbox" id="prompt-enabled-'+esc(x.tier)+'" '+(x.enabled?'checked':'')+'> Промпт активен</label><button class="wiki-button primary" data-wiki-action="save-prompt" data-tier="'+esc(x.tier)+'">Сохранить промпт</button></section>').join('');
    html+='</div><h2 class="wiki-admin-heading">Индивидуальное исключение</h2><section class="wiki-override-card"><p>Укажи UUID пользователя, выбери модель и назначь отдельные дневной и месячный лимиты.</p><div class="wiki-override-fields"><input id="override-user" placeholder="UUID аккаунта"><select id="override-tier"><option value="flash">Flash</option><option value="pro">Pro</option><option value="ultra">Ultra</option></select><input id="override-day" type="number" min="0" max="10000" placeholder="В день"><input id="override-month" type="number" min="0" max="100000" placeholder="В месяц"></div><button class="wiki-button" data-wiki-action="save-override">Сохранить исключение</button></section>';
    html+='<h2 class="wiki-admin-heading">Последние AI-операции</h2><div class="wiki-usage-list">'+(usage.length?usage.map((x)=>'<div><b>'+esc(x.tier.toUpperCase())+'</b><span>'+esc(x.status)+'</span><span>'+esc(x.model||'—')+'</span><small>'+esc(new Date(x.created_at).toLocaleString('ru-RU'))+'</small></div>').join(''):'<p>Операций пока нет.</p>')+'</div></div>';
    $('page').innerHTML=html;
  }catch(e){$('page').innerHTML='<section class="wiki-empty"><h2>Нет доступа</h2><p>'+esc(e.message)+'</p></section>';}
}

async function showQueue(){
  activate();$('page').innerHTML='<div class="wiki-loading"><span class="wiki-spinner"></span><p>Загружаем очередь проверки…</p></div>';
  try{const r=await cloud().wikiApi({action:'review-queue'});const items=r.queue||[];
    $('page').innerHTML='<div class="wiki-shell"><button class="wiki-back" data-wiki-action="home">← Slovo Wiki</button><div class="wiki-eyebrow">MODERATION DESK</div><h1>Очередь проверки</h1><p class="wiki-lead">Проверь содержание, источники и язык. AI-материалы проходят ту же проверку, что и пользовательские.</p>'+
    (items.length?items.map((x)=>'<section class="wiki-review-card"><div class="wiki-card-meta">Редакция '+esc(x.revision_no)+' · '+esc(new Date(x.created_at).toLocaleString('ru-RU'))+(x.ai_assisted?' · AI':'')+'</div><h2>'+esc(x.title)+'</h2><p>'+esc(x.summary||'')+'</p><div class="wiki-review-preview">'+markdown(x.content.slice(0,3500))+'</div><label class="wiki-field"><span>Комментарий проверяющего</span><input id="wiki-review-note-'+esc(x.id)+'" placeholder="Что нужно исправить или подтвердить"></label><div class="wiki-review-actions"><button class="wiki-button primary" data-wiki-action="review" data-id="'+esc(x.id)+'" data-decision="approve">Одобрить и опубликовать</button><button class="wiki-button" data-wiki-action="review" data-id="'+esc(x.id)+'" data-decision="return">Вернуть автору</button><button class="wiki-button danger" data-wiki-action="review" data-id="'+esc(x.id)+'" data-decision="reject">Отклонить</button></div></section>').join(''):'<div class="wiki-empty-inline">Очередь пуста.</div>')+'</div>';
  }catch(e){$('page').innerHTML='<section class="wiki-empty"><h2>Нет доступа</h2><p>'+esc(e.message)+'</p></section>';}
}
async function onClick(event){
  const nav=event.target.closest('[data-view="wiki"]');
  if(nav){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();await loadHome();return;}
  const tier=event.target.closest('[data-wiki-tier]');
  if(tier&&draft){
    const requested=tier.dataset.wikiTier;
    if(requested==='ultra'&&quota?.ultraAllowed!==true){toast('Для Ultra требуется индивидуальное разрешение аккаунта.');return;}
    if(draft.imageDataUrl&&requested!=='pro'){toast('Для анализа изображения требуется Nemotron Pro-VL.');return;}
    if(draft.task==='agent'&&requested==='flash'){toast('Инструментальная редактура работает на Pro или Ultra.');return;}
    draft.tier=requested;renderEditor();return;
  }
  const categoryNode=event.target.closest('[data-wiki-category]');
  if(categoryNode){const select=$('wiki-category-filter');if(select)select.value=categoryNode.dataset.wikiCategory;await search($('wiki-search')?.value||'',categoryNode.dataset.wikiCategory);return;}
  const node=event.target.closest('[data-wiki-action]');
  if(!node||!$('page')?.contains(node))return;
  const action=node.dataset.wikiAction;
  if(action==='refresh-ai-status')return loadWikiAiStatus();
  if(action==='home'||action==='reload')return loadHome();
  if(action==='new')return openEditor('');
  if(action==='mine')return showMine();
  if(action==='history')return showHistory(node.dataset.pageId);
  if(action==='queue')return showQueue();
  if(action==='ai-settings')return showAiSettings();
  if(action==='research')return showResearcher();
  if(action==='research-run'){
    const topic=$('wiki-research-topic')?.value?.trim()||'';
    const instructions=$('wiki-research-instructions')?.value||'';
    const urls=($('wiki-research-urls')?.value||'').split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean).slice(0,8);
    const categoryId=$('wiki-research-category')?.value||null;
    const status=$('wiki-research-status');
    if(topic.length<3){toast('Укажи тему исследования.');return;}
    node.disabled=true;node.textContent='Собираем источники…';
    if(status)status.textContent='Идёт сбор источников. Это может занять до двух минут; платная генерация текста не запускается.';
    try{
      const result=await cloud().wikiResearch({action:'run',topic,instructions,urls,categoryId});
      toast('Создан приватный черновик. Источников: '+String(result.sourceCount||0)+'.');
      await showResearcher();
    }catch(e){
      if(status)status.textContent='Исследование не завершено: '+String(e.message||e);
      toast(e.message);
      node.disabled=false;node.textContent='Собрать источники и создать черновик';
    }
    return;
  }
  if(action==='open')return openArticle(node.dataset.slug);
  if(action==='edit')return openEditor(node.dataset.pageId);
  if(action==='account'){document.querySelector('[data-view="account"]')?.click();return;}
  if(action==='save'){await saveDraft();return;}
  if(action==='submit')return submitDraft();
  if(action==='generate')return generate();
  if(action==='generate-image')return generateWikiImage();
  if(action==='insert-generated-image')return insertGeneratedImage();
  if(action==='insert')return applySuggestion(false);
  if(action==='replace')return applySuggestion(true);
  if(action==='apply-agent')return applyAgentProposal();
  if(action==='discard-agent')return discardAgentProposal();
  if(action==='editor-mode'){syncDraft();draft.editorMode=node.dataset.mode==='preview'?'preview':'source';renderEditor();return;}
  if(action==='format'){formatWikiContent(node.dataset.format||'');return;}
  if(action==='remove-image'){if(draft){draft.imageDataUrl='';draft.imageName='';renderEditor();}return;}
  if(action==='ultra'&&draft){if(draft.imageDataUrl){toast('Для анализа изображения используется Pro.');return;}if(quota?.ultraAllowed!==true){toast('Ultra не разрешён этому аккаунту.');return;}draft.tier=draft.tier==='ultra'?'pro':'ultra';renderEditor();return;}
  if(action==='restore'){
    const pageId=node.dataset.pageId,revisionId=node.dataset.revisionId;
    if(!confirm('Создать новую опубликованную редакцию на основе этой версии?'))return;
    try{await cloud().wikiApi({action:'restore',pageId,revisionId});toast('Версия восстановлена новой редакцией.');await showHistory(pageId);}
    catch(e){toast(e.message);}
    return;
  }
  if(action==='save-limit'){
    const role=node.dataset.role,tier=node.dataset.tier,key=role+'-'+tier;
    try{await cloud().wikiApi({action:'admin-ai-limit',role,tier,dailyLimit:Number($('lim-day-'+key).value),monthlyLimit:Number($('lim-month-'+key).value),maxInputChars:Number($('lim-input-'+key).value),maxOutputTokens:Number($('lim-output-'+key).value),enabled:$('lim-enabled-'+key).checked});toast('Лимит сохранён.');await showAiSettings();}
    catch(e){toast(e.message);}return;
  }
  if(action==='save-prompt'){
    const tier=node.dataset.tier;
    try{await cloud().wikiApi({action:'admin-ai-prompt',tier,systemPrompt:$('prompt-'+tier).value,enabled:$('prompt-enabled-'+tier).checked});toast('Промпт сохранён.');await showAiSettings();}
    catch(e){toast(e.message);}return;
  }
  if(action==='save-override'){
    try{await cloud().wikiApi({action:'admin-ai-override',userId:$('override-user').value,tier:$('override-tier').value,dailyLimit:Number($('override-day').value),monthlyLimit:Number($('override-month').value),enabled:true});toast('Индивидуальный лимит сохранён.');await showAiSettings();}
    catch(e){toast(e.message);}return;
  }
  if(action==='review'){
    const id=node.dataset.id,decision=node.dataset.decision,note=$('wiki-review-note-'+id)?.value||'';
    try{await cloud().wikiApi({action:'review',revisionId:id,decision,note});toast('Решение сохранено.');await showQueue();}
    catch(e){toast(e.message);}
  }
}
document.addEventListener('click',onClick,true);
document.addEventListener('input',(event)=>{
  if(event.target.id==='wiki-search'){clearTimeout(searchDelay);searchDelay=setTimeout(()=>search(event.target.value,$('wiki-category-filter')?.value||''),250);}
  if(draft&&['wiki-title','wiki-summary','wiki-content','wiki-sources','wiki-change','wiki-ai-instruction','wiki-ai-image-prompt'].includes(event.target.id)){
    const value=(id)=>$(id)?.value;
    draft.title=value('wiki-title')??draft.title;draft.summary=value('wiki-summary')||'';draft.content=value('wiki-content')??draft.content;
    draft.sources=value('wiki-sources')??draft.sources;draft.changeSummary=value('wiki-change')||'';draft.instruction=value('wiki-ai-instruction')||'';draft.imagePrompt=value('wiki-ai-image-prompt')||'';
    if(event.target.id==='wiki-content')refreshContentStats();
    if(event.target.id==='wiki-content'&&draft.editorMode==='preview'){$('wiki-content-preview').innerHTML=markdown(draft.content);}
  }
});
document.addEventListener('change',async(event)=>{
  if(event.target.id==='wiki-category-filter')void search($('wiki-search')?.value||'',event.target.value);
  if(draft&&event.target.id==='wiki-cat')draft.categoryId=event.target.value;
  if(draft&&event.target.id==='wiki-ai-task'){
    syncDraft();draft.task=event.target.value;
    if(draft.task==='agent'&&draft.tier==='flash'){draft.tier=quota?.ultraAllowed?'ultra':'pro';renderEditor();toast('Инструментальный редактор использует Pro или Ultra.');}
    else renderEditor();
  }
  if(draft&&event.target.id==='wiki-ai-image'){
    const file=event.target.files?.[0];if(!file)return;
    try{
      syncDraft();draft.imageDataUrl=await compressWikiImage(file);draft.imageName=file.name||'Изображение';
      draft.tier='pro';renderEditor();
      toast('Изображение уменьшено до 1024 px и готово к анализу.');
    }catch(error){toast(error.message||'Не удалось обработать изображение.');}
  }
});
function addNav(container,mobile){
  if(!container||container.querySelector('[data-view="wiki"]'))return;
  const button=document.createElement('button');button.type='button';button.dataset.view='wiki';
  button.innerHTML=mobile?'Wiki':'<span aria-hidden="true">✦</span> Slovo Wiki';container.append(button);
}
addNav($('sideNav'),false);addNav($('mobileNav'),true);
