export const V45_PATHS = [
  { id: 'writing', title: 'Письменность и звуки', level: 'Старт', description: 'Латиница, кириллица и чтение без догадок', color: 'lime', units: ['v45-writing-1', 'v45-writing-2', 'v45-writing-3'] },
  { id: 'dialogue', title: 'Первые разговоры', level: 'Общение', description: 'Знакомство, вопросы и вежливые уточнения', color: 'blue', units: ['v45-dialogue-1', 'v45-dialogue-2', 'v45-dialogue-3'] },
  { id: 'nouns', title: 'Существительные', level: 'Грамматика', description: 'Род, число и основные падежные роли', color: 'purple', units: ['v45-nouns-1', 'v45-nouns-2', 'v45-nouns-3'] },
  { id: 'verbs', title: 'Глаголы и предложения', level: 'Грамматика', description: 'Действия, отрицание, вопросы и вид', color: 'orange', units: ['v45-verbs-1', 'v45-verbs-2', 'v45-verbs-3'] },
  { id: 'daily', title: 'Повседневная жизнь', level: 'Практика', description: 'Время, город, покупки и просьбы', color: 'green', units: ['v45-daily-1', 'v45-daily-2', 'v45-daily-3'] },
  { id: 'fluency', title: 'Чтение и диалоги', level: 'Закрепление', description: 'Связываем слова в осмысленную речь', color: 'rose', units: ['v45-fluency-1', 'v45-fluency-2', 'v45-fluency-3'] }
];

