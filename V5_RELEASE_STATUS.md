# Medžuslovjansky Academy — V5.0.0 release status

**Release:** V5.0.0  
**Production URL:** https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/  
**Supabase project:** kfepmajcmodnzlskrnym (EU Central)

## Included in this release

### Public Wiki listing
- The wiki_search_published PostgREST RPC returns a table (array).
- medzu-wiki-api now preserves the complete array instead of turning it into the first row.
- Public page/category counts are derived from the published result; private drafts remain hidden.

### Wiki AI
- Two task modes: Basic and Tool-based.
- Basic payload validation accepts the basic task.
- The API enforces the role-specific input budget in the database reservation function.
- Long outputs are no longer truncated at 50,000 characters; the stored result limit is 500,000 characters.

### Quotas
- Authenticated admins present in v5_dictionary_admins bypass Academy daily/monthly request counters for all three models.
- Admin operations remain logged and use idempotency.
- Failed provider calls do not count as completed usage.
- Non-admin guest/student/contributor quotas are moderated in wiki_ai_limits.
- Individual overrides remain available through wiki_ai_limit_overrides.

### Output budgets

| Model | Max tokens per completion |
|---|---:|
| Slovo AI V1.5 Flash · Nemotron 3.5 Lightning 30B | 32,768 |
| Slovo AI V1.5 Pro · Nemotron 3.5 Super-VL 120B | 131,072 |
| Slovo AI V1 Ultra · Nemotron 3 Ultra 550B | 32,768 |

The server takes the lower of the admin-configured token budget and the model's API maximum. These are maximum completion-token ceilings, not guarantees that each response will use that many tokens.

## Database migration

20261207190000_v500_wiki_ai_admin_unlimited_and_tokens.sql

Applied to production Supabase. It raises the output-token column ceiling, adjusts role budgets, verifies admin membership in the reservation RPC, bypasses internal admin quotas and raises the stored AI result capacity.

## Validation

- Published article count and search RPC are checked against the live database.
- Static regression tests cover RPC array preservation and Basic task acceptance.
- GitHub CI runs the source validation, TypeScript, unit tests and production build.
- The production Edge Function deploy is checked by its active version.
- A live NVIDIA response still requires a real provider request; a green build alone does not prove provider availability.

## Not claimed as complete

- The entire V5 dictionary target of 2,000 reviewed entries is not included in this release.
- Vector RAG corpus population and retrieval-quality evaluation are not represented as complete by this release.
- Model weights are not fine-tuned; approved content is supplied as retrieval context.
