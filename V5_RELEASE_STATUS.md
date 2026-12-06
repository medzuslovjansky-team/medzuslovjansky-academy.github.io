# Medžuslovjansky Academy — V5.1.1 release status

**Release:** V5.1.1  
**Production URL:** https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/  
**Supabase project:** kfepmajcmodnzlskrnym (EU Central)

## V5.1.0 — Shared Knowledge Engine

- Added `slovo_search_knowledge_hybrid` with PostgreSQL full-text and optional vector search.
- The RPC returns only trust_status official/approved/reviewed.
- Full-text GIN index works with a NULL embedding; baseline search does not require an external inference provider.
- Seeded 2,500 dictionary entries with source attribution to the Interslavic community dictionary / official-isv.csv and CC BY-SA 4.0.
- Preserved Russian/English glosses, POS, source status and metadata. No examples were fabricated; auto-transliterated Cyrillic remains marked unverified.
- Seeded 15 published Wiki articles (31 chunks) and 13 approved teaching examples.
- Tutor and Wiki AI use the same hybrid RPC.
- Knowledge sync is an explicit admin operation with bounded batches of up to 120 dictionary entries.

## V5.1.1 — Unified admin quota behavior

- Tutor's `v5_consume_ai_request` now verifies membership in `v5_dictionary_admins`.
- Admin Tutor requests bypass the 10/day Academy cap but still increment `v5_ai_usage_daily` for telemetry.
- Wiki AI administrator requests continue to bypass internal daily/monthly caps and remain logged.
- Tutor status and completion responses expose the admin-unlimited state; client consent and usage labels no longer show an incorrect 10/day limit for admins.
- Ordinary Tutor users retain 10 requests/day; Wiki AI uses its separate per-role daily/monthly quotas.

## Database counts after V5.1 migration

| Source | Chunks |
|---|---:|
| Dictionary entries | 2,500 |
| Wiki articles | 31 |
| Approved training examples | 13 |
| **Total** | **2,544** |

## Validation and remaining gate

- Full-text-only query for dictionary:3 (opera) returned the expected sourced entry.
- Full-text-only query for “Учебный маршрут начинающего” returned relevant Wiki chunks.
- Tutor administrator SQL smoke test called the quota RPC twice with an artificial daily limit of 1; both calls were allowed and the usage counter advanced. The transaction was rolled back.
- BGE-M3 vectorization is a separate admin-run action. The database initially had zero vectors; do not claim semantic vectorization complete until the admin UI reports 2,500/2,500.
- CI, TypeScript, unit tests and Pages build must pass after all V5.1.1 code changes.
- Live NVIDIA completion and live Cloudflare BGE-M3 batch generation are external provider checks; code build does not prove credentials or provider allowance.

## Not included yet

- Automated external research / Slovo Web.
- Researcher job execution and source-verification workflow.
- 200–300 item held-out benchmark and model evaluation.
- Fine-tuning/LoRA: no model weights have been trained.