export const V45_UNITS = [
  {
    id: 'v45-writing-1', path: 'writing', title: 'Две письменности — один язык', minutes: 8,
    aim: 'Научиться узнавать одну и ту же фразу в латинице и кириллице.',
    explanation: 'Межславянский можно записывать латиницей и кириллицей. Сначала сопоставляй целые знакомые слова, а не пытайся механически читать каждую букву по правилам русского языка.',
    rule: 'Выбери одну форму записи для упражнения, но учись узнавать обе. В настройках Academy можно оставить режим both.',
    examples: [
      { isv: 'Zdravo!', cy: 'Здраво!', ru: 'Привет!' },
      { isv: 'Hvala.', cy: 'Хвала.', ru: 'Спасибо.' },
      { isv: 'Ja uču jezyk.', cy: 'Ја учу језык.', ru: 'Я учу язык.' }
    ],
    exercises: [
      { prompt: 'Какой вариант кириллицей соответствует «Zdravo!»?', options: ['Здраво!', 'Ждраво!', 'Здрово!'], answer: 'Здраво!', explain: 'Zdravo — приветствие; в этой записи z передаётся как з.', wordLat: 'zdravo' },
      { prompt: 'Что означает «Hvala»?', options: ['Спасибо', 'Пожалуйста', 'До свидания'], answer: 'Спасибо', explain: 'Hvala — благодарность.', wordLat: 'hvala' }
    ]
  },
  {
    id: 'v45-writing-2', path: 'writing', title: 'Буквы с диакритикой', minutes: 9,
    aim: 'Узнавать č, š, ž, ě, j и не смешивать их с похожими буквами.',
    explanation: 'В латинской записи встречаются буквы с диакритическими знаками. Они являются самостоятельными буквами алфавита, а не украшением. По возможности сохраняй правильное написание.',
    rule: 'Частотные соответствия для чтения: č — ч, š — ш, ž — ж, j — йотированный согласный / «й»-подобный звук. Точное звучание ě зависит от принятой нормы и окружения.',
    examples: [
      { isv: 'člověk', cy: 'чловек', ru: 'человек' },
      { isv: 'noč', cy: 'ноч', ru: 'ночь' },
      { isv: 'žena', cy: 'жена', ru: 'женщина; жена' }
    ],
    exercises: [
      { prompt: 'Какая буква обычно передаёт звук «ш»?', options: ['š', 'č', 'ž'], answer: 'š', explain: 'Š соответствует «ш». Не путай её с č («ч») и ž («ж»).' },
      { prompt: 'Выбери правильное значение слова «člověk».', options: ['Человек', 'Чай', 'Вечер'], answer: 'Человек', explain: 'Člověk — человек.', wordLat: 'člověk' }
    ]
  },
  {
    id: 'v45-writing-3', path: 'writing', title: 'Читаем короткие фразы', minutes: 8,
    aim: 'Читать фразы целиком и находить знакомые элементы.',
    explanation: 'Не останавливайся на каждом слове. Сначала найди знакомые местоимения, глаголы и существительные, затем собери общий смысл.',
    rule: 'Удобная стратегия чтения: участник действия → действие → объект или обстоятельство.',
    examples: [
      { isv: 'Ja čitam knigu.', cy: 'Ја читам книгу.', ru: 'Я читаю книгу.' },
      { isv: 'To jest moj dom.', cy: 'То јест мој дом.', ru: 'Это мой дом.' },
      { isv: 'Dnes učim.', cy: 'Днес учим.', ru: 'Сегодня учусь.' }
    ],
    exercises: [
      { prompt: 'Что означает «Ja čitam knigu»?', options: ['Я читаю книгу', 'Я пишу письмо', 'Я иду домой'], answer: 'Я читаю книгу', explain: 'Ja — я; čitam — читаю; knigu — книгу.', wordLat: 'čitati' },
      { prompt: 'Как переводится «dnes»?', options: ['Сегодня', 'Вчера', 'Завтра'], answer: 'Сегодня', explain: 'Dnes означает «сегодня».', wordLat: 'dnes' }
    ]
  },
  {
    id: 'v45-dialogue-1', path: 'dialogue', title: 'Приветствие и вежливость', minutes: 8,
    aim: 'Начать и закончить короткий разговор.',
    explanation: 'На старте полезнее выучить готовые формулы общения. Произноси их целиком, а затем меняй отдельные части.',
    rule: 'Zdravo — нейтральное «привет». Hvala — «спасибо». Prosim используется в значениях «пожалуйста / прошу» в зависимости от контекста.',
    examples: [
      { isv: 'Zdravo! Kako se imaš?', cy: 'Здраво! Како се имаш?', ru: 'Привет! Как дела?' },
      { isv: 'Dobry den.', cy: 'Добры ден.', ru: 'Добрый день.' },
      { isv: 'Hvala, do svidanja!', cy: 'Хвала, до свиданја!', ru: 'Спасибо, до свидания!' }
    ],
    exercises: [
      { prompt: 'Что лучше сказать в ответ на помощь?', options: ['Hvala', 'Kuda', 'Včera'], answer: 'Hvala', explain: 'Hvala — спасибо.', wordLat: 'hvala' },
      { prompt: 'Какая фраза означает «до свидания»?', options: ['Do svidanja', 'Dobro jutro', 'Ja razuměju'], answer: 'Do svidanja', explain: 'Do svidanja — формула прощания.', wordLat: 'do svidanja' }
    ]
  },
  {
    id: 'v45-dialogue-2', path: 'dialogue', title: 'Знакомство и имя', minutes: 9,
    aim: 'Представиться и спросить имя собеседника.',
    explanation: 'Вопросы и ответы о себе — удобный способ потренировать местоимения и простые именные конструкции.',
    rule: 'Kako se zoveš? — «Как тебя зовут?». Moje ime jest… — «Моё имя…». После этой формулы добавь своё имя.',
    examples: [
      { isv: 'Kako se zoveš?', cy: 'Како се зовеш?', ru: 'Как тебя зовут?' },
      { isv: 'Moje ime jest Ana.', cy: 'Моје име јест Ана.', ru: 'Меня зовут Анна.' },
      { isv: 'Ja jesm iz Jakutska.', cy: 'Ја јесм из Якутска.', ru: 'Я из Якутска.' }
    ],
    exercises: [
      { prompt: 'Как спросить «Как тебя зовут?»', options: ['Kako se zoveš?', 'Koliko to stoji?', 'Kde jest apteka?'], answer: 'Kako se zoveš?', explain: 'Это вопрос об имени.', wordLat: 'ime' },
      { prompt: 'Выбери перевод «Ja jesm iz Jakutska».', options: ['Я из Якутска', 'Я живу в городе', 'Я учу язык'], answer: 'Я из Якутска', explain: 'Iz означает «из».', wordLat: 'iz' }
    ]
  },
  {
    id: 'v45-dialogue-3', path: 'dialogue', title: 'Если не понял собеседника', minutes: 8,
    aim: 'Переспросить, попросить говорить медленнее и сообщить, что не понял.',
    explanation: 'Хороший разговор — не тот, где ты никогда не ошибаешься, а тот, который умеешь поддержать. Научись сообщать о непонимании.',
    rule: 'Ja ne razuměju — «Я не понимаю». Govori pomalje, prosim — «Говори медленнее, пожалуйста».',
    examples: [
      { isv: 'Ja ne razuměju.', cy: 'Ја не разумěју.', ru: 'Я не понимаю.' },
      { isv: 'Možeš povtoriti?', cy: 'Можеш повторити?', ru: 'Можешь повторить?' },
      { isv: 'Govori pomalje, prosim.', cy: 'Говори помаље, просим.', ru: 'Говори медленнее, пожалуйста.' }
    ],
    exercises: [
      { prompt: 'Как сообщить «Я не понимаю»?', options: ['Ja ne razuměju', 'Ja hoču čaj', 'Ja vidim dom'], answer: 'Ja ne razuměju', explain: 'Ne ставится перед глаголом для отрицания.', wordLat: 'razuměti' },
      { prompt: 'Что значит «pomalje» в этой просьбе?', options: ['Медленнее', 'Громче', 'Завтра'], answer: 'Медленнее', explain: 'Pomalje — медленнее.' }
    ]
  },
  {
    id: 'v45-nouns-1', path: 'nouns', title: 'Род существительных', minutes: 10,
    aim: 'Распознавать три грамматических рода на знакомых примерах.',
    explanation: 'В межславянском, как и в большинстве славянских языков, есть мужской, женский и средний род. Род лучше запоминать вместе со словом и примером.',
    rule: 'Для первого знакомства: dom — мужской род; žena — женский; slovo — средний. Это ориентир для базовой лексики, а не правило определения рода по одной букве.',
    examples: [
      { isv: 'veliky dom', cy: 'велики дом', ru: 'большой дом' },
      { isv: 'dobra žena', cy: 'добра жена', ru: 'хорошая женщина' },
      { isv: 'novo slovo', cy: 'ново слово', ru: 'новое слово' }
    ],
    exercises: [
      { prompt: 'Какого рода слово «žena»?', options: ['Женского', 'Мужского', 'Среднего'], answer: 'Женского', explain: 'Žena — существительное женского рода.', wordLat: 'žena' },
      { prompt: 'Выбери существительное среднего рода.', options: ['slovo', 'dom', 'muž'], answer: 'slovo', explain: 'Slovo — средний род.', wordLat: 'slovo' }
    ]
  },
  {
    id: 'v45-nouns-2', path: 'nouns', title: 'Единственное и множественное число', minutes: 9,
    aim: 'Замечать разницу между одним предметом и несколькими.',
    explanation: 'Число показывает, говорим ли мы об одном объекте или о нескольких. Формы множественного числа лучше учить на примерах, так как окончания зависят от типа слова.',
    rule: 'Сначала распознавай смысл: jedna kniga — одна книга; dve knigy — две книги. Не переноси окончания русского языка механически.',
    examples: [
      { isv: 'jedna kniga', cy: 'једна книга', ru: 'одна книга' },
      { isv: 'dve knigy', cy: 'две книгы', ru: 'две книги' },
      { isv: 'mnogo slov', cy: 'много слов', ru: 'много слов' }
    ],
    exercises: [
      { prompt: 'Какое слово означает «много»?', options: ['mnogo', 'malo', 'dnes'], answer: 'mnogo', explain: 'Mnogo — много.', wordLat: 'mnogo' },
      { prompt: 'Что обозначает «jedna kniga»?', options: ['Одна книга', 'Две книги', 'Новая книга'], answer: 'Одна книга', explain: 'Jedna — одна; kniga — книга.', wordLat: 'kniga' }
    ]
  },
  {
    id: 'v45-nouns-3', path: 'nouns', title: 'Падежи: кто? что? кому? чего?', minutes: 11,
    aim: 'Понять, зачем меняется форма существительного.',
    explanation: 'Падеж показывает роль слова в предложении и связь с другими словами. В межславянском используются основные славянские падежные категории; здесь мы тренируем смысл, а не пытаемся выучить все окончания за раз.',
    rule: 'Сравни: kniga — книга (кто? что?); čitam knigu — читаю книгу (прямой объект); bez knigy — без книги. Учи форму вместе с управлением.',
    examples: [
      { isv: 'To jest kniga.', cy: 'То јест книга.', ru: 'Это книга.' },
      { isv: 'Ja čitam knigu.', cy: 'Ја читам книгу.', ru: 'Я читаю книгу.' },
      { isv: 'bez knigy', cy: 'без книгы', ru: 'без книги' }
    ],
    exercises: [
      { prompt: 'В какой фразе kniga является прямым объектом чтения?', options: ['Ja čitam knigu', 'To jest kniga', 'Moja kniga'], answer: 'Ja čitam knigu', explain: 'Knigu обозначает объект действия «читаю».', wordLat: 'kniga' },
      { prompt: 'Что означает предлог «bez»?', options: ['Без', 'С', 'Под'], answer: 'Без', explain: 'Bez требует форму родительного падежа.', wordLat: 'bez' }
    ]
  },
  {
    id: 'v45-verbs-1', path: 'verbs', title: 'Инфинитив и действие', minutes: 9,
    aim: 'Узнавать начальную форму глагола и использовать её в простом высказывании.',
    explanation: 'Инфинитив называет действие: učiti — учить, čitati — читать, govoriti — говорить. Начинай с него, затем учи частотные формы в готовых фразах.',
    rule: 'После hoču («хочу») можно поставить инфинитив: Ja hoču čitati — я хочу читать. Это удобная стартовая модель.',
    examples: [
      { isv: 'učiti jezyk', cy: 'учити језык', ru: 'учить язык' },
      { isv: 'Ja hoču čitati.', cy: 'Ја хочу читати.', ru: 'Я хочу читать.' },
      { isv: 'govoriti jasno', cy: 'говорити јасно', ru: 'говорить ясно' }
    ],
    exercises: [
      { prompt: 'Какой вариант является инфинитивом «читать»?', options: ['čitati', 'kniga', 'čaj'], answer: 'čitati', explain: 'Čitati — начальная форма глагола «читать».', wordLat: 'čitati' },
      { prompt: 'Что означает «Ja hoču čitati»?', options: ['Я хочу читать', 'Я читаю книгу', 'Я не понимаю'], answer: 'Я хочу читать', explain: 'Hoču — хочу; čitati — читать.', wordLat: 'hotěti' }
    ]
  },
  {
    id: 'v45-verbs-2', path: 'verbs', title: 'Настоящее время в фразах', minutes: 10,
    aim: 'Замечать, кто выполняет действие, и учить глаголы в контексте.',
    explanation: 'Формы настоящего времени зависят от глагольной модели и лица. Вместо одной универсальной схемы запоминай частотные формы в коротких предложениях.',
    rule: 'Сравни готовые модели из словаря и уроков: ja uču — я учу; ja znam — я знаю; ja razuměju — я понимаю. Проверяй форму вместе с инфинитивом.',
    examples: [
      { isv: 'Ja uču medžuslovjansky.', cy: 'Ја учу меджусловјански.', ru: 'Я учу межславянский.' },
      { isv: 'Ja znam to slovo.', cy: 'Ја знам то слово.', ru: 'Я знаю это слово.' },
      { isv: 'Ja razuměju.', cy: 'Ја разумěју.', ru: 'Я понимаю.' }
    ],
    exercises: [
      { prompt: 'Как сказать «Я знаю это слово»?', options: ['Ja znam to slovo', 'Ja ne znam dom', 'Ja hoču vody'], answer: 'Ja znam to slovo', explain: 'Znam — форма «я знаю»; slovo — слово.', wordLat: 'znati' },
      { prompt: 'Выбери перевод «Ja uču medžuslovjansky».', options: ['Я учу межславянский', 'Я преподаю русский', 'Я читаю книгу'], answer: 'Я учу межславянский', explain: 'Uču — учу; medžuslovjansky — межславянский.', wordLat: 'učiti' }
    ]
  },
  {
    id: 'v45-verbs-3', path: 'verbs', title: 'Отрицание, вопрос и вид', minutes: 10,
    aim: 'Строить отрицание, простой вопрос и замечать глагольный вид.',
    explanation: 'Короткие вопросы и отрицания нужны в каждом разговоре. Разницу между несовершенным и совершенным видом осваивай в контексте пар глаголов, а не по русским приставкам.',
    rule: 'Для отрицания поставь ne перед глаголом: Ja ne znam. Для вопроса используй вопросительное слово или частицу li: Znaš li?',
    examples: [
      { isv: 'Ja ne znam.', cy: 'Ја не знам.', ru: 'Я не знаю.' },
      { isv: 'Znaš li?', cy: 'Знаш ли?', ru: 'Знаешь ли?' },
      { isv: 'čitati / pročitati', cy: 'читати / прочитати', ru: 'читать / прочитать' }
    ],
    exercises: [
      { prompt: 'Где правильно поставлено отрицание?', options: ['Ja ne znam', 'Ne ja znam', 'Ja znam ne'], answer: 'Ja ne znam', explain: 'В этой базовой конструкции ne стоит перед глаголом.', wordLat: 'ne' },
      { prompt: 'Что обычно выражает пара «čitati / pročitati»?', options: ['Процесс и завершённое действие', 'Два времени суток', 'Единственное и множественное число'], answer: 'Процесс и завершённое действие', explain: 'Это учебный пример видового противопоставления.', wordLat: 'čitati' }
    ]
  },
  {
    id: 'v45-daily-1', path: 'daily', title: 'Время и распорядок', minutes: 8,
    aim: 'Рассказывать о простых действиях утром, днём и вечером.',
    explanation: 'Временные слова делают речь понятнее даже при небольшой грамматической базе. Начни с трёх опор: вчера, сегодня, завтра.',
    rule: 'Včera — вчера; dnes — сегодня; zajtra — завтра. Добавляй к ним знакомое действие.',
    examples: [
      { isv: 'Dnes učim.', cy: 'Днес учим.', ru: 'Сегодня учусь.' },
      { isv: 'Včera čital.', cy: 'Вчера читал.', ru: 'Вчера читал.' },
      { isv: 'Zajtra budu doma.', cy: 'Зајтра буду дома.', ru: 'Завтра буду дома.' }
    ],
    exercises: [
      { prompt: 'Как переводится «zajtra»?', options: ['Завтра', 'Сегодня', 'Вчера'], answer: 'Завтра', explain: 'Zajtra — завтра.', wordLat: 'zajtra' },
      { prompt: 'Выбери слово «вчера».', options: ['včera', 'dnes', 'jutro'], answer: 'včera', explain: 'Včera — вчера.', wordLat: 'včera' }
    ]
  },
  {
    id: 'v45-daily-2', path: 'daily', title: 'Город и направление', minutes: 9,
    aim: 'Задать вопрос о месте и направлении.',
    explanation: 'В городе важно различать «где?» и «куда?». Сам вопрос часто помогает получить нужную информацию, даже если ты пока не знаешь всех названий.',
    rule: 'Kde — где; kuda — куда; iz — из. Учи вопрос вместе с коротким ответом.',
    examples: [
      { isv: 'Kde jest apteka?', cy: 'Где јест аптека?', ru: 'Где аптека?' },
      { isv: 'Kuda idete?', cy: 'Куда идете?', ru: 'Куда вы идёте?' },
      { isv: 'Ja jesm iz Jakutska.', cy: 'Ја јесм из Якутска.', ru: 'Я из Якутска.' }
    ],
    exercises: [
      { prompt: 'Какое слово спрашивает о месте «где»?', options: ['kde', 'kuda', 'kogda'], answer: 'kde', explain: 'Kde спрашивает о месте: «где?»', wordLat: 'kde' },
      { prompt: 'Что означает «kuda»?', options: ['Куда', 'Откуда', 'Когда'], answer: 'Куда', explain: 'Kuda — куда.', wordLat: 'kuda' }
    ]
  },
  {
    id: 'v45-daily-3', path: 'daily', title: 'Покупки и просьбы', minutes: 9,
    aim: 'Спросить цену, попросить товар и поблагодарить.',
    explanation: 'Для простых покупок достаточно коротких шаблонов. Старайся произносить просьбу целиком, а название товара заменять по ситуации.',
    rule: 'Koliko to stoji? — Сколько это стоит? Prosim — пожалуйста. Hvala — спасибо.',
    examples: [
      { isv: 'Koliko to stoji?', cy: 'Колико то стоји?', ru: 'Сколько это стоит?' },
      { isv: 'Vodu, prosim.', cy: 'Воду, просим.', ru: 'Воды, пожалуйста.' },
      { isv: 'Račun, prosim.', cy: 'Рачун, просим.', ru: 'Счёт, пожалуйста.' }
    ],
    exercises: [
      { prompt: 'Как спросить цену?', options: ['Koliko to stoji?', 'Kako se zoveš?', 'Kde živiš?'], answer: 'Koliko to stoji?', explain: 'Koliko — сколько; stoji — стоит.', wordLat: 'koliko' },
      { prompt: 'Как вежливо попросить счёт?', options: ['Račun, prosim', 'Do svidanja', 'Včera, hvala'], answer: 'Račun, prosim', explain: 'Račun — счёт; prosim — пожалуйста.', wordLat: 'račun' }
    ]
  },
  {
    id: 'v45-fluency-1', path: 'fluency', title: 'Связываем предложения', minutes: 10,
    aim: 'Связать несколько простых мыслей.',
    explanation: 'Когда отдельные фразы уже знакомы, добавляй союзы и наречия. Не усложняй предложение, пока его можно сказать короче.',
    rule: 'I — и; a — а; no — но; zato — поэтому. Начни с двух коротких предложений.',
    examples: [
      { isv: 'Ja uču, a ty čitaš.', cy: 'Ја учу, а ты читаш.', ru: 'Я учусь, а ты читаешь.' },
      { isv: 'To jest malo, no dobro.', cy: 'То јест мало, но добро.', ru: 'Это мало, но хорошо.' },
      { isv: 'Ja uču, zato razuměju više.', cy: 'Ја учу, зато разумěју више.', ru: 'Я учусь, поэтому понимаю больше.' }
    ],
    exercises: [
      { prompt: 'Какое слово означает «но»?', options: ['no', 'i', 'zato'], answer: 'no', explain: 'No означает «но» и противопоставляет две части высказывания.', wordLat: 'no' },
      { prompt: 'Как перевести «i» в роли союза?', options: ['И', 'Но', 'Потому что'], answer: 'И', explain: 'I — союз «и».', wordLat: 'i' }
    ]
  },
  {
    id: 'v45-fluency-2', path: 'fluency', title: 'Читаем короткий диалог', minutes: 10,
    aim: 'Понять содержание короткого разговора по знакомым словам.',
    explanation: 'Сначала прочитай диалог целиком. Затем выдели знакомые слова: приветствие, имя, место, просьба и благодарность.',
    rule: 'Необязательно понимать каждую форму сразу. Используй контекст и словарь, а неизвестное слово помечай для повторения.',
    examples: [
      { isv: 'A: Zdravo! Kako se zoveš?', cy: 'А: Здраво! Како се зовеш?', ru: 'А: Привет! Как тебя зовут?' },
      { isv: 'B: Moje ime jest Mira. Ja jesm iz Jakutska.', cy: 'Б: Моје име јест Мира. Ја јесм из Якутска.', ru: 'Б: Меня зовут Мира. Я из Якутска.' },
      { isv: 'A: Zdravo, Mira. Hvala!', cy: 'А: Здраво, Мира. Хвала!', ru: 'А: Привет, Мира. Спасибо!' }
    ],
    exercises: [
      { prompt: 'Откуда человек в диалоге?', options: ['Из Якутска', 'Из Праги', 'Из Белграда'], answer: 'Из Якутска', explain: 'В ответе есть фраза «Ja jesm iz Jakutska».', wordLat: 'iz' },
      { prompt: 'Как зовут собеседницу?', options: ['Мира', 'Анна', 'Ева'], answer: 'Мира', explain: 'Она представляется: Moje ime jest Mira.', wordLat: 'ime' }
    ]
  },
  {
    id: 'v45-fluency-3', path: 'fluency', title: 'Итоговая практика: рассказ о себе', minutes: 12,
    aim: 'Собрать короткое представление о себе из знакомых конструкций.',
    explanation: 'Теперь объедини приветствие, имя, происхождение и учебную цель. Говори короткими фразами, делай паузы и при необходимости переспрашивай.',
    rule: 'Шаблон: Zdravo! Moje ime jest… Ja jesm iz… Ja uču medžuslovjansky jezyk. Hvala!',
    examples: [
      { isv: 'Zdravo! Moje ime jest…', cy: 'Здраво! Моје име јест…', ru: 'Привет! Меня зовут…' },
      { isv: 'Ja jesm iz…', cy: 'Ја јесм из…', ru: 'Я из…' },
      { isv: 'Ja uču medžuslovjansky jezyk.', cy: 'Ја учу меджусловјански језык.', ru: 'Я учу межславянский язык.' }
    ],
    exercises: [
      { prompt: 'Какая последовательность лучше подходит для короткого знакомства?', options: ['Приветствие → имя → откуда ты → цель', 'Цена → погода → падежи → прощание', 'Глагол → число → магазин → вчера'], answer: 'Приветствие → имя → откуда ты → цель', explain: 'Такой порядок даёт собеседнику основные сведения о тебе.' },
      { prompt: 'Как сказать «Я учу межславянский язык»?', options: ['Ja uču medžuslovjansky jezyk', 'Ja ne znam dom', 'Kuda idete?'], answer: 'Ja uču medžuslovjansky jezyk', explain: 'Это основная фраза твоего учебного маршрута.', wordLat: 'učiti' }
    ]
  }
];

