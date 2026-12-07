# Medžuslovjansky Academy — V5.4.0 release status

**Release:** V5.4.0  
**Production URL:** https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/  
**Supabase project:** kfepmajcmodnzlskrnym (EU Central)

## Production status — verified 2026-12-07

| Knowledge source | Chunks | BGE-M3 vectors | Coverage |
|---|---:|---:|---:|
| Dictionary | 2,500 | 2,500 | 100% |
| Wiki | 31 | 31 | 100% |
| Approved training examples | 13 | 13 | 100% |
| **Total** | **2,544** | **2,544** | **100%** |

The production SQL audit confirms all 2,544 knowledge chunks have a non-null BGE-M3 vector. This confirms vector coverage, not linguistic correctness or answer quality.

## V5.3.1 — Resumable knowledge indexing and release recovery

## V5.4.0 — Slovo quality and evaluation

- 31 structured grammar rules from seven published reference Wiki pages.
- 30 grammar/orthography evaluation cases, separate from the 200 dictionary lookup checks.
- Per-tier JSONL evaluation CLI: `npm run evaluate:slovo -- responses.jsonl`.
- Tutor retrieval blocks carry `[K#]` evidence markers and the prompt requires source-grounded citations.
- Researcher drafts contain a provenance/licence comparison matrix and bounded excerpts; sources remain unverified and are never auto-published.
- Wiki editor shows non-blocking quality warnings for summary, text length, structure and source coverage.
- PR #21 merged; tutor Edge Function ACTIVE v21; Researcher Edge Function ACTIVE v3.

- Added database-driven selection of missing dictionary vectors, with batches capped at 120.
- Added exact missing-vector count and explicit Wiki/training/dictionary sync stages.
- Prevented a no-progress response from being treated as successful completion.
- Expanded the source-derived dictionary translation/POS benchmark to 200 cases, balanced across ten lexical categories.
- Corrected stale regression assertions that caused the first Pages workflow after PR #20 to fail.
- Updated release metadata and service-worker cache key to V5.3.1.
- Tutor Edge Function is ACTIVE v20.
- GitHub Actions run #47804233668 passed dependency audit, source/tests, TypeScript, production build, Pages artifact upload and deploy.

## Retrieval smoke checks

- Dictionary query `adres` returned `adres — адрес`.
- Wiki query `Slovo Wiki` returned approved Wiki article chunks.
- Training query returned an approved training example.
- Vector-RPC smoke checks using stored source vectors returned the exact dictionary source at similarity 1.0, and the corresponding Wiki/training source chunks ranked first for their source-vector probes.
- These checks confirm DB vector ranking and source routing only. They do not test live query embedding generation or benchmark generated tutor answers.

## Corpus quality and limitations

- The imported dictionary has 2,500 entries with source URL and attribution.
- No dictionary entries currently contain source-backed example sentences.
- The Cyrillic field is marked as automatic transliteration and is not independently verified by Academy editors.
- The initial 200-item benchmark is derived from the same reviewed dictionary used for retrieval; it is a lexical retrieval baseline, not an independent linguistic gold standard. It does not validate declension, conjugation, syntax, derivation, or free translation.
- No model weights have been trained. BGE-M3 is the embedding model; Nemotron remains a separately hosted generative model.

## Previous capabilities retained

- V5.2.0 Wiki Researcher source collector: administrator-only, strict HTTPS host allowlist, metadata-preserving and draft-only.
- V5.1 shared hybrid retrieval: PostgreSQL full-text plus BGE-M3 vectors, restricted to approved/reviewed sources.
- Tutor admin bypass applies only to Academy's internal daily cap; it does not bypass NVIDIA/provider quotas or billing limits.

## V5.4 quality work (branch implementation pending CI)\n\n- Added a 31-rule structured grammar corpus sourced from seven published reference Wiki articles.\n- Added 30 grammar/orthography prompts and a per-model JSONL evaluation CLI, separate from dictionary lookup checks.\n- Tutor context now labels retrieved evidence [K1], [K2], etc.; prompt asks models to cite only provided markers.\n- Researcher creates a source comparison matrix with provenance and bounded excerpts; no automatic synthesis or publishing.\n- Wiki editor warns about summary, length, structure and source coverage before submission.\n\n## Next gate

Build and editorially review a 200–300 item held-out benchmark. Expand from lexical lookups to morphology, syntax, orthography, translation, and citation faithfulness before claiming model-quality improvements.
