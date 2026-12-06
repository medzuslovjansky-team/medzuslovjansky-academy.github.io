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
- SQL installation script: supabase/sql/v5_ai_usage.sql. It creates a private daily-quota table and a service-role-only atomic counter. It is not executed in this branch.
- Deployment and secret configuration must be performed after code review. No NVIDIA secret has been added to the repository.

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
