update public.wiki_pages set slug='redakcionnyj-standart-slovo-wiki' where slug='redaktsionny-standart-slovo-wiki';
update public.wiki_pages set slug='chto-takoe-mezhslavyanskij-yazyk' where slug='chto-takoe-mezhslavyansky';
update public.wiki_pages set slug='sushchestvitelnye-rod-chislo-i-padezh' where slug='sushchestvitelnye-rod-chislo-padezh';
update public.wiki_pages set slug='kak-rabotat-so-slovaryom-i-variantami' where slug='kak-rabotat-so-slovarem-i-variantami';

do $seed$
declare
  v_admin uuid;
  v_category uuid;
  v_page uuid;
  v_revision uuid;
  v_source uuid;
begin
  select user_id into v_admin from public.v5_dictionary_admins order by user_id limit 1;
  select id into v_category from public.wiki_categories where slug='dictionary';
  if v_admin is null or v_category is null then
    raise exception 'Missing Academy admin or dictionary category';
  end if;

  select id,current_revision_id into v_page,v_revision
    from public.wiki_pages where slug='leksika-i-vybor-slova';

  if v_page is null then
    insert into public.wiki_pages(
      slug,title,summary,category_id,status,created_by,updated_by,ai_assisted,
      is_reference,reference_rank,published_at
    ) values (
      'leksika-i-vybor-slova',
      'Лексика и выбор слова',
      'Как оценивать узнаваемость, общеславянские корни, словарные варианты и контекст употребления.',
      v_category,'published',v_admin,v_admin,true,true,14,now()
    ) returning id into v_page;
  else
    update public.wiki_pages set is_reference=true,reference_rank=14 where id=v_page;
  end if;

  if v_revision is null then
    insert into public.wiki_revisions(
      page_id,revision_no,title,summary,content,change_summary,status,
      created_by,reviewed_by,reviewed_at,review_note,ai_assisted,ai_model
    ) values (
      v_page,1,'Лексика и выбор слова',
      'Как оценивать узнаваемость, общеславянские корни, словарные варианты и контекст употребления.',
      $article$
# Лексика и выбор слова

Лексика межславянского строится с расчётом на узнаваемость для носителей разных славянских языков. При выборе слова важно учитывать не только сходство с русским, польским или сербским эквивалентом, но и то, насколько форма узнаваема в более широком славянском контексте, насколько она системна и как ведёт себя в грамматике.

## Общеславянская узнаваемость

Многие слова сохраняют родственные корни в нескольких славянских языках. Это делает их удобными для межславянского общения. Но внешнее сходство не гарантирует совпадения значения: у родственных слов могут быть разные оттенки смысла, стилистические ограничения или разные модели управления.

Поэтому при выборе лексемы проверяй:
- узнаваемость не в одном, а в нескольких славянских языках;
- совпадение значения, а не только написания;
- грамматическое поведение слова;
- наличие производных и устойчивых сочетаний;
- подтверждение в словаре или грамматическом описании.

## Когда формы расходятся

Не для каждого понятия существует одна одинаковая форма во всех современных славянских языках. В таких случаях используются компромиссные решения, ориентированные на широкую узнаваемость и системность. Нельзя превращать это в механическое правило «выбрать форму, которую использует больше национальных языков»: частотность, прозрачность, произношение и совместимость с остальной системой также имеют значение.

Если словарь показывает несколько вариантов, укажи, какой из них основной в используемом описании, какие варианты допустимы и в каком контексте они встречаются. Не называй вариант ошибочным только потому, что он непривычен носителю одного языка.

## Родственные слова и словообразование

Семейство слов часто помогает запомнить значение и построение лексемы. Например, в описании словообразования приводится связь **učiti → učitelj**. Такая связь полезна для понимания суффикса, но не означает, что любое слово можно создать по аналогии без словарной проверки.

Различай:
- засвидетельствованное слово;
- регулярную производную форму, описанную источником;
- учебный пример, составленный для демонстрации модели;
- гипотетическую форму, которая пока требует проверки.

## Контекст важнее списка эквивалентов

Словарный перевод должен описывать значение, а не просто давать одно слово на другом языке. Если понятие имеет несколько значений, разделяй их. Для глагола указывай видовую пару и управление, для существительного — род и важные формы, для прилагательного — модель склонения и степени сравнения, когда это необходимо.

Пример в словаре должен показывать естественное употребление. Он сопровождается переводом и коротким комментарием, объясняющим, почему выбрана именно эта форма.

## Как оформлять варианты

| Тип записи | Как помечать |
|---|---|
| Основная форма | Рекомендуемая в используемом источнике |
| Допустимый вариант | Подтверждённая альтернативная форма |
| Региональная или стилистическая форма | Указать контекст и источник |
| Историческая/этимологическая форма | Не смешивать с повседневной нормой |
| Учебное упрощение | Прямо назвать рекомендацией для начинающих |
| Неподтверждённая форма | Не выдавать за стандарт; оставить редакционное замечание |

## Практический алгоритм выбора слова

1. Определи точное значение в контексте.
2. Найди лемму в словаре.
3. Проверь родственные формы и возможные ложные совпадения.
4. Уточни часть речи, грамматические признаки и управление.
5. Сравни варианты по источникам и пометь уровень уверенности.
6. Добавь короткий пример и перевод.
7. Если подтверждения нет, не создавай слово автоматически — зафиксируй пробел.

## Связанные материалы

- [[Как работать со словарём и вариантами]]
- [[Словообразование и родственные формы]]
- [[Что такое межславянский язык]]
- [[Редакционный стандарт Slovo Wiki]]
$article$,
      'Эталонная статья о лексическом выборе и работе с вариантами',
      'approved',v_admin,v_admin,now(),
      'Описывает общие принципы лексического выбора; рекомендации по словарной разметке отделены от нормативных языковых утверждений.',
      true,'Academy Reference Corpus v1'
    ) returning id into v_revision;

    update public.wiki_pages
    set current_revision_id=v_revision,status='published',updated_by=v_admin,
        updated_at=now(),published_at=coalesce(published_at,now())
    where id=v_page;

    insert into public.wiki_review_events(page_id,revision_id,actor_user_id,action,note)
    values(v_page,v_revision,v_admin,'approved','Первичная публикация эталонной статьи о словарном выборе.')
    on conflict do nothing;
  end if;

  insert into public.wiki_sources(
    title,url,publisher,source_type,license_label,reliability,notes,created_by
  ) values (
    'Introduction — Interslavic',
    'https://interslavic.fun/learn/introduction/',
    'Learn Interslavic','web',
    'Ссылка и библиографические сведения; текст статьи написан Академией.',
    'reputable_secondary',
    'Источник по общим принципам и назначению межславянского.',
    v_admin
  )
  on conflict(url) do update set title=excluded.title,publisher=excluded.publisher,
    reliability=excluded.reliability,notes=excluded.notes
  returning id into v_source;

  insert into public.wiki_revision_sources(revision_id,source_id,note)
  values(v_revision,v_source,'Общий принцип лексического выбора и назначение языка.')
  on conflict(revision_id,source_id) do nothing;

  insert into public.wiki_sources(
    title,url,publisher,source_type,license_label,reliability,notes,created_by
  ) values (
    'Word formation — Interslavic',
    'https://interslavic.fun/learn/vocabulary/word-formation/',
    'Learn Interslavic','web',
    'Ссылка и библиографические сведения; текст статьи написан Академией.',
    'primary',
    'Примеры производных слов и словообразовательных моделей.',
    v_admin
  )
  on conflict(url) do update set title=excluded.title,publisher=excluded.publisher,
    reliability=excluded.reliability,notes=excluded.notes
  returning id into v_source;

  insert into public.wiki_revision_sources(revision_id,source_id,note)
  values(v_revision,v_source,'Примеры словообразовательных семейств.')
  on conflict(revision_id,source_id) do nothing;
end;
$seed$;
