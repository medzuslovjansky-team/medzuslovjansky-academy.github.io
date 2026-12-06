## V5.2.0 — Safe Wiki Researcher (2026-12-07)
- Added administrator-only medzu-wiki-research Edge Function and an integrated Researcher screen in Slovo Wiki.
- Supports free Wikipedia topic search and manually supplied HTTPS sources from a strict host allowlist: Wikipedia, Wikidata, Wiktionary, Interslavic Dictionary and Steen.
- Added manual redirect validation, same-host redirect requirement, MIME allowlist, 1 MB per-source size limit, up to 8 sources and 15-second per-request timeout.
- Preserves URL, title, source attribution, license label, access timestamp, reliability status and explicit editor-review notes.
- Every run creates a private Wiki draft through wiki_create_page and attaches each source to the draft revision; nothing is auto-approved or published.
- The collector does not call an AI model and does not generate an automatic synthesis, so source gathering alone consumes no NVIDIA inference quota.
- Added regression tests for admin authorization, allowlist, redirects, size/time bounds, source provenance and draft-only workflow.
- Edge Function medzu-wiki-research deployed ACTIVE v1; CI and GitHub Pages deployment passed.

## V5.1.1 — Tutor admin quota parity (2026-12-07)
- Extended unlimited Academy-side admin quota behavior from Wiki AI to the main Slovo Tutor.
- `v5_consume_ai_request` now verifies `v5_dictionary_admins`, counts admin requests for telemetry, and never rejects them for the internal daily cap.
- Tutor status and successful response include admin-unlimited state; the client consent and chat usage note reflect it.
- Ordinary Tutor users retain the existing 10/day cap; Wiki AI keeps its independent role-based daily/monthly budgets.

## V5.1.0 — Shared hybrid Slovo Knowledge Engine (2026-12-07)
- Added a shared, source-tracked knowledge index for Tutor and Slovo Wiki AI.
- Added PostgreSQL hybrid retrieval: BGE-M3 vector similarity + PostgreSQL full-text search, with a working lexical-only fallback when embeddings are unavailable.
- Seeded 2,500 dictionary rows with source attribution, English/Russian glosses, POS, source status and metadata. No examples were fabricated; automated Cyrillic transliteration is explicitly marked as not independently checked.
- Seeded 15 published approved Wiki articles into 31 chunks and 13 approved teaching examples into the same shared index.
- Restricted retrieval to official/approved/reviewed chunks; draft/unverified entries are excluded.
- Removed dictionary/Wiki/training re-indexing from the per-message Tutor retrieval path.
- Added an administrator-only, resumable batch indexing action for BGE-M3 vectors (up to 120 dictionary entries per call), with progress visible in the admin panel.
- Wiki AI now uses the same hybrid RPC; Tutor uses the shared RPC and selects the InterSlavic or general domain.
- Production FTS queries verified against the dictionary entry “opera” and Wiki “Учебный маршрут начинающего”. BGE-M3 vectorization is still a separate admin-run gate; no vectors are claimed before the counter reaches 2,500/2,500.

## V5.0.0 — Wiki publication, admin quotas and model-sized answers (2026-12-07)
- Fixed the Wiki API RPC helper: table-returning wiki_search_published results remain arrays instead of being collapsed to the first row. The public library can now receive its published pages.
- Added a regression test for the published article listing path.
- Added the missing basic task to the client payload validator so «Базовая работа» reaches the server instead of failing before the request.
- Made AI input limits role-specific and server-enforced inside the atomic reservation RPC; removed the misleading hard-coded role cap from the edge function.
- Authenticated Academy admins bypass internal daily/monthly request quotas for Flash, Pro and Ultra. The server verifies admin membership in v5_dictionary_admins; all requests remain logged and idempotent.
- Kept provider model limits: Flash max 32,768 generated tokens, Pro max 131,072, Ultra max 32,768 per completion. Configured output budgets can now use these maxima instead of hard-coded 1,800/3,500/7,000 caps.
- Increased stored Wiki AI result capacity to 500,000 characters to avoid truncating long outputs.
- Adjusted non-admin budgets to moderate daily/monthly quotas and larger per-response budgets.
- Admin settings now label usage as unlimited and expose model-specific output-token ceilings.
- Bumped app, PWA manifest and service-worker cache to V5.0.0.
- NVIDIA model limits verified against current official model API references. Admin unlimited applies only to Academy-side counters, not NVIDIA provider limits or charges.

