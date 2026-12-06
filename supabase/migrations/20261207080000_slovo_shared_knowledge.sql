-- Slovo AI shared knowledge base: multilingual semantic retrieval for V1.5 Flash/Pro and V1 Ultra.
-- Interslavic is the primary curated domain; the schema also supports general knowledge domains.
create table if not exists public.slovo_knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  source_key text not null unique check (char_length(source_key) between 4 and 500),
  source_kind text not null check (source_kind in ('wiki_article','dictionary_entry','training_example','open_reference','general_reference','lesson')),
  domain text not null check (domain in ('interslavic','comparative_linguistics','language_learning','general','science','history','technology','programming','culture','other')),
  language text not null default 'multi' check (char_length(language) between 2 and 20),
  title text not null default '' check (char_length(title) <= 300),
  source_slug text not null default '' check (char_length(source_slug) <= 180),
  source_revision_id uuid,
  source_label text not null default '' check (char_length(source_label) <= 500),
  source_url text not null default '' check (char_length(source_url) <= 2048),
  license_label text not null default 'unknown' check (char_length(license_label) <= 180),
  trust_status text not null default 'unverified' check (trust_status in ('official','approved','reviewed','draft','unverified')),
  content text not null check (char_length(content) between 1 and 12000),
  content_hash text not null check (char_length(content_hash) between 32 and 128),
  embedding extensions.vector(1024),
  embedding_model text not null default '' check (char_length(embedding_model) <= 160),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists slovo_knowledge_domain_trust_idx
  on public.slovo_knowledge_chunks(domain,trust_status);
create index if not exists slovo_knowledge_source_slug_idx
  on public.slovo_knowledge_chunks(source_kind,source_slug);
create index if not exists slovo_knowledge_embedding_hnsw_idx
  on public.slovo_knowledge_chunks using hnsw (embedding extensions.vector_cosine_ops)
  where embedding is not null;
alter table public.slovo_knowledge_chunks enable row level security;
revoke all on table public.slovo_knowledge_chunks from public,anon,authenticated;
grant select,insert,update,delete on table public.slovo_knowledge_chunks to service_role;

create or replace function public.slovo_search_knowledge(
  p_embedding extensions.vector(1024),
  p_domain text default 'all',
  p_limit integer default 6
)
returns table(
  source_key text,
  source_kind text,
  domain text,
  language text,
  title text,
  source_label text,
  source_url text,
  trust_status text,
  content text,
  similarity double precision
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    k.source_key,k.source_kind,k.domain,k.language,k.title,k.source_label,k.source_url,
    k.trust_status,k.content,
    (1-(k.embedding OPERATOR(extensions.<=>) p_embedding))::double precision as similarity
  from public.slovo_knowledge_chunks k
  where k.embedding is not null
    and k.trust_status in ('official','approved','reviewed')
    and (p_domain='all' or k.domain=p_domain or k.domain='general')
  order by k.embedding OPERATOR(extensions.<=>) p_embedding
  limit least(greatest(coalesce(p_limit,6),1),12);
$$;
revoke all on function public.slovo_search_knowledge(extensions.vector,text,integer) from public,anon,authenticated;
grant execute on function public.slovo_search_knowledge(extensions.vector,text,integer) to service_role;
comment on table public.slovo_knowledge_chunks is
  'Shared, source-tracked semantic knowledge for Slovo AI V1.5 and V1 Ultra. Interslavic is the primary curated domain; general domains are supported.';
