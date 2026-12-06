-- V4.7.0 follow-up: index Wiki foreign keys and remove a duplicate URL index.
create index if not exists wiki_pages_current_revision_idx on public.wiki_pages(current_revision_id);
create index if not exists wiki_pages_updated_by_idx on public.wiki_pages(updated_by);
create index if not exists wiki_revisions_created_by_idx on public.wiki_revisions(created_by);
create index if not exists wiki_revisions_reviewed_by_idx on public.wiki_revisions(reviewed_by);
create index if not exists wiki_sources_created_by_idx on public.wiki_sources(created_by);
create index if not exists wiki_revision_sources_source_idx on public.wiki_revision_sources(source_id);
create index if not exists wiki_review_events_revision_idx on public.wiki_review_events(revision_id);
create index if not exists wiki_review_events_actor_idx on public.wiki_review_events(actor_user_id);
create index if not exists wiki_contributors_granted_by_idx on public.wiki_contributors(granted_by);
create index if not exists wiki_ai_limit_overrides_updated_by_idx on public.wiki_ai_limit_overrides(updated_by);
create index if not exists wiki_ai_prompt_profiles_updated_by_idx on public.wiki_ai_prompt_profiles(updated_by);
create index if not exists wiki_research_jobs_created_by_idx on public.wiki_research_jobs(created_by);
create index if not exists wiki_research_jobs_draft_page_idx on public.wiki_research_jobs(draft_page_id);
drop index if exists public.wiki_sources_url_idx;
