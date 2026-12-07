-- V5.3: database-driven resumable dictionary indexing.
-- The Edge Function asks Postgres for the next missing batch instead of
-- inferring completeness from a potentially truncated REST collection.

create or replace function public.slovo_next_unembedded_dictionary_entries(p_limit integer default 120)
returns setof public.dictionary_entries
language sql
stable
security definer
set search_path = public, extensions
as $$
  select d.*
  from public.dictionary_entries d
  where d.source_status = 'reviewed'
    and not exists (
      select 1
      from public.slovo_knowledge_chunks k
      where k.source_key = 'dictionary:' || d.id::text
        and k.source_kind = 'dictionary_entry'
        and k.embedding is not null
        and k.embedding_model = '@cf/baai/bge-m3'
    )
  order by d.latin asc, d.id asc
  limit least(greatest(coalesce(p_limit, 120), 1), 120);
$$;

create or replace function public.slovo_count_missing_dictionary_embeddings()
returns bigint
language sql
stable
security definer
set search_path = public, extensions
as $$
  select count(*)::bigint
  from public.dictionary_entries d
  where d.source_status = 'reviewed'
    and not exists (
      select 1
      from public.slovo_knowledge_chunks k
      where k.source_key = 'dictionary:' || d.id::text
        and k.source_kind = 'dictionary_entry'
        and k.embedding is not null
        and k.embedding_model = '@cf/baai/bge-m3'
    );
$$;

revoke all on function public.slovo_next_unembedded_dictionary_entries(integer) from public, anon, authenticated;
revoke all on function public.slovo_count_missing_dictionary_embeddings() from public, anon, authenticated;
grant execute on function public.slovo_next_unembedded_dictionary_entries(integer) to service_role;
grant execute on function public.slovo_count_missing_dictionary_embeddings() to service_role;
