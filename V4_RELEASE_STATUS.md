# Medžuslovjansky Academy — V4.5 release status

**Версия:** 4.5.0  
**Production commit:** `e708d9fe26f8516745ff578dd0c72ca8a8820c08`  
**Pages URL:** https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/  
**Релиз:** 6 декабря 2026 г.

## Реализовано

### Основа V4
- Сохранены 30-дневная учебная программа и прежние разделы Academy.
- Сохранены встроенный словарь, переводчик, озвучивание, локальный Slovo, прогресс и Supabase-интеграция.
- Импорт и облачное восстановление используют единый валидатор прогресса.
- Сессия Supabase хранится в sessionStorage текущей вкладки.
- Production source maps выключены.
- Service worker использует V4.5 cache namespace и очищает предыдущий кэш.

### V4.5
- 6 новых тематических маршрутов и 18 интерактивных занятий.
- В каждом занятии: цель, объяснение, практическое правило, примеры в двух письменностях, проверочные задания и обратная связь.
- Результаты и лучший процент сохраняются в общем профиле.
- За первое завершение начисляется XP; повторное прохождение не позволяет бесконечно фармить опыт.
- Словарная лаборатория ищет по латинице, кириллице, русскому значению, примерам и части речи.
- Интервальное повторение переиспользует существующий планировщик слов.
- Новый прогресс проходит allowlist по 18 реальным lesson ID и ограничение оценок 0–100; данные входят в JSON backup и Supabase snapshot.
- Новые V4.5 занятия не вызывают внешние AI API и не расходуют AI-токены.

## CI и production deployment — PASS

### Pull Request CI
Run [47619941620](https://github.com/medzuslovjansky-team/medzuslovjansky-academy.github.io/actions/runs/47619941620):
- `npm audit --audit-level=high`: 0 vulnerabilities.
- `npm run check`: 21/21 tests.
- `npx tsc --noEmit`: pass.
- `npm run build`: pass.

### Production
Run [47620198835](https://github.com/medzuslovjansky-team/medzuslovjansky-academy.github.io/actions/runs/47620198835):
- Build: success.
- Configure Pages: success.
- Upload Pages artifact: success.
- Deploy to GitHub Pages: success.

PR #1 merged в `main`. Репозиторий — project site организации, поэтому URL и Vite base содержат `/medzuslovjansky-academy.github.io/`.

## Проверено в Supabase

Проект `kfepmajcmodnzlskrnym` (EU Central):
- RLS включён на `dictionary_entries` и `user_progress`.
- Политики `user_progress` ограничивают SELECT/INSERT/UPDATE владельцем `auth.uid()`; UPDATE содержит USING и WITH CHECK.
- Security advisor: замечаний нет.
- Схема БД в рамках V4.5 не менялась.

## Ограничения и оставшиеся ручные проверки

- `package-lock.json` пока не закоммичен; CI использует pinned direct dependencies и `npm install`. Следующий инфраструктурный шаг — добавить проверенный lockfile и перейти на `npm ci`.
- Supabase Auth Site URL и Redirect URL следует подтвердить в Dashboard на адресе выше; доступных настроек для изменения этих URL через текущую интеграцию нет.
- Негативный RLS smoke test с двумя независимыми аккаунтами не выполнялся.
- Gitleaks по полной истории Git и проверка HTTP security headers отдельно не выполнялись.
- Опубликованный URL не удалось прочитать встроенным web preview; факт production deployment подтверждён GitHub Actions, но визуальную ручную проверку в браузере нужно выполнить отдельно.
- 334 словарные записи и новые учебные формулировки остаются учебным набором и требуют редакторской вычитки специалистом по межславянскому.
- Web Speech API — браузерная подсказка/распознавание, а не научно точная оценка акцента.

