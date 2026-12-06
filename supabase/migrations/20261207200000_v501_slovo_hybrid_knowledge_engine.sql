-- V5.1.0: shared Slovo Knowledge Engine with hybrid semantic/full-text retrieval.
-- Embeddings are optional: lexical search is immediately available without external inference.
alter table public.slovo_knowledge_chunks
  add column if not exists search_document tsvector
  generated always as (
    to_tsvector('simple',
      coalesce(title,'') || ' ' || coalesce(source_label,'') || ' ' ||
      coalesce(content,'') || ' ' || coalesce(metadata->>'source_attribution','')
    )
  ) stored;
create index if not exists slovo_knowledge_search_gin_idx
  on public.slovo_knowledge_chunks using gin(search_document);

create or replace function public.slovo_search_knowledge_hybrid(
  p_embedding extensions.vector(1024) default null,
  p_query text default '',
  p_domain text default 'all',
  p_limit integer default 6
)
returns table(
  source_key text, source_kind text, domain text, language text, title text,
  source_label text, source_url text, trust_status text, content text,
  similarity double precision
)
language sql stable security definer set search_path=''
as $$
  with query_terms as (
    select case when nullif(btrim(coalesce(p_query,'')),'') is null then null::tsquery
      else websearch_to_tsquery('simple',p_query) end as tsq
  ),
  eligible as (
    select k.* from public.slovo_knowledge_chunks k
    where k.trust_status in ('official','approved','reviewed')
      and (p_domain='all' or k.domain=p_domain or k.domain='general')
  ),
  semantic as (
    select k.id,(1-(k.embedding OPERATOR(extensions.<=>) p_embedding))::double precision as semantic_score
    from eligible k where p_embedding is not null and k.embedding is not null
    order by k.embedding OPERATOR(extensions.<=>) p_embedding limit 40
  ),
  lexical as (
    select k.id,row_number() over(order by ts_rank_cd(k.search_document,q.tsq) desc,k.updated_at desc)::integer as lexical_rank
    from eligible k cross join query_terms q
    where q.tsq is not null and k.search_document @@ q.tsq
    order by ts_rank_cd(k.search_document,q.tsq) desc,k.updated_at desc limit 40
  ),
  fused as (
    select coalesce(s.id,l.id) id,s.semantic_score,l.lexical_rank
    from semantic s full outer join lexical l on l.id=s.id
  )
  select k.source_key,k.source_kind,k.domain,k.language,k.title,k.source_label,k.source_url,
    k.trust_status,k.content,
    (case when f.semantic_score is not null then 0.70*f.semantic_score else 0 end
     + case when f.lexical_rank is not null then 0.30/sqrt(f.lexical_rank::double precision) else 0 end)::double precision
  from fused f join public.slovo_knowledge_chunks k on k.id=f.id
  order by 10 desc,k.updated_at desc
  limit least(greatest(coalesce(p_limit,6),1),12);
$$;
revoke all on function public.slovo_search_knowledge_hybrid(extensions.vector,text,text,integer)
  from public,anon,authenticated;
grant execute on function public.slovo_search_knowledge_hybrid(extensions.vector,text,text,integer)
  to service_role;
comment on function public.slovo_search_knowledge_hybrid(extensions.vector,text,text,integer) is
  'Hybrid semantic/full-text retrieval with NULL-embedding lexical fallback; returns trusted source content only.';

