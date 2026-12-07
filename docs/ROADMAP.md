## V5.3.1 — Resumable knowledge indexing pipeline

- Production audit found 2,500 reviewed dictionary entries: 1,200 BGE-M3 vectors and 1,300 existing placeholder rows without embeddings.
- Added Postgres RPCs to select the next missing dictionary batch and count the exact remaining work.
- Split sync into explicit Wiki, training and dictionary stages.
- Edge Function now fails visibly if the database reports remaining rows but cannot provide candidates; no false success on a zero-progress response.
- Added regression coverage and documented production lexical retrieval smoke checks for dictionary, Wiki and approved training material.
- Production migration applied; SQL RPC returns 1,300 missing rows and a 120-row next batch. Tutor Edge Function ACTIVE v20. Existing client remains compatible with the new default "all" sync mode.
- PR #20 remains open. GitHub reports no workflow runs/status checks for its head commit, so CI has not been verified. Next gate: validate PR checks, publish the client stage split, run authenticated admin indexing and verify 2,500/2,500 vectors. Retrieval smoke checks do not substitute for the linguistic gold benchmark.

## V5.3.0 — Knowledge index pagination and scale
- Fix PostgREST max_rows truncation: paginate reviewed dictionary entries and existing vectors with stable Range windows.
- Use exact server-side counts for indexed chunks, reviewed dictionary rows and BGE-M3 vectors.
- Remove the frontend's fixed 24-batch stop; continue while progress is measurable and stop safely on provider failure/no progress.
- Keep 120-entry bounded embedding batches; no automatic paid provider upgrade and no increase to external provider quota.

Status: PR #18 merged. CI passed (70 tests, dependency audit, TypeScript and production build); Tutor Edge Function ACTIVE v19 and GitHub Pages deployment succeeded. Production remains at 1,000/2,500 vectors until the administrator runs the updated indexing action and a follow-up SQL count confirms completion.

## V5.2.0 — Safe Wiki Researcher
- Added administrator-only source collection from Wikipedia search or explicitly supplied links.
- HTTPS host allowlist covers Wikipedia, Wikidata, Wiktionary, InterSlavic Dictionary and Steen only.
- Blocks unknown hosts, cross-domain redirects, unsupported content types and large sources; max 1 MB per source, 8 sources per run.
- Preserves source URL, title, attribution, licence, access time and unassessed trust status.
- Creates a private Wiki draft and attaches sources to the draft revision. No auto-approval, auto-publishing or model generation.
- Added Source Collector UI in the Slovo Wiki admin area and regression tests.

Status: deployed to production on 2026-12-07. Edge Function medzu-wiki-research is ACTIVE v1; source collector code, client transport and UI are published in V5.2.0.

## V5.1.1 — Unified admin quota behavior
- Tutor's `v5_consume_ai_request` verifies Academy admin membership, bypasses the internal 10/day cap, and still increments usage telemetry.
- Wiki AI admin bypass remains independent from provider limits and is separately logged.
- Tutor API/UI exposes the unlimited state so an admin does not see a false daily cap.

Status: **database migration and Edge Function deployed**. Tutor is active at v18; Wiki AI is active at v22. SQL smoke test proved two admin calls both pass with an artificial daily cap of one; transaction was rolled back.

## V5.1.0 — Shared Slovo Knowledge Engine
- Added one source-tracked knowledge store shared by Tutor and Slovo Wiki AI.
- Built PostgreSQL hybrid retrieval: BGE-M3 vectors plus PostgreSQL full-text search; lexical-only mode remains usable when the embedding endpoint is unavailable.
- Indexed all 2,500 imported dictionary rows with source attribution, English/Russian glosses, POS and explicit provenance notes. Automatic Cyrillic transliteration and absent examples remain clearly marked.
- Indexed 15 published Wiki articles (31 chunks) and 13 administrator-approved training examples.
- Tutor and Wiki AI query the same hybrid RPC; indexing is now an explicit administrator action and runs in bounded 120-entry dictionary batches rather than on every learner message.
- Added progress reporting and tests for trusted-source filtering, lexical fallback and batch indexing.

Status: **deployed to production on 2026-12-07**. The shared store contains 2,544 chunks; Tutor Edge Function v18 and Wiki AI Edge Function v22 are active. Full-text retrieval is verified. BGE-M3 vectorization is started from the administrator's “Обновить индекс знаний” action; no claim is made that the 2,500 dictionary vectors are already generated. Imported dictionary fields are source-reviewed, not independently re-verified by Academy linguists.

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

## Next milestones
- V5.2.0 — controlled external research / Slovo Web: safe source discovery and URL fetching, citation capture, licence/reliability metadata, and drafts that always require review.
- V5.3.0 — AI Researcher execution: multi-source research plans, source comparison, structured findings, review notes and Wiki draft handoff.
- V5.4.0 — evaluation benchmark and curated data: 200–300 held-out questions, scoring for correctness/source faithfulness/diacritics, and tracked Flash/Pro/Ultra comparisons.
- V5.5.0 — only after benchmark evidence, assess fine-tuning/LoRA and model hosting. Retrieval/few-shot must remain clearly separate from changes to model weights.

## Quality gates
1. All DB writes via migrations; RLS enabled for every exposed table.
2. No model key in client assets.
3. AI responses never publish automatically.
4. Provider failure releases reserved quota.
5. CI: syntax, unit tests, TypeScript, dependency audit and production build.
6. Release is not complete until production deployment and real browser smoke tests pass.
