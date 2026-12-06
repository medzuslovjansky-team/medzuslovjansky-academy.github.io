# Medžuslovjansky Academy — security audit и результаты hardening v4

**Дата проверки:** 5 декабря 2026 г.  
**Scope:** исходники V4, GitHub Pages pipeline, публичная конфигурация клиента и подключённый Supabase project `medzuslovjansky-academy`. Проверки production-настроек хостинга и полный Gitleaks scan всей Git-истории в этом запуске не выполнялись.

## Итог

Подтверждённые риски импорта прогресса и постоянного хранения refresh token были исправлены/смягчены в release-hardening ветке. Импорт JSON, загрузка локального состояния и восстановление из облака используют общий allowlist-нормализатор. Supabase сессия хранится в `sessionStorage` текущей вкладки; старая запись в `localStorage` удаляется при первом доступе. Это уменьшает срок сохранения токена, но не делает его недоступным для уже выполняющегося same-origin JavaScript. Для HttpOnly cookies потребуется отдельный BFF/server-side auth flow.

Никаких ключей OpenAI/Anthropic/Gemini, service-role key или server secret в публичную конфигурацию не добавлено. Текущий Slovo остаётся локальным; внешний endpoint может подключить только сам пользователь.

## Находки и статус

| ID | Приоритет | Статус | Суть |
|---|---|---|---|
| SEC-MED-01 | MEDIUM | **Исправлено в ветке** | Недоверенный JSON/cloud state принимался через поверхностное объединение. Введён allowlist-нормализатор и ограничения типов/диапазонов/объёмов; добавлены XSS regression tests. |
| SEC-MED-02 | MEDIUM | **Смягчено, остаточный риск** | Refresh token находился в persistent `localStorage`. Теперь используется tab-scoped `sessionStorage`, старая копия переносится и удаляется. Same-origin XSS всё ещё может прочитать активную сессию; HttpOnly требует BFF. |
| SEC-HIGH-01 | HIGH | **Исправлено и подтверждено CI** | CI обнаружил Vite 7.2.2 в затронутом диапазоне advisories. Версия обновлена до 7.3.8; последний `npm audit --audit-level=high` завершился `found 0 vulnerabilities`. |
| SEC-LOW-01 | LOW | **Остаётся ручная проверка** | Response security headers (CSP, HSTS, X-Content-Type-Options, frame policy) задаются на уровне хостинга и не подтверждены одним лишь кодом. GitHub Pages не даёт произвольно задать все заголовки через репозиторий. |
| SEC-LOW-02 | LOW | **Исправлено в ветке** | Публичные Vite source maps отключены (`build.sourcemap: false`). |

## Детали исправлений

### SEC-MED-01 — нормализация состояния

Файл: `src/lib/progress-state.js`; интеграция: `src/legacy-app.js`.

- Один нормализатор применяется к `localStorage`, JSON backup и Supabase restore.
- Разрешены только известные поля состояния; неизвестные ключи отбрасываются.
- `xp`, номер дня, завершённые уроки и словарные статистики приводятся к допустимым диапазонам.
- `wordStats` принимают только numeric IDs в диапазоне встроенного словаря; произвольные поля внутри карточки удаляются.
- Даты проверяются на строгий формат и реальное календарное значение.
- Настройки письменности, темпа, цели, голоса и режима Slovo ограничены enum-списками.
- История чата ограничена 40 сообщениями и 4000 символами на сообщение; шаблон UI экранирует текст через `esc()`.
- Импорт ограничен размером 256 KiB и обрабатывает ошибки чтения отдельно.

Регрессионные тесты включают HTML payload в `xp`, недопустимые настройки, поля с неправильной формой и некорректные даты.

### SEC-MED-02 — браузерная сессия Supabase

Файл: `src/lib/supabase.ts`.

- Новые сессии записываются только в `sessionStorage`.
- Старый session key из `localStorage` при первом чтении переносится в `sessionStorage` и удаляется.
- Выход удаляет ключ из обоих хранилищ.
- Закрытие вкладки завершает локальную сессию.

Остаточное ограничение: `sessionStorage` доступен JavaScript текущей вкладки. Это не эквивалент HttpOnly cookie и не защищает от уже исполненного XSS. Отдельный BFF/Edge Function для cookie auth не создавался, поскольку он меняет архитектуру статического GitHub Pages приложения и требует отдельного проектирования.

## Supabase / RLS — проверка только чтением

Проверенный проект: `kfepmajcmodnzlskrnym`, регион `eu-central-2`, PostgreSQL 17.

- Миграция `20261205091145_academy_initial_schema` применена.
- `public.dictionary_entries`: RLS включён; `SELECT` разрешён `anon` и `authenticated`, политика `USING (true)` ограничена публичным чтением словаря; клиентским ролям не выданы INSERT/UPDATE/DELETE.
- `public.user_progress`: RLS включён; `SELECT`, `INSERT` и `UPDATE` привязаны к `(select auth.uid()) = user_id`; UPDATE имеет и `USING`, и `WITH CHECK`; `anon` не может читать таблицу.
- Проверка Supabase security issues вернула пустой список и статус `complete`.
- В обеих таблицах на момент проверки было 0 строк.
- Edge Functions в проекте не обнаружены.

