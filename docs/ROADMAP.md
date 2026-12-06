# Roadmap Medžuslovjansky Academy

Release numbering uses Vx.x1.x2: major generation, minor capability release, patch/hotfix. Keep package metadata, UI, docs and release tags aligned.

## V4.8.0 — Knowledge Workspace & NVIDIA AI
- Wiki landing as a browsable knowledge library with categories and search.
- Article reading view with breadcrumbs, anchors, TOC, source panel and revision history.
- Wiki markup: safe external links, internal [[Article]] links, figures, lists, quotations, code blocks.
- Tool-using article editor on NVIDIA Nemotron Super-VL Pro.
- Vision/OCR input from a compressed browser image (max 1024 px).
- Flash prompt translation → FLUX.1-schnell image generation → Supabase Storage.
- Global visual system refresh and offline-cache version bump.

Status: **implemented on a feature branch; validation and first live NVIDIA invocation are pending**. The production Edge Function must not be described as verified until the signed-in smoke tests pass.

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
