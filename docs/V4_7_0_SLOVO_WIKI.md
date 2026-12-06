# V4.7.0 — Slovo Wiki & AI Editor

## Release numbering
The format Vx.x1.x2 means major generation, minor capability release, and patch/hotfix. Examples: V4.7.0, V4.7.1, V4.7.2. Keep package metadata, UI, documentation and release tags aligned.

## Product decisions
- Full Wiki from day one: language, dictionary, learning, history, culture, linguistics, practice and Academy.
- Authenticated visitors/students can create drafts and submit them; publication always requires moderator review.
- Guest AI may create an AI draft preview with low quotas after Cloudflare Turnstile verification. Saving, editing across sessions and submitting require an account. Configure the repository variable `VITE_TURNSTILE_SITE_KEY` and Supabase secrets `SLOVO_WIKI_TURNSTILE_SECRET_KEY` and `SLOVO_WIKI_GUEST_HASH_SECRET` (at least 32 random characters).
- AI Researcher schema is part of this release; automatic external research is activated in a later milestone.
- Wiki AI is independent from the learning tutor: separate counters, limits and request ledger.
- Each save creates a new revision. A pending revision never replaces the live published one.
- AI output is a suggestion, never silently inserted or published.

## Slovo Wiki AI quotas (initial settings)
Counts are successful model operations, not message counts. Opening the editor, typing, switching tiers, previewing and saving do not consume quota. Failed provider requests release the reservation. Idempotency keys protect against double charging after retries.

| Role | Flash/day | Pro/day | Ultra/day | Flash/month | Pro/month | Ultra/month |
|---|---:|---:|---:|---:|---:|---:|
| Guest | 5 | 1 | 0 | 50 | 5 | 0 |
| Student | 30 | 8 | 0* | 500 | 100 | 0* |
| Trusted contributor | 50 | 15 | 0* | 900 | 250 | 0* |
| Admin | 500 | 250 | 100 | 10,000 | 5,000 | 2,000 |

Values are adjustable server-side defaults, not user-facing promises. Ultra is disabled for students/contributors by default; an admin grants access through a positive per-user Ultra override (daily and monthly limits). Administrators have Ultra access. Per-user overrides, monthly caps, model enable flags, input size and output token limits are included. A separate global kill switch will be added to the AI gateway.

* Ultra access is not granted by a standard account alone; it requires an individual administrator-issued limit.

## NVIDIA provider and production
The browser calls only the Slovo Wiki AI Edge Function. Provider credentials never reach the client.
- NVIDIA API Catalog endpoints are for prototyping/research/testing, not real end-user production.
- Production must use an NVIDIA AI Enterprise-authorized endpoint or a production-ready hosting partner endpoint.
- Creating another Catalog key does not create an independent quota or bypass trial restrictions.
- 429 responses are retried with bounded backoff/Retry-After; the Wiki reservation is released on provider failure.
- Provider base URL, key, model IDs and environment mode live in Supabase Edge Function Secrets.

## Database
Tables: wiki_categories, wiki_pages, wiki_revisions, wiki_sources, wiki_revision_sources, wiki_review_events, wiki_contributors, wiki_ai_limits, wiki_ai_limit_overrides, wiki_ai_requests, wiki_ai_prompt_profiles, wiki_research_jobs, wiki_embeddings.

Writes and reviews are server-mediated. Public reads are RLS-limited to published pages, approved revisions, their categories and linked sources. AI quotas, prompts, jobs and embeddings are service-only. The installed vector extension is enabled for 1536-dimension chunks; retrieval is restricted to approved revisions.

## API contracts
- medzu-wiki-api: status, categories, list, get, mine, create, save, submit, review-queue, review.
- medzu-wiki-ai: status, generate; tier=flash|pro|ultra; task=outline|compose|rewrite|proofread|expand|review; every operation carries a client-generated idempotency UUID.
- Public page responses return only the current approved revision. Draft previews are private. Admin membership is checked server-side using the Academy admin table.
- Sources are stored separately and attached to a specific revision; AI may not fabricate citations.

## Researcher foundation
wiki_research_jobs stores topic, instructions, status, draft page reference and source manifest. Initial release provides persistence and moderation contracts. A later activation adds web-search/fetch adapters, citation capture and source reliability assessment. External web content is untrusted data and cannot invoke arbitrary tools.

## Security
- Client-supplied role names are never trusted.
- Guest AI requires SLOVO_WIKI_GUEST_HASH_SECRET and stores only an HMAC hash of the network identifier, never raw IP.
- Web ingestion must block loopback/private/link-local IPs, redirects into internal networks, unsupported MIME types, large bodies and unsafe schemes.
- AI drafts are marked and enter the same review queue as human-authored drafts.
- Do not copy large copyrighted passages; retain metadata, links and short permissible excerpts under source licences and terms.

## Rollout
1. Review the migration and Edge Functions on a feature branch.
2. Apply the migration after PR review, then verify table grants, RLS and RPC tests.
3. Deploy medzu-wiki-api and medzu-wiki-ai. Keep production AI disabled until a licensed provider is configured.
4. Deploy the static Wiki UI after backend health checks.
5. Test guest/user quotas, replay idempotency, provider 429 release, cross-account isolation, revisions, moderation and mobile behavior.
6. Index only approved current revisions. Do not embed draft or pending content into student-facing retrieval.