Реальные негативные тесты с двумя независимыми аккаунтами в этом запуске не выполнялись. Production schema и данные не изменялись.

## AI и расходы

- Локальный Slovo не вызывает hosted LLM.
- Платных AI endpoint, платежей, пользовательских кредитов и внутренних тарифов в текущем проекте не обнаружено.
- Пользовательский внешний HTTPS endpoint — необязательная ручная настройка; запрос включает текст пользователя и ограниченный словарный контекст. Не отправляй туда пароли/секреты.
- В публичном клиенте используется Supabase publishable key. Это публичный ключ клиента, не `service_role`/secret.

## Релизные изменения в ветке

- Чистая ветка `v4/release-hardening` создана от актуального `main`.
- Новый Pages workflow собирает Vite `dist/`; PR запускает проверку и сборку без production deploy; deploy предназначен только для push/dispatch на `main`.
- Workflow имеет read-only contents в build job и минимальные deploy permissions; нет self-commit/self-push.
- Добавлены `.nojekyll`, правильный root Pages URL и исправлены GitHub links в UI.
- Production source maps выключены.

## Проверки и ограничения текущего запуска

| Проверка | Результат |
|---|---|
| `npm run check` | **PASS — 12/12 тестов** |
| `node --check src/lib/progress-state.js` | **PASS** |
| `tsc --noEmit` (глобальный TypeScript 5.8.3 в контейнере) | **PASS** |
| `npm install` | **PASS в GitHub Actions** — пакеты установились за 6 секунд; CI сформировал lockfile artifact |
| `npm audit --audit-level=high` (финальный успешный прогон) | **PASS — 0 vulnerabilities** после обновления Vite до 7.3.8; первый прогон на 7.2.2 выявил 1 high advisory |
| `npm run build` (Vite) | **PASS в GitHub Actions** — production build завершился успешно |
| Два реальных Supabase пользователя | Не выполнялись |
| Gitleaks по полной истории Git | Не выполнялся |
| Response headers на опубликованном сайте | Требуют ручной проверки после переключения Pages на GitHub Actions |

CI в PR выполнил установку зависимостей, `npm audit`, тесты, `tsc` и Vite build на GitHub-hosted runner — все шаги завершились успешно. CI создал `package-lock.json` как артефакт `v4-package-lock` (35 KB); он приложен к рабочему комплекту, но пока не закоммичен в репозиторий. До merge его следует добавить как `package-lock.json` и переключить workflow с `npm install` на `npm ci`.

## Перед production release

1. Подтвердить в GitHub Settings → Pages источник **GitHub Actions**.
2. Подтвердить Supabase Auth Site URL и Redirect URL: `https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/`.
3. Выполнить `gitleaks detect --source . --redact` по полному clone и истории; при найденном живом секрете отозвать его у провайдера.
4. Проверить response headers и Auth rate limits/CAPTCHA в dashboard.
5. Проверить два тестовых аккаунта: A не читает/не меняет прогресс B; `anon` не читает прогресс; пользователь не может поменять owner `user_id`.
6. Открыть deployed Vite app, проверить assets, offline режим и загрузку на мобильном браузере.

## Дополнение V4.5 (6 декабря 2026 г.)

Новый учебный модуль `src/v45.js` и данные `src/lib/v45-learning.js` работают локально и не добавляют внешних API-запросов. Пользовательский прогресс V4.5 ограничен allowlist ID вида `v45-...`, числовые оценки ограничены диапазоном 0–100, количество сохранённых lesson IDs/scores ограничено 54. Тексты и значения, показываемые из словаря/учебного набора, проходят HTML escaping до вставки в DOM. Персональный учебный текст не отправляется третьим сторонам.


## Дополнение V5 — NVIDIA Beta (ветка разработки)

- NVIDIA key хранится только в Supabase Edge Function Secrets под именем NVIDIA_API_KEY; клиентский bundle и JSON backup его не содержат.
- Edge Function валидирует bearer access token через Supabase Auth /auth/v1/user. Gateway verify_jwt=false используется только потому, что новый Supabase publishable key не является JWT; функция сама проверяет user JWT и не доверяет user_id из тела запроса.
- Режим development требует точного UUID allowlist. Режим enterprise требует явного NVIDIA_AI_ENTERPRISE_LICENSED=true. По умолчанию AI выключен.
- Дневная квота 10 запросов на пользователя проверяется атомарной SQL-функцией. Таблица включает RLS и закрыта для anon/authenticated; RPC разрешён только service_role.
- CORS ограничен origin Pages и localhost development; размер вопроса, истории, контекста и ответа ограничен. System prompt задаётся на сервере; клиент не может отправить собственную system role.
- Текст чата не сохраняется сервером; в базе хранится только дневной счётчик. Локальная история остаётся в профиле и может включаться в ручной Supabase backup.
- NVIDIA предупреждает, что trial prompts/output могут быть записаны для улучшения сервисов. Перед включением есть предупреждение; нельзя отправлять личные данные, пароли, финансовые и иные секреты.
- V5 AI не включается по умолчанию. При отсутствии настроек или ошибке провайдера сохраняется локальный Slovo.
- Публичный production traffic не подключать к NVIDIA Developer Program trial. Production требует Enterprise license согласно NVIDIA.
