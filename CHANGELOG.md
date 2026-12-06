# Changelog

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
- Flash/Pro tutor, student context, curated examples and admin review.
- Six thematic learning routes and 18 interactive lessons.
- Dictionary learning lab and spaced review.
