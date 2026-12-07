# Slovo Knowledge Engine V5.1

## Цель

Один серверный корпус знаний для Slovo Tutor и Slovo Wiki AI. Он дополняет генеративную модель проверенными материалами и сохраняет источник каждого фрагмента. Наличие retrieval не изменяет веса Nemotron и не является fine-tuning.

## Состав начального корпуса

| Источник | Объём | Статус включения |
|---|---:|---|
| Словарь Interslavic community dictionary / official-isv.csv | 2 500 записей | Импортированный источник, source_status=reviewed |
| Опубликованные одобренные статьи Slovo Wiki | 15 статей, 31 фрагмент | approved |
| Одобренные учебные примеры Академии | 13 примеров | approved |
| **Всего** | **2 544 фрагмента** | — |

Словарный импорт содержит латинскую лемму, кириллическую строку, русское и английское значения и часть речи. В текущем наборе не заполнены примеры предложений. Кириллическое поле в источнике снабжено примечанием об автоматической транслитерации; его нельзя выдавать за отдельную лингвистическую проверку. Поле frequency — ранжирующий атрибут источника, а не измеренная частота употребления.

### Атрибуция словаря

Сохранённая в БД атрибуция указывает на Interslavic community dictionary и файл official-isv.csv, CC BY-SA 4.0. Производные наборы должны сохранять авторство/атрибуцию и ShareAlike. Это не следует путать с отдельным Hugging Face dataset dictionary-raw: для него лицензия отмечена как неизвестная. Не импортировать его как CC BY-SA без отдельной проверки.

## Архитектура

- Таблица: `public.slovo_knowledge_chunks`.
- Вектор: `extensions.vector(1024)`.
- Embedding model: Cloudflare Workers AI `@cf/baai/bge-m3`.
- Search RPC: `slovo_search_knowledge_hybrid`.
- Источники с trust_status=draft/unverified не участвуют.
- Допущенные статусы: official, approved, reviewed.
- RLS закрывает таблицу от anon/authenticated; операции идут через Edge Functions с service role.
- Источники отслеживаются по source_key, source_kind, source_label, source_url, license_label, content_hash и metadata.

## Гибридный поиск

1. Если Cloudflare embedding доступен, запрос переводится в 1024-мерный вектор и ищется по cosine similarity.
2. Параллельно PostgreSQL FTS ищет термины в заголовке, атрибуции и тексте.
3. Результаты объединяются: 0.70 * semantic similarity + 0.30 / sqrt(lexical rank).
4. Выводятся только одобренные/проверенные источники; контекст ограничен по объёму.
5. Если embedding endpoint недоступен, запрос всё равно выполняется в лексическом режиме (NULL embedding).

Это hybrid retrieval, а не замена редакторской проверки. Похожесть текста не доказывает правильность языковой формы.

## Индексация

- Автоматический backfill формирует полнотекстовый корпус сразу при применении миграции.
- Для векторного слоя администратор запускает “Обновить индекс знаний” в панели Slovo V1.
- Edge Function обрабатывает до 120 словарных записей за запрос; клиент повторяет партии до полного завершения или обнаружения отсутствия прогресса.
- Для чтения больших наборов используется Range-пагинация PostgREST; URL-параметр limit сам по себе не отменяет серверный max_rows.
- Счётчики полноты используют HEAD + Prefer: count=exact, а не длину потенциально усечённой REST-выдачи.
- Выборки сортируются по стабильному ключу перед пагинацией, чтобы смещения не пропускали и не дублировали строки.
- Векторная индексация не запускается на каждом пользовательском вопросе.
- Все reviewed записи обрабатываются партиями до 120; запись считается векторизованной только при наличии embedding_model=`@cf/baai/bge-m3`. Отсутствующие строки выбираются SQL-функцией `slovo_next_unembedded_dictionary_entries`, а остаток проверяется `slovo_count_missing_dictionary_embeddings`.
- Production-аудит 2026-12-07 выявил 1 200/2 500 векторов и 1 300 существующих строк без embedding. Попытки sync возвращали HTTP 200, но не продвигали этот остаток. Исправление V5.3 выбирает именно отсутствующие векторы на стороне БД и завершает запуск ошибкой, если БД сообщает остаток, но не выдаёт кандидатов.
- Ошибка Cloudflare не удаляет лексический индекс. Повторный запуск продолжает с отсутствующих/устаревших векторов.

