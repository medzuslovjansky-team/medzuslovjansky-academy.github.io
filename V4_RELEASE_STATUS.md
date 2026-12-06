# Medžuslovjansky Academy — V4.5 release status

**Версия приложения:** 4.5.0  
**Рабочая ветка:** `v4/release-hardening`  
**Дата изменений:** 6 декабря 2026 г.

## Реализовано в коде

### Основа V4
- Сохранены 30-дневная учебная программа и все прежние разделы Academy.
- Существующий словарь, переводчик, озвучивание, локальный Slovo, прогресс и Supabase-интеграция сохранены.
- Импорт, локальное состояние и облачное восстановление используют единый нормализатор.
- Сессия Supabase хранится в sessionStorage вкладки; production source maps выключены.
- GitHub Actions собирает Vite; Pull Request не запускает production-деплой.

### Новая программа V4.5
- 6 маршрутов и 18 полноценных учебных занятий.
- В каждом занятии: цель, объяснение, практическое правило, примеры на латинице/кириллице, тесты и разбор ошибок.
- Результат занятия сохраняется в общем профиле; XP начисляется за первое завершение, а повторение не позволяет бесконечно фармить опыт.
- Словарная лаборатория ищет по латинице, кириллице, русскому значению, примерам и части речи.
- Интервальное повторение использует существующие wordStats и планировщик слов.
- Новый прогресс проходит allowlist-нормализацию и включён в JSON backup / Supabase snapshot.
- Новая V4.5 не отправляет фоновых запросов и не обращается к внешним AI API.

## Автоматические проверки

После создания нового коммита CI должен запустить:
- `npm install --no-audit --no-fund` (lockfile генерируется и сохраняется как PR artifact; пока не закоммичен).
- `npm audit --audit-level=high`
- `npm run check` (syntax + unit tests).
- `npx tsc --noEmit`.
- `npm run build` (Vite production build).

Успешный CI V4 на старом HEAD `cd5c15742dd3ccad3ad82b51eb847633f7e470f7` не является проверкой V4.5. Статус V4.5 будет подтверждён только новым run.

## Что требует подтверждения вне исходников
- Новый CI на commit V4.5.
- GitHub Pages Settings → Source = GitHub Actions и успешный production deployment.
- Supabase Auth Site URL / Redirect URL совпадают с фактическим Pages URL.
- Два независимых тестовых аккаунта для негативных RLS проверок.
- Gitleaks по полной истории Git и проверка HTTP security headers опубликованного сайта.

До этих проверок не называть production релиз завершённым. Не менять production Supabase schema в рамках V4.5.


## Pages path correction

Поскольку репозиторий `medzuslovjansky-academy.github.io` принадлежит организации `medzuslovjansky-team`, это project site, а не организация-сайт. Default Pages URL включает имя репозитория: `https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/`. Vite base установлен в `/medzuslovjansky-academy.github.io/`; после merge проверить опубликованный URL и обновить Supabase Auth Site/Redirect URLs.
