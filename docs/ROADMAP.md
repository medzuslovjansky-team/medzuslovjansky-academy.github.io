## V5.1.0 — Shared Slovo Knowledge Engine
- Added one source-tracked knowledge store shared by Tutor and Slovo Wiki AI.
- Built PostgreSQL hybrid retrieval: BGE-M3 vectors plus PostgreSQL full-text search; lexical-only mode remains usable when the embedding endpoint is unavailable.
- Indexed all 2,500 imported dictionary rows with source attribution, English/Russian glosses, POS and explicit provenance notes. Automatic Cyrillic transliteration and absent examples remain clearly marked.
- Indexed 15 published Wiki articles (31 chunks) and 13 administrator-approved training examples.
- Tutor and Wiki AI query the same hybrid RPC; indexing is now an explicit administrator action and runs in bounded 120-entry dictionary batches rather than on every learner message.
- Added progress reporting and tests for trusted-source filtering, lexical fallback and batch indexing.

Status: **database and lexical retrieval deployed; application code and edge functions are being rolled out**. Initial shared store contains 2,544 chunks. BGE-M3 vectorization is optional and is started from the administrator's “Обновить индекс знаний” action; no claim is made that the 2,500 dictionary vectors are already generated. Imported dictionary fields are source-reviewed, not independently re-verified by Academy linguists.

## V4.9.0 — Ultra Agent & Reference Knowledge Engine
- Fix server routing so Wiki agent tasks run on the account-selected Ultra tier when allowed, otherwise Pro; Vision/OCR always runs on Pro-VL.
- Use NVIDIA Nemotron Ultra function-calling reasoning template. No silent fallback to another provider.
- Reject no-op tool writes; record full before/after diffs and allow honest no-change outcomes.
- Build 14 foundational, approved, source-linked reference articles and retrieve a mandatory editorial standard plus two relevant references for every Wiki AI task.
- Rebuild Wiki editor as a full-width editorial workspace with toolbar, text/preview tabs, metrics and a full-width agent diff plan.
- Improve visual system across the whole Academy.
- Add regression tests for editor, references, no-op detection and Ultra tool calling.

Status: **deployed to production on 2026-12-06**. Supabase reference corpus is live (14 approved articles, 12 distinct linked sources); Edge Function `medzu-wiki-ai` is active at version 15. CI passed 50/50 tests, TypeScript check, production build and GitHub Pages deploy. A signed-in NVIDIA inference smoke test remains necessary to verify the user's provider key and current API allowance.

# Roadmap Medžuslovjansky Academy

Release numbering uses Vx.x1.x2: major generation, minor capability release, patch/hotfix. Keep package metadata, UI, docs and release tags aligned.

## V4.8.1 — Built-in dictionary illustrations
- Separate public-read-only illustration catalogue keyed by normalized Latin headword.
- Built-in dictionary word cards load persistent image URLs and can create/update illustrations.
- Only the server-side NVIDIA/FLUX workflow can write illustration records or upload objects.

Status: deployed to production on 2026-12-06.

## V4.8.0 — Knowledge Workspace & NVIDIA AI
- Wiki landing as a browsable knowledge library with categories and search.
- Article reading view with breadcrumbs, anchors, TOC, source panel and revision history.
- Wiki markup: safe external links, internal [[Article]] links, figures, lists, quotations, code blocks.
- Tool-using article editor on NVIDIA Nemotron Super-VL Pro.
- Vision/OCR input from a compressed browser image (max 1024 px).
- Flash prompt translation → FLUX.1-schnell image generation → Supabase Storage.
- Global visual system refresh and offline-cache version bump.
- Server-side NVIDIA-only model routing; no silent Cloudflare fallback.
- FLUX image output is saved in Supabase Storage; the browser receives only the public image URL.

Status: deployed to production on 2026-12-06. CI tests, type-check and production build passed. NVIDIA Edge Function is active; a signed-in end-to-end inference smoke test is still required before claiming that the user's NVIDIA key and trial allowance are working.

## V4.7.0 — Slovo Wiki & AI Editor
- Multi-category Wiki with article pages, revisions, sources and review queue.
- Flash / Pro / Ultra AI writing modes and independent operation quotas.
- Server-side provider gateway and idempotent quota reservation.
- AI Researcher data model and knowledge retrieval foundation.

Status: deployed to production on 2026-12-06. Wiki DB, API functions and GitHub Pages are live.

## V4.6.0 — Persistent tutor session
- Supabase Auth session persistence and migration from older tab sessions.
- Hardened model access and allowlist checks.

## V4.5.0 — Slovo V1 AI and learning routes
- Flash / Pro tutor, curated examples, student context.
- Six learning routes and 18 lessons.
- Dictionary learning lab and spaced review.

## Later milestones
- V4.9.0 — hybrid retrieval rollout and cross-surface Knowledge Engine.
- V5.0.0 — controlled external web research / Slovo Web.
- V5.1.0 — automated AI Researcher execution and editor workflow.
- V5.2.0 — evaluation benchmark, curated dataset and fine-tuning experiments.

## Quality gates
1. All DB writes via migrations; RLS enabled for every exposed table.
2. No model key in client assets.
3. AI responses never publish automatically.
4. Provider failure releases reserved quota.
5. CI: syntax, unit tests, TypeScript, dependency audit and production build.
6. Release is not complete until production deployment and real browser smoke tests pass.