## V4.9.0 — Ultra agent, editorial corpus and Wiki Studio (deployed 2026-12-06)
- Agent tasks now use the requested Pro/Ultra model; Flash requests are safely routed to Pro, while Vision/OCR always uses Pro-VL.
- Ultra function calling uses NVIDIA Nemotron 3 Ultra's non-empty reasoning template and the selected tier is passed all the way through to the provider.
- Tool operations reject no-op writes. Identical section/text/metadata replacements are returned as errors and do not count as successful edits.
- The agent now reads target sections before editing, allows up to six tool calls, records complete before/after content and honestly reports when no changes were necessary.
- Added a curated reference corpus of 14 published, approved Slovo Wiki articles. The editorial standard is always loaded; up to two more relevant articles are selected by topic and injected into the system context.
- Redesigned the Wiki editor as a wide editorial workspace: Markdown formatting toolbar, source/preview switch, word/character counter, full-width change plan outside the AI sidebar, larger diffs and clearer apply/save flow.
- Refined Academy-wide navigation, cards, buttons, forms, focus states and responsive layouts.
- Added regression tests for no-op rejection, a no-op-then-real-edit agent cycle, Ultra routing, reference-corpus retrieval, reference slugs and full-width diff UI.
- Database migrations applied for reference flags/ranks and initial approved corpus; all 14 articles have published current revisions and linked sources.
- CI passed: 50/50 tests, TypeScript check, production build and GitHub Pages deploy.
- Supabase Edge Function `medzu-wiki-ai` deployed and active at version 15.
- A signed-in, live NVIDIA inference smoke test is still required; CI verifies code paths and mocked model/tool responses, not the user's NVIDIA key or provider trial state.

# Changelog

## V4.8.1 — Persistent dictionary word illustrations (deployed 2026-12-06)
- Добавлен отдельный публичный каталог `dictionary_word_illustrations` с ключом по нормализованному межславянскому слову; анонимные и авторизованные клиенты имеют только SELECT.
- Встроенные словарные карточки загружают сохранённые иллюстрации и показывают создание/обновление рисунка.
- Серверный pipeline Nemotron Flash → FLUX.1-schnell → Storage сохраняет URL и метаданные словарного слова; записи не зависят от `dictionary_entries`, который пока пуст.

## V4.8.0 — Slovo Wiki Knowledge Workspace & NVIDIA AI (deployed 2026-12-06)
- Wiki главная перестроена как библиотека знаний: категории, поиск, article cards и редакционные подсказки.
- Страница статьи получила breadcrumb, оглавление по заголовкам, время чтения, счётчик слов, метаданные редакции, источники и историю.
- Markdown поддерживает внутренние Wiki-ссылки, внешние ссылки, изображения, списки, цитаты, inline code и fenced code blocks.
- Slovo AI tool agent вынесен в отдельный модуль; агент использует NVIDIA Nemotron Super-VL Pro и может осматривать документ, находить фрагменты, читать/заменять/добавлять разделы и обновлять метаданные.
- Агентские изменения остаются в предварительной копии и требуют отдельных действий «Применить к редактору» и «Сохранить черновик».
- Мультимодальный режим уменьшает входное изображение до 1024 px и передаёт его в OpenAI-compatible Vision format.
- Пайплайн иллюстраций: Nemotron Flash переводит prompt на английский, FLUX.1-schnell генерирует JPEG 1024×1024, Supabase Storage сохраняет файл в публичном bucket wiki-media.
- NVIDIA model IDs: Lightning 30B A3B (Flash), Super-VL 120B A12B (Pro), Nemotron 3 Ultra 550B A55B (Ultra fallback).
- Kimi K3.1 Pro не подключён: NVIDIA пока не предоставляет программный API endpoint для этого варианта.
- Глобальная UI-полировка: общая система поверхностей, focus states, навигация, формы, адаптивность и обновлённый offline cache namespace.
- Release CI passed: source validation, unit tests, TypeScript check and Vite production build.
- Supabase Edge Function `medzu-wiki-ai` deployed (V4.8.1: version 14).
- CI tests, type check and production build must pass before merge and deploy.

## V4.7.0 — Slovo Wiki & AI Editor (deployed 2026-12-06)
- Полная Wiki-схема: категории, страницы, редакции, источники и аудит модерации.
- Публичное чтение ограничено опубликованными редакциями через RLS.
- Независимая quota ledger для Flash, Pro и Ultra в редакторе.
- Атомарное резервирование AI-операций и возврат квоты при ошибке провайдера.
- AI Researcher schema foundation и pgvector storage.
- Provider gateway deployed, но generation отключена в production до настройки разрешённого inference endpoint.
- Production: миграции применены, обе Wiki Edge Functions активны, GitHub Pages deploy успешен.
- Добавлена стартовая статья «Добро пожаловать в Slovo Wiki».
- Version numbering: Vx.x1.x2 (major.minor.patch).

## V4.6.0 — persistent tutor session
- Persistent Supabase Auth session and legacy session migration.
- Hardened server-side tutor access and model-tier gating.

## V4.5.0 — Slovo V1 AI and learning routes
- Flash/Pro tutor, curated examples, student context and admin review.
- Six thematic learning routes and 18 interactive lessons.
- Dictionary learning lab and spaced review.
