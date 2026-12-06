# Medžuslovjansky Academy — V5.2.0 release status

**Release:** V5.2.0  
**Production URL:** https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/  
**Supabase project:** kfepmajcmodnzlskrnym (EU Central)

## V5.0.0 — Wiki and quota reliability
- Fixed PostgREST RPC array handling for published Wiki listing.
- Admin bypass for Wiki AI internal daily/monthly caps; requests remain logged.
- Increased model-specific output budgets and server-side input checks.

## V5.1.0 — Shared Knowledge Engine
- Added slovo_search_knowledge_hybrid with PostgreSQL full-text and optional vector search.
- The RPC returns only trust_status official/approved/reviewed.
- Full-text GIN index works with a NULL embedding; baseline search does not require an external inference provider.
- Seeded 2,500 dictionary entries with source attribution to the Interslavic community dictionary / official-isv.csv and CC BY-SA 4.0.
- Preserved Russian/English glosses, POS, source status and metadata. No examples were fabricated; auto-transliterated Cyrillic remains marked unverified.
- Seeded 15 published Wiki articles (31 chunks) and 13 approved teaching examples.
- Tutor and Wiki AI use the same hybrid RPC.
- Knowledge sync is an explicit admin operation with bounded batches of up to 120 dictionary entries.
- Tutor admin bypass added; v5_consume_ai_request verifies admin membership, tracks usage but does not block by Academy daily cap.

## V5.2.0 — Researcher source collector
- Added medzu-wiki-research Edge Function; ACTIVE v1.
- Admin-only, verifies Supabase Auth and v5_dictionary_admins.
- Searches Wikipedia for a topic or accepts up to 8 supplied URLs from the strict HTTPS allowlist: Wikipedia, Wikidata, Wiktionary, Interslavic Dictionary, Steen.
- Enforces 1 MB per source, 15 sec fetch timeout, content-type validation, up to two same-host redirects and blocks cross-domain redirects.
- Stores source metadata and attaches each source to a private Wiki draft revision.
- Research jobs update through researching → drafted/failed.
- No AI synthesis runs automatically, no generation quota is consumed, no draft is auto-approved/published.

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
- BGE-M3 vectorization is a separate admin-run action. Production DB currently reports zero non-null vectors; do not claim vector RAG complete until admin UI reports 2,500/2,500.
- CI, TypeScript, unit tests and Pages build passed on the current release source. Researcher Edge Function deployed ACTIVE v1.
- Researcher has not yet been exercised in the user's signed-in production browser. Its authentication, domain controls, metadata and draft-only behavior are covered by source regression tests, not a live authenticated web fetch.

## Not included yet

- AI synthesis of collected external sources.
- General search across the entire Internet.
- Full multi-step Researcher comparison and editorial analysis.
- 200–300 item held-out benchmark and model evaluation.
- Fine-tuning/LoRA: no model weights have been trained.
