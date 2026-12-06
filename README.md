# Medžuslovjansky Academy · V5.1.1

Открытая академия межславянского языка с курсом, словарём, публичной Slovo Wiki и общим поисковым слоем знаний для AI-наставника и редактора.

## Текущий релиз

**V5.1.1** — общий Slovo Knowledge Engine: гибридный поиск по 2 500 словарным записям, опубликованным материалам Wiki и одобренным учебным примерам. Production: https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/

## Платформа

- Клиент: Vite, JavaScript/TypeScript и CSS.
- Публикация: GitHub Pages через GitHub Actions.
- Backend: Supabase Auth, PostgreSQL, RLS и Edge Functions.
- Модели: NVIDIA Nemotron; embeddings — Cloudflare Workers AI BGE-M3.
- Provider credentials хранятся только в Supabase Edge Function Secrets.

## Slovo Knowledge Engine

- Общий корпус: 2 500 словарных записей, 15 опубликованных Wiki-статей (31 фрагмент) и 13 одобренных учебных примеров.
- Гибридный поиск объединяет PostgreSQL full-text и BGE-M3 векторную близость.
- Полнотекстовый режим работает и без embedding provider; он уже заполнен в production.
- Векторизация запускается отдельно администратором и обрабатывается партиями, а не при каждом сообщении ученика.
- Только источники со статусом official, approved или reviewed попадают в retrieval.
- У словарных записей сохранены исходная атрибуция, английское и русское значения, часть речи и provenance-метаданные.
- Отсутствующие примеры и автоматически транслитерированная кириллица явно помечены; imported source_status=reviewed не означает отдельную повторную проверку всех форм Академией.
- Материалы с unknown/unverified/draft trust status не используются как подтверждённое знание.

## Slovo Wiki и AI

- Публичные материалы отдаются через wiki_search_published; API сохраняет весь массив результатов.
- Черновики и редакции проходят отдельный процесс проверки; публикация не происходит автоматически.
- Wiki AI предлагает базовую работу и редактирование с инструментами.
- Изменения агента остаются предварительным планом до применения в редактор и отдельного сохранения.
- Администратор не ограничен внутренними квотами Tutor и Wiki AI; операции остаются в журнале. Это не отменяет внешние ограничения или возможную стоимость NVIDIA API.
- Для обычных пользователей Tutor действует дневная квота 10 запросов; для Wiki AI действуют отдельные дневные и месячные квоты по ролям.
- Максимальные бюджеты ответов ограничены возможностями моделей: Flash 32 768, Pro 131 072, Ultra 32 768 токенов.

## Текущие границы

- BGE-M3 векторизация — отдельный администраторский запуск; не утверждай, что она завершена, пока панель не покажет 2 500 / 2 500 словарных векторов.
- Slovo Web и автоматическое внешнее исследование ещё не подключены к пользовательскому потоку.
- Настоящее fine-tuning Nemotron не выполнялось. Retrieval и few-shot не меняют веса модели.
- Imported dictionary examples are absent in the source dataset; don't invent them to make cards look complete.

## Разработка

```bash
npm install
npm run dev
npm run check
npm run build
```

Секреты Supabase и NVIDIA/Cloudflare хранятся только в Supabase Edge Function Secrets.
