# Roadmap Medžuslovjansky Academy

Release numbering uses Vx.x1.x2: major generation, minor capability release, patch/hotfix. Keep package metadata, UI, docs and service-worker cache aligned.

## V5.3.1 — Resumable knowledge indexing and release recovery

- Replaced the fragile dictionary backfill with a Postgres-driven queue of missing BGE-M3 vectors (batches capped at 120).
- Split Wiki, approved training and dictionary sync into explicit source stages.
- Made a no-progress condition visible instead of silently reporting success.
- Added exact database counts, regression tests and an initial 200-item stratified source-derived lexical benchmark.
- Fixed two stale regression assertions that had caused the Pages build to fail after the indexing change.
- Aligned package metadata, visible UI version, and service-worker cache key to V5.3.1.

**Production verification (2026-12-07):**
- Dictionary: 2,500/2,500 BGE-M3 vectors.
- Wiki: 31/31 BGE-M3 vectors.
- Approved training examples: 13/13 BGE-M3 vectors.
- Total knowledge chunks: 2,544; all 2,544 have BGE-M3 vectors.
- Lexical retrieval smoke tests returned a dictionary entry, Wiki article chunks, and an approved training example. Stored-vector RPC probes ranked the exact dictionary source first (similarity 1.0) and returned the corresponding Wiki/training chunks.
- Tutor Edge Function: ACTIVE v20.
- GitHub Actions run #47810878466: 75 automated tests, dependency audit, TypeScript, Vite build, Pages artifact upload and deployment all successful.

**Known limitations:** vector coverage is complete, but this is not proof of answer quality. The imported dictionary has no example sentences; its Cyrillic field is automatic and not independently verified. The current source-derived benchmark has 200 lexical cases and does not cover grammar, inflection, syntax, or free translation.

## V5.2.0 — Safe Wiki Researcher

- Admin-only source collection from Wikipedia search or explicitly supplied links.
- Strict HTTPS allowlist, redirect/content-size controls and source attribution/licence metadata.
- Private Wiki draft handoff; no automatic AI synthesis, approval or publishing.

## V5.1.1 — Unified admin quota behavior

- Tutor admin bypass is server-verified and usage telemetry remains logged.
- Provider quotas and provider billing limits remain independent from Academy internal quotas.

## V5.4 work in progress — Slovo quality and editorial workflow\n\n- 31 structured grammar rules extracted from seven published reference Wiki pages.\n- 30 grammar/orthography benchmark prompts, separate from the 200 dictionary retrieval checks.\n- Deterministic evaluator reports per-tier required-term coverage and source-marker presence; human review remains mandatory.\n- Tutor retrieval blocks carry [K#] evidence markers and the system prompt requires grounded citations.\n- Researcher drafts contain a provenance/licence comparison matrix and bounded source excerpts; all evidence remains unverified.\n- Wiki submission presents non-blocking quality warnings for summary, length, structure and sources.\n\nSee `docs/SLOVO_GRAMMAR_EVALUATION.md`.\n\n## Next milestones

1. **V5.4.0 — Slovo evaluation:** expand the gold set to 200–300 independently reviewed questions across vocabulary, morphology, syntax, orthography, translation and source faithfulness; report Flash/Pro/Ultra separately.
2. **V5.5.0 — Researcher execution:** multi-source plans, source comparison, evidence-linked findings, review notes and Wiki draft handoff.
3. **V5.6.0 — Teaching corpus:** add sourced examples, paradigms and contrastive grammar notes only after editorial review.
4. **V5.7.0 — Fine-tuning feasibility:** evaluate SFT/LoRA only after benchmark evidence; retrieval and prompting are not model-weight training.

## Quality gates

1. All DB writes via migrations; RLS enabled for every exposed table.
2. No model key in client assets.
3. AI responses never publish automatically.
4. Provider failure releases reserved quota.
5. CI includes syntax, unit tests, TypeScript, dependency audit and production build.
6. A release is complete only after production deployment and real browser smoke tests.
