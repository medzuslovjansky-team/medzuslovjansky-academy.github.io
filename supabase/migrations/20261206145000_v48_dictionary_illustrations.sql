alter table public.dictionary_entries
  add column if not exists illustration_url text,
  add column if not exists illustration_prompt text;

comment on column public.dictionary_entries.illustration_url is
  'Public Supabase Storage URL for the curated dictionary word illustration. Uploaded only by the server-side Wiki AI image workflow.';
comment on column public.dictionary_entries.illustration_prompt is
  'Original user prompt used for the word illustration, stored for editorial traceability.';
