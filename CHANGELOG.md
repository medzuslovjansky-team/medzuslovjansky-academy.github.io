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