-- The existing reviewed dictionary rows are source-derived, not proof of Academy review.
-- Preserve original source attribution and explicitly mark auto-transliterated Cyrillic.
insert into public.slovo_knowledge_chunks(
  source_key,source_kind,domain,language,title,source_slug,source_label,source_url,
  license_label,trust_status,content,content_hash,metadata
)
select
  'dictionary:'||e.id::text,'dictionary_entry','interslavic','multi',
  left(e.latin||' — '||coalesce(e.russian,''),300),'reviewed-dictionary',
  'Interslavic community dictionary · official-isv.csv · Slovowiki dataset',
  coalesce(nullif(e.source_url,''),'https://interslavic-dictionary.com/'),
  'CC BY-SA 4.0','reviewed',
  left(
    '# '||coalesce(e.latin,'')||E'\n'||
    'Кириллица: '||coalesce(e.cyrillic,'')||E'\n'||
    'Значение по-русски: '||coalesce(e.russian,'')||E'\n'||
    'English gloss: '||coalesce(e.english_gloss,'')||E'\n'||
    'Часть речи: '||coalesce(e.part_of_speech,'')||E'\n'||
    'Пример: '||coalesce(nullif(e.example_isv,''),'в исходной записи отсутствует')||E'\n'||
    'Перевод примера: '||coalesce(nullif(e.example_ru,''),'в исходной записи отсутствует')||E'\n'||
    'Примечание о кириллице: '||coalesce(nullif(e.cyrillic_note,''),'отдельная проверка не указана')||E'\n'||
    'Атрибуция: '||coalesce(e.source_attribution,'Interslavic community dictionary; official-isv.csv; CC BY-SA 4.0')||E'\n'||
    'Источник: '||coalesce(e.source_url,'https://interslavic-dictionary.com/'),12000
  ),
  md5(
    '# '||coalesce(e.latin,'')||E'\n'||
    'Кириллица: '||coalesce(e.cyrillic,'')||E'\n'||
    'Значение по-русски: '||coalesce(e.russian,'')||E'\n'||
    'English gloss: '||coalesce(e.english_gloss,'')||E'\n'||
    'Часть речи: '||coalesce(e.part_of_speech,'')||E'\n'||
    'Пример: '||coalesce(nullif(e.example_isv,''),'в исходной записи отсутствует')||E'\n'||
    'Перевод примера: '||coalesce(nullif(e.example_ru,''),'в исходной записи отсутствует')||E'\n'||
    'Примечание о кириллице: '||coalesce(nullif(e.cyrillic_note,''),'отдельная проверка не указана')||E'\n'||
    'Атрибуция: '||coalesce(e.source_attribution,'Interslavic community dictionary; official-isv.csv; CC BY-SA 4.0')||E'\n'||
    'Источник: '||coalesce(e.source_url,'https://interslavic-dictionary.com/')
  ),
  jsonb_build_object(
    'dictionary_entry_id',e.id,'source_entry_id',e.source_entry_id,'frequency',e.frequency,
    'source_attribution',coalesce(e.source_attribution,''),
    'cyrillic_verified',case when coalesce(e.cyrillic_note,'') ilike '%автоматически транслитерирована%' then false else null end,
    'examples_present',nullif(e.example_isv,'') is not null and nullif(e.example_ru,'') is not null,
    'source_status',e.source_status,
    'license_provenance','official-isv.csv attribution recorded at import; CC BY-SA 4.0'
  )
from public.dictionary_entries e
where e.source_status='reviewed'
on conflict(source_key) do update set
  title=excluded.title,source_label=excluded.source_label,source_url=excluded.source_url,
  license_label=excluded.license_label,trust_status=excluded.trust_status,
  content=excluded.content,content_hash=excluded.content_hash,metadata=excluded.metadata,
  embedding=case when public.slovo_knowledge_chunks.content_hash=excluded.content_hash
    then public.slovo_knowledge_chunks.embedding else null end,
  embedding_model=case when public.slovo_knowledge_chunks.content_hash=excluded.content_hash
    then public.slovo_knowledge_chunks.embedding_model else '' end,
  updated_at=now();