export const V45_UNIT_INDEX = Object.fromEntries(V45_UNITS.map((unit) => [unit.id, unit]));

export function normalizeAcademySearch(value) {
  return String(value ?? '')
    .toLocaleLowerCase('ru')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ъь]/g, '')
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9ј]/gi, '');
}

export function searchAcademyWords(words, query = '', partOfSpeech = 'all', limit = 100) {
  const needle = normalizeAcademySearch(query);
  const max = Math.max(1, Math.min(500, Number.isInteger(limit) ? limit : 100));
  return words.filter((word) => {
    const pos = String(word.pos ?? word.part_of_speech ?? '').toLocaleLowerCase('ru');
    if (partOfSpeech !== 'all' && pos !== partOfSpeech) return false;
    const haystack = normalizeAcademySearch([
      word.lat, word.cy, word.ru, word.example, word.exampleRu,
      word.latin, word.cyrillic, word.russian, word.example_isv, word.example_ru,
      ...(Array.isArray(word.forms) ? word.forms : [])
    ].join(' '));
    return !needle || haystack.includes(needle);
  }).slice(0, max);
}

export function buildReviewQueue(words, wordStats = {}, now = Date.now(), limit = 12) {
  const cap = Math.max(1, Math.min(50, Number.isInteger(limit) ? limit : 12));
  const known = words.filter((word) => wordStats[word.id] && Number(wordStats[word.id].seen) > 0);
  const due = known.filter((word) => Number(wordStats[word.id].due ?? 0) <= now)
    .sort((a, b) => Number(wordStats[a.id].due ?? 0) - Number(wordStats[b.id].due ?? 0)
      || Number(wordStats[a.id].level ?? 0) - Number(wordStats[b.id].level ?? 0));
  const selected = due.slice(0, cap);
  if (selected.length >= cap) return selected;
  const seen = new Set(selected.map((word) => word.id));
  const weak = known.filter((word) => !seen.has(word.id))
    .sort((a, b) => Number(wordStats[a.id].level ?? 0) - Number(wordStats[b.id].level ?? 0)
      || Number(wordStats[a.id].due ?? 0) - Number(wordStats[b.id].due ?? 0));
  for (const word of weak) {
    if (selected.length >= cap) break;
    selected.push(word);
  }
  if (selected.length === 0) return words.slice(0, cap);
  return selected;
}

export function summarizeV45Progress(state = {}) {
  const completed = new Set(Array.isArray(state.v45?.completed) ? state.v45.completed : []);
  const scores = state.v45?.scores && typeof state.v45.scores === 'object' ? state.v45.scores : {};
  const values = Object.values(scores).filter((value) => Number.isFinite(value));
  return {
    completed: V45_UNITS.filter((unit) => completed.has(unit.id)).length,
    total: V45_UNITS.length,
    averageScore: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0
  };
}
