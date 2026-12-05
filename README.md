# Medžuslovjansky Academy

Веб-академия межславянского языка. Исходная версия v3 перенесена в Vite-проект с отдельными HTML, CSS, JS и TypeScript-интеграцией Supabase. Учебная логика, уроки, словарь (334 записи), переводчик, озвучивание, микрофон, локальный Slovo и экспорт прогресса сохранены.

## Архитектура

- `index.html` — оболочка приложения.
- `src/styles.css` — полный стиль исходной академии.
- `src/legacy-app.js` — сохранённая и расширенная учебная логика v3.
- `src/data/dictionary.json` — отдельный датасет 334 слов для импорта/сверки.
- `src/lib/supabase.ts` — Supabase Auth и ручная синхронизация прогресса через REST.
- `src/config.ts` — только публичный Supabase URL и publishable key.
- `supabase/migrations/` — версия схемы базы данных; `supabase/seed_dictionary.sql` — отдельная загрузка 334 слов.
- `public/` — PWA manifest, SVG-иконка и офлайн-shell service worker.

## Локальный запуск

Требуется Node.js 22+.

```bash
npm install
npm run dev
```

## Проверка и сборка

```bash
npm run check
npx tsc --noEmit
npm run build
npm run preview
```

## GitHub Pages

Проект публикуется по адресу `https://medzuslovjansky-team.github.io/medzuslovjansky-academy/`. Vite настроен с `base: '/medzuslovjansky-academy/'`. Workflow `.github/workflows/deploy.yml` собирает `dist/` и публикует его через GitHub Actions. В репозитории Settings → Pages → Build and deployment → Source должно быть выбрано **GitHub Actions**.

## Supabase

Проект: `medzuslovjansky-academy` (`kfepmajcmodnzlskrnym`, `eu-central-2`). Браузер использует исключительно публичный publishable key. Service-role/secret key и ключи AI-провайдеров сюда не добавлять.

После применения миграции таблица `user_progress` хранит один JSON-снимок обучения на пользователя. RLS разрешает доступ только владельцу строки. Таблица `dictionary_entries` доступна для чтения. Для переноса строк словаря выполни `supabase/seed_dictionary.sql` в SQL Editor; записи намеренно помечаются `draft` до редакторской проверки. На текущем этапе сама академия продолжает использовать встроенный словарь и не зависит от наполнения таблицы.

В Supabase Dashboard → Authentication → URL Configuration задай Site URL `https://medzuslovjansky-team.github.io/medzuslovjansky-academy/` и добавь этот же URL в Redirect URLs. В интерфейсе «Облачный аккаунт» доступны регистрация, вход, ручное сохранение и восстановление. Локальный режим продолжает работать без входа. На разных устройствах сначала сохраняй актуальный прогресс в облако, затем восстанавливай его на втором устройстве.

## Важно о словаре

334 записи перенесены из исходной v3 без изменения учебного содержания. Это исходная база проекта, не академически верифицированный словарь. Поле `source_status` намеренно установлено в `draft`. Перед использованием как авторитетного источника нужно сверить формы, переводы и примеры с нормативными материалами.
