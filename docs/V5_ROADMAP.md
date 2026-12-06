# Medžuslovjansky Academy — V5.0

Рабочая ветка: v5/nvidia-tutor-beta  
Статус: подготовка V5; production V4.5 остаётся неизменным до review и merge.

## Цель

Сохранить offline-first Академию и добавить управляемого AI-наставника для объяснения правил, исправления коротких фраз и диалоговой практики. ИИ — инструмент по желанию; отсутствие модели, квоты или подключения не должно ломать обучение.

## Что входит

1. Локальный Slovo остаётся режимом по умолчанию.
2. Опциональный NVIDIA Nemotron 3.5 Super VL 120B через защищённую Supabase Edge Function.
3. Явное включение режима NVIDIA с предупреждением о передаче вопросов/истории провайдеру и trial logging.
4. Supabase Auth validation и строгий allowlist тестового аккаунта для Developer Program.
5. Атомарный дневной лимит 10 AI-запросов на аккаунт в Postgres.
6. Серверный system prompt; допускаются только user/assistant сообщения, вопрос до 2 000 символов, история до 6 реплик.
7. Ограничение origins и отключённый по умолчанию provider.
8. Локальный ответ Slovo при недоступности NVIDIA.
9. История чата остаётся в пользовательском профиле; API keys не входят в localStorage, экспорт или облачный прогресс.

## Модель и доступ

Default model: nvidia/nemotron-3.5-super-vl-120b-a12b  
Endpoint: https://integrate.api.nvidia.com/v1/chat/completions

Developer mode:
- NVIDIA_AI_MODE=development
- NVIDIA_ALLOWED_USER_IDS=<approved Supabase user UUID>
- NVIDIA_API_KEY=<server-side NVIDIA key>
- NVIDIA_MODEL_ID=nvidia/nemotron-3.5-super-vl-120b-a12b

Production/enterprise:
- NVIDIA_AI_MODE=enterprise
- NVIDIA_AI_ENTERPRISE_LICENSED=true
- approved commercial licensing and configured server secrets.

## Supabase backend

- Edge Function: supabase/functions/medzu-nvidia-tutor/index.ts
- Function config: supabase/config.toml, verify_jwt=false because the function explicitly validates user access tokens via Supabase Auth while this project uses publishable keys.
- Canonical migration: `supabase/migrations/20261206073326_v5_ai_usage.sql`; reference copy: `supabase/sql/v5_ai_usage.sql`.
- Migration `20261206073326_v5_ai_usage` is applied to production Supabase project `kfepmajcmodnzlskrnym`; Edge Function `medzu-nvidia-tutor` is deployed and ACTIVE (version 1).

## Verification gates

- npm audit, syntax/unit tests, TypeScript and Vite production build.
- Test unauthenticated 401; authenticated non-allowlisted 403; missing NVIDIA secret 503; successful test account; rate-limit 429 at request 11.
- Verify API key absent from client bundle/source and user progress exports.
- Verify SQL RLS, privilege grants, RPC role and quota atomicity.
- Confirm NVIDIA terms and billing before any production exposure.

## Not promised

- Free NVIDIA Developer Program access for public end users.
- Automatic correction of normative Interslavic or phonetic accuracy.
- Persistent provider chat logs or server-side conversation storage.
- Public AI access until the applicable commercial license and quotas are established.


## Production backend activation record — 2026-12-06

- Supabase quota migration applied: `20261206073326_v5_ai_usage`.
- Edge Function `medzu-nvidia-tutor` deployed, ACTIVE version 1.
- Quota metadata verification: RLS enabled; anon/authenticated cannot SELECT the quota table or EXECUTE the RPC; service_role can EXECUTE the RPC; function is SECURITY INVOKER.
- Transactional quota smoke test passed (`allowed=true`, `used=1`); the test transaction was rolled back, so no quota usage was retained.
- Project owner reports that NVIDIA and allowlist secrets were configured in Edge Function Secrets. Secret values were not read back.
- Authenticated request to NVIDIA still needs a real app-session smoke test. Do not label the AI provider as live until an actual model answer is returned in the app.

 
## V5.1 — форматирование и словарная редактура

- Markdown для ответов наставника: рендерер экранирует HTML; произвольные HTML-теги и ссылки не исполняются.
- Административная панель видна только пользователю, внесённому в закрытую таблицу `v5_dictionary_admins`.
- При миграции админом становится единственный текущий Auth-аккаунт проекта; если аккаунтов окажется не ровно один, миграция останавливается и требует ручного решения.
- Nemotron формирует только черновое предложение. Изменение основного словаря выполняется атомарно только после серверной проверки роли и нажатия «Одобрить».
- Одобренные записи получают статус `reviewed`, а не `verified`; источник и сомнения модели остаются видимыми администратору.
- Изменения журналируются; есть защищённый серверный откат.
- Одобренные новые слова и исправления загружаются в публичный словарь и локальный переводчик. AI не меняет статический учебный контент без подтверждения.