Если Cloudflare Workers AI не настроен или бесплатная суточная квота исчерпана, лексический поиск остаётся доступен. Workers Free имеет ограниченный дневной лимит Neurons; нельзя включать Workers Paid ради этого шага без явного согласования расходов.

## Подключённые поверхности

- Tutor: ищет по mode/domain и добавляет найденные источники в system context.
- Slovo Wiki AI: ищет по теме статьи, категории, инструкции и исходному материалу; получает те же фрагменты.
- AI Researcher/Slovo Web: пока не подключены к этому поиску как автоматический веб-исследователь.

## Следующие этапы

1. Завершить BGE-M3 индексацию словаря и проверить фактическое число vectorized rows.
2. Создать gold benchmark 200–300 вопросов по грамматике, орфографии, словообразованию и переводу.
3. Сравнить retrieval и ответы Flash/Pro/Ultra на одинаковых контрольных вопросах, измерить ложную уверенность и источники.
4. Подключить Slovo Web/Researcher с разрешённым web retrieval и обязательным источником/датой/лицензией.
5. Только при наличии измеримого преимущества исследовать SFT/LoRA. Hosted NVIDIA API key не запускает обучение модели.

## Production retrieval smoke checks (2026-12-07)

- Dictionary lexical retrieval: query `adres` returned `adres — адрес` from `dictionary_entry`.
- Wiki lexical retrieval: query `Slovo Wiki` returned approved Wiki chunks.
- Training lexical retrieval: query `проверенный учебный пример межславянский` returned an approved `training_example`.
- These are routing/smoke checks only; they do not measure linguistic correctness or answer quality.
- The V5.3 database migration is applied in production. After the administrator indexing run, SQL confirms 2,500/2,500 dictionary vectors, 31/31 Wiki vectors, and 13/13 training-example vectors.
- Tutor Edge Function is ACTIVE v20 with the database-driven candidate queue. Total production knowledge coverage is 2,544/2,544 vectors.

## Dictionary quality audit (production, 2026-12-07)

- Reviewed rows: 2,500.
- Rows with an Interslavic example sentence: 0.
- Rows with a Russian example translation: 0.
- Rows whose Cyrillic field is marked as automatic transliteration: 2,500.
- Rows with source URL and attribution: 2,500 each.

This means the imported dictionary is useful as a lexical lookup baseline, but it is not yet a fully editor-verified teaching corpus. Do not generate or label example sentences as source-backed until they are added and reviewed.

## Initial gold benchmark

`tests/fixtures/slovo-dictionary-gold.json` contains 200 dictionary translation checks sampled from production reviewed rows, with 20 items in each of ten categories: masculine, feminine and neuter nouns, adverbs, adjectives, verbs, prepositions, pronouns, conjunctions and numerals. Expected translations and parts of speech are copied from the production dictionary rows, with source URL and CC BY-SA attribution preserved. Cyrillic is explicitly marked unverified and is not scored as ground truth.

This is a corpus-derived lexical retrieval baseline, not an independent linguistic gold standard, because the expected answers come from the same dictionary that Slovo retrieves. It does not cover declension, conjugation, syntax, derivation, or free-form translation. Those sets must be authored/reviewed against approved grammar sources before they are added to the gold benchmark.

## Corpus quality gates

- Keep imported dictionary text and editor-verified linguistic facts distinct.
- Preserve source URL, attribution and licence on every imported/derived entry.
- Never mark automatic Cyrillic transliteration as independently verified.
- Add example sentences only with a traceable source or an editor approval.
- Build a versioned gold benchmark before claiming model quality improvements: include expected answer, accepted variants, source citation, difficulty and scoring rubric. Benchmark examples are evaluation data, not training data unless separately approved.
