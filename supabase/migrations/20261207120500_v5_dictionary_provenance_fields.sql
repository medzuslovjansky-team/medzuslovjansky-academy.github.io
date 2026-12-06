alter table public.dictionary_entries
  add column if not exists english_gloss text not null default '',
  add column if not exists frequency integer,
  add column if not exists source_entry_id bigint,
  add column if not exists source_url text not null default '',
  add column if not exists source_attribution text not null default '',
  add column if not exists cyrillic_note text not null default '';

create unique index if not exists dictionary_entries_source_entry_id_uidx
  on public.dictionary_entries(source_entry_id)
  where source_entry_id is not null;

comment on column public.dictionary_entries.english_gloss is 'English gloss from the cited community dictionary source.';
comment on column public.dictionary_entries.frequency is 'Frequency ranking field supplied by the cited dictionary dataset; not a corpus frequency count.';
comment on column public.dictionary_entries.source_entry_id is 'Stable entry identifier in the source dictionary dataset.';
comment on column public.dictionary_entries.cyrillic_note is 'Provenance note for automatically transliterated Cyrillic display forms.';
