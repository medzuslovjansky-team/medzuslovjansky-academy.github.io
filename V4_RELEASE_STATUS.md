# Medžuslovjansky Academy — статус V4

**Дата:** 5 декабря 2026 г.  
**Рабочая ветка:** `v4/release-hardening` (создана от `main`).  
**Цель:** безопасно довести текущий продукт до проверяемого V4 без прямых изменений `main`.

## Готово в коде

- Сохранены 9 разделов Academy, 30-дневная структура и встроенный словарь из 334 слов.
- Импорт JSON, чтение локального состояния и Supabase restore используют общий allowlist-нормализатор.
- Добавлены регрессионные тесты с XSS payload, invalid state, invalid dates и enum values.
- Supabase browser session переведена на `sessionStorage`; старая `localStorage` запись мигрирует и удаляется.
- Выключены production source maps.
- Исправлены GitHub-ссылки и root Pages URL.
- Добавлен Vite GitHub Actions pipeline с PR verification и deploy только с `main`.
- Добавлены `.nojekyll` и root-level Pages static output.

## Проверки

- `npm run check`: **12/12 PASS**.
- `node --check src/lib/progress-state.js`: PASS.
- `tsc --noEmit`: PASS локально на глобальном TypeScript 5.8.3.
- GitHub Actions latest run: `npm install` PASS; `npm audit --audit-level=high` PASS (0 vulnerabilities); `npm run check` PASS; `tsc --noEmit` PASS; `npm run build` PASS. Первый аудит выявил Vite 7.2.2, обновлён до 7.3.8.
- RLS проверен чтением каталога политик Supabase; negative tests с двумя аккаунтами ещё нужны.

## Осталось до релиза

1. Добавить CI-generated `package-lock.json` (артефакт `v4-package-lock`, 35 KB) в корень репозитория и переключить install step на `npm ci`; затем повторить CI.
2. Проверить настройки GitHub Pages → GitHub Actions.
3. Проверить Site URL/Redirect URLs Supabase.
4. Проверить deployment artifact и response headers на опубликованном домене.
5. Провести двухпользовательский RLS smoke test и Gitleaks по полной истории clone.

`main` не изменялась. Production Supabase schema не менялась.