-- Split published approved Wiki revisions into source-tracked chunks.
with pages as (
  select p.id,p.slug,p.title,p.summary,p.current_revision_id
  from public.wiki_pages p where p.status='published' and p.current_revision_id is not null
),
revisions as (
  select r.id,r.page_id,r.revision_no,r.title,r.summary,r.content
  from public.wiki_revisions r join pages p on p.current_revision_id=r.id
  where r.status='approved' and coalesce(r.content,'')<>''
),
chunks as (
  select p.slug,r.id as source_revision_id,r.revision_no,
    coalesce(nullif(r.title,''),p.title) title,coalesce(nullif(r.summary,''),p.summary) summary,
    gs.i,substring(coalesce(r.content,'') from (gs.i*2200+1) for 2400) body
  from pages p join revisions r on r.page_id=p.id
  cross join lateral generate_series(0,greatest(0,ceil(length(r.content)::numeric/2200)::integer-1)) gs(i)
),
payload as (
  select 'wiki:'||slug||':'||i source_key,source_revision_id,slug,title,revision_no,
    left('# '||title||E'\n\n'||coalesce(summary,'')||E'\n\n'||body,12000) content
  from chunks where nullif(btrim(body),'') is not null
)
insert into public.slovo_knowledge_chunks(
  source_key,source_kind,domain,language,title,source_slug,source_revision_id,source_label,
  source_url,license_label,trust_status,content,content_hash,metadata
)
select x.source_key,'wiki_article','interslavic','multi',left(x.title,300),x.slug,x.source_revision_id,
  'Slovo Wiki · '||x.title||' · редакция '||x.revision_no,'','Internal Academy content','approved',
  x.content,md5(x.content),jsonb_build_object('revision_no',x.revision_no,'index_source','v5_hybrid_backfill')
from payload x
on conflict(source_key) do update set
  source_revision_id=excluded.source_revision_id,source_label=excluded.source_label,
  trust_status='approved',content=excluded.content,content_hash=excluded.content_hash,
  embedding=case when public.slovo_knowledge_chunks.content_hash=excluded.content_hash
    then public.slovo_knowledge_chunks.embedding else null end,
  embedding_model=case when public.slovo_knowledge_chunks.content_hash=excluded.content_hash
    then public.slovo_knowledge_chunks.embedding_model else '' end,
  metadata=excluded.metadata,updated_at=now();

-- Only editor-approved training examples enter shared retrieval.
with desired as (
  select 'training:'||e.id::text source_key,
    case when e.prompt||' '||e.expected_answer ~* '(межслав|interslav|medžuslav|medzuslav|диакрит|падеж|склонен|спряжен|глагол)'
      then 'interslavic' else 'general' end domain,
    e.prompt,e.expected_answer,e.source_note,e.target_tier
  from public.v45_slovo_training_examples e where e.status='approved'
),
payload as (
  select source_key,domain,'## Проверенный учебный вопрос'||E'\n'||prompt||
    E'\n\n## Ответ, утверждённый редактором\n'||expected_answer||
    E'\n\n## Основание проверки\n'||source_note content,source_note,target_tier
  from desired
)
insert into public.slovo_knowledge_chunks(
  source_key,source_kind,domain,language,title,source_slug,source_label,source_url,
  license_label,trust_status,content,content_hash,metadata
)
select p.source_key,'training_example',p.domain,'ru',
  case when p.domain='interslavic' then 'Проверенный пример по межславянскому' else 'Проверенный пример общих знаний' end,
  'approved-slovo-training','Slovo Academy · проверенный обучающий пример',
  coalesce((regexp_match(p.source_note,'https?://[^[:space:];]+'))[1],''),'Academy-authored','approved',
  p.content,md5(p.domain||E'\n'||p.content),jsonb_build_object('target_tier',p.target_tier,'source_note',p.source_note)
from payload p
on conflict(source_key) do update set
  domain=excluded.domain,title=excluded.title,source_label=excluded.source_label,
  source_url=excluded.source_url,trust_status='approved',content=excluded.content,
  content_hash=excluded.content_hash,
  embedding=case when public.slovo_knowledge_chunks.content_hash=excluded.content_hash
    then public.slovo_knowledge_chunks.embedding else null end,
  embedding_model=case when public.slovo_knowledge_chunks.content_hash=excluded.content_hash
    then public.slovo_knowledge_chunks.embedding_model else '' end,
  metadata=excluded.metadata,updated_at=now();
