# Changelog

## 5.0.0 — development branch

- Prepared optional NVIDIA Nemotron 3.5 Super VL tutor behind authenticated Supabase Edge Function.
- Added local-first fallback and explicit consent warning for NVIDIA trial data handling.
- Added development allowlist, enterprise-license gate and server-side daily quota (10 requests per account).
- Removed the old arbitrary user-supplied chat endpoint setting.
- Added server-only SQL quota script and V5 security tests.

# Changelog

## 4.5.0 — 2026-12-06

- Добавлены шесть новых маршрутов и 18 интерактивных занятий.
- Добавлена словарная лаборатория с поиском по латинице, кириллице, русскому значению, примерам и части речи.
- Добавлено интервальное повторение на базе существующей системы wordStats.
- Прогресс V4.5 включён в профиль, JSON backup и ручную Supabase синхронизацию.
- Добавлены unit tests для маршрутов, валидности заданий, поиска, SRS и нормализации прогресса.
- Новые учебные модули работают локально и не вызывают внешние AI API.

## 4.0.0 — 2026-12-05

- Миграция интерфейса и учебной логики на Vite.
- Валидация импортируемого и облачного прогресса.
- Tab-scoped Supabase session storage.
- GitHub Actions build and Pages workflow.
