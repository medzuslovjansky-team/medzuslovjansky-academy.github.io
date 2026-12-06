create table if not exists public.dictionary_word_illustrations (
  word_key text primary key
    check (word_key = lower(btrim(word_key)) and length(word_key) between 2 and 120),
  word_latin text not null check (length(btrim(word_latin)) between 2 and 120),
  word_cyrillic text not null default '' check (length(word_cyrillic) <= 120),
  russian text not null default '' check (length(russian) <= 240),
  illustration_url text not null check (illustration_url like 'https://%/storage/v1/object/public/wiki-media/%'),
  illustration_prompt text not null default '' check (length(illustration_prompt) <= 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.dictionary_word_illustrations enable row level security;

drop policy if exists "Public can read dictionary word illustrations"
  on public.dictionary_word_illustrations;

create policy "Public can read dictionary word illustrations"
  on public.dictionary_word_illustrations
  for select
  to anon, authenticated
  using (true);

revoke all on public.dictionary_word_illustrations from anon, authenticated;
grant select on public.dictionary_word_illustrations to anon, authenticated;
grant all on public.dictionary_word_illustrations to service_role;

comment on table public.dictionary_word_illustrations is
  'Persistent illustration catalogue for the Academy built-in dictionary; images are uploaded only by the server-side NVIDIA/FLUX workflow.';
