# Medžuslovjansky Academy — V5.1.0 release status

**Release:** V5.1.0  
**Production URL:** https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/  
**Supabase project:** kfepmajcmodnzlskrnym (EU Central)

## V5.0.0 base
- Public Wiki RPC list handling fixed.
- Admin internal Wiki AI request counters bypassed server-side; operations remain logged.
- Role limits, max input and model-specific output budgets applied.
- Basic Wiki AI task accepted.
- V5.0.0 migration and Pages deployment succeeded.

## V5.1.0 shared knowledge engine
- Added `slovo_search_knowledge_hybrid` with PostgreSQL full-text and optional vector search.
- The RPC only returns trust_status official/approved/reviewed.
- Full-text GIN index works with a NULL embedding; no paid vector provider is required for baseline search.
- Seeded 2,500 dictionary entries with CC BY-SA 4.0 attribution to Interslavic community dictionary / official-isv.csv. Imported rows have Russian and English glosses and POS; no example sentences. Auto-transliterated Cyrillic status is explicitly preserved.
- Seeded 15 published Wiki articles into 31 chunks.
- Seeded 13 approved training examples.
- Tutor and Wiki AI now use the shared hybrid RPC.
- Knowledge sync is an explicit admin operation with dictionary batches of 120 entries; it no longer rebuilds the corpus on every Tutor request.
- Client reports dictionary vectorization progress and stops at 2,500 processed entries.

## Current database counts (after migration)
| Source | Chunks |
|---|---:|
| Dictionary entries | 2,500 |
| Wiki articles | 31 |
| Approved training examples | 13 |
| **Total** | **2,544** |

## Validation and remaining gate
- Full-text-only query for dictionary:3 (opera) returned the expected sourced entry.
- Full-text-only query for “Учебный маршрут начинающего” returned relevant Wiki chunks.
- The database initially contained zero BGE-M3 vectors. The administrator “Обновить индекс знаний” action must finish and report 2,500/2,500 dictionary vectors before claiming semantic vectorization complete.
- CI, TypeScript, unit tests and Pages build must pass after the Edge Function and frontend changes are committed.
- A live NVIDIA completion and a live Cloudflare BGE-M3 batch request are separate integration checks; code build does not prove provider credentials or quota.

## Not included yet
- Automated external research / Slovo Web.
- Researcher job execution and sourcing workflow.
- 200–300 item held-out benchmark and model evaluation.
- Fine-tuning/LoRA: no model weights have been trained.
