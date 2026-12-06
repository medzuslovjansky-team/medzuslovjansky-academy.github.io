# Medžuslovjansky Academy — V4 release status

**Текущая production-версия:** 4.8.1  
**Production URL:** https://medzuslovjansky-team.github.io/medzuslovjansky-academy.github.io/  
**Supabase project:** kfepmajcmodnzlskrnym (EU Central)

## V4.8.1 — deployed to production

- Отдельный каталог `dictionary_word_illustrations` для картинок встроенного словаря; public SELECT only, серверная запись через service-role.
- Словарные карточки загружают сохранённые изображения и могут запрашивать новую иллюстрацию для любого встроенного слова.
- FLUX-результат сохраняется в `wiki-media`, URL и prompt upsert-ятся в словарный каталог.

## V4.8.0 — deployed to production

### Slovo Wiki
- Главная — библиотека знаний с категориями, поиском и карточками статей.
- Article reader — навигационные крошки, оглавление и якоря, сведения о статье, время чтения, список источников и история редакций.
- Markdown — заголовки, внутренние ссылки [[Статья]], внешние ссылки, изображения, списки, цитаты, код.
- Инструментальный редактор — inspect, find, read section, replace/add section, replace exact text, update metadata.
- Предпросмотр агентских операций отделён от применения к форме; сохранение остаётся отдельным действием.

### NVIDIA AI
- Flash: nvidia/nemotron-3.5-lightning-30b-a3b.
- Pro: nvidia/nemotron-3.5-super-vl-120b-a12b (tool calling + vision/OCR).
- Ultra fallback: nvidia/nemotron-3-ultra-550b-a55b.
- Kimi K3.1 Pro не назначен, так как hosted API endpoint для programmatic calls недоступен.
- Final text extraction ignores reasoning_content.
- Image input is resized to 1024 px in the browser and sent as OpenAI-style image_url.

### Image generation
- Prompt translation via Nemotron Flash.
- FLUX.1-schnell endpoint; 1024×1024, cfg_scale 0, steps 4.
- Public Supabase Storage bucket wiki-media created (5 MB cap; JPEG/PNG/WebP).
- Uploads go through the Edge Function using the server-side service key; no client bucket listing/upload privileges granted.

### Academy UI
- Global visual consistency, focus indicators, responsive surfaces, nav and forms.
- Offline cache namespace bumped to V4.8.

## Validation still required after release
- GitHub CI: syntax/tests/type-check/build.
- Supabase Edge Function `medzu-wiki-ai` is active, version 14.
- Signed-in smoke tests remain: (a) tool-using article edit, (b) image OCR/Vision, (c) Flash → FLUX generation and Storage URL, (d) persistent dictionary word illustration.
- Browser check of a generated image in article rendering and a complete edit/save/history cycle.
- Confirm NVIDIA_API_KEY exists in Supabase Edge Function Secrets; never expose it in browser or chat.

## Release policy
Do not claim the NVIDIA API works end-to-end until the four signed-in smoke tests have returned actual successful responses. No AI operation may publish an article automatically.
