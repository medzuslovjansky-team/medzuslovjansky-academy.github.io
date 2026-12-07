import { normalizeProgressState } from './lib/progress-state.js';
import { buildSlovoAiPayload } from './lib/v4-ai.js';
import { renderTutorMarkdown } from './lib/tutor-format.js';
import { accountPresentation } from './lib/auth-session.js';

'use strict';
// Собственные SVG-иконки приложения — без системных эмодзи и внешних библиотек.
const ICONS={
 pen:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4z"/><path d="m14.8 5.7 3.5 3.5"/></svg>',
 copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
 logo:'<svg viewBox="0 0 48 48" fill="none"><path d="M8 34V14l10 12 6-8 6 8 10-12v20" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 39h32" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>',
 book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8M8 10h6"/></svg>',
 search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>',
 translate:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h11M9.5 3v2m-3 0c.5 4 2.6 6.7 6.5 8M14 5c-.6 3.2-3.4 7-7.5 9"/><path d="m14 21 4-10 4 10m-6.5-3h5"/></svg>',
 mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v4m-4 0h8"/></svg>',
 spark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>',
 chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4m0 16h17"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect x="13" y="8" width="3" height="9" rx="1"/><rect x="19" y="5" width="2" height="12" rx="1"/></svg>',
 cloud:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4 4 0 1 1 .6-7.95A5.5 5.5 0 0 1 18 11a3.5 3.5 0 0 1-.5 7H7Z"/></svg>',
 github:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.1c-3.1.68-3.76-1.32-3.76-1.32-.5-1.29-1.23-1.63-1.23-1.63-1.01-.7.08-.69.08-.69 1.12.08 1.71 1.15 1.71 1.15 1 1.71 2.62 1.21 3.26.92.1-.72.39-1.21.71-1.49-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.15a10.6 10.6 0 0 1 5.55 0c2.11-1.45 3.05-1.15 3.05-1.15.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3 0 4.29-2.62 5.24-5.11 5.51.4.35.76 1.03.76 2.08v3.08c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9z"/></svg>',
 flame:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22c4.5 0 7-3.2 7-7 0-3.4-2.2-5.5-4-7.5-.2 2-1.1 3.2-2.3 4.1C12.8 7.5 11.5 4.7 8.5 2 8.8 7.1 5 9.5 5 15c0 4 2.7 7 7 7Z"/><path d="M12 22c-1.7 0-2.8-1.3-2.8-3.1 0-1.4.9-2.4 1.8-3.5.2 1.2.8 1.8 1.3 2.2.5-.8.8-1.4.8-2.6 1.1 1.2 1.7 2.4 1.7 3.8 0 1.9-1 3.2-2.8 3.2Z"/></svg>',
 star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 2.5 2.9 6 6.6 1-4.8 4.7 1.1 6.6-5.8-3.1-5.8 3.1 1.1-6.6-4.8-4.7 6.6-1z"/></svg>',
 leaf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 3.5C10 3.5 4 7 4 13c0 3.5 2.4 6 5.8 6 6.2 0 9.4-7 10.7-15.5Z"/><path d="M3 22c3-5 7-8 13-11"/></svg>',
 clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>',
 play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.8c0-1.1 1.2-1.8 2.2-1.2l11 6.4a2.3 2.3 0 0 1 0 4L9.2 20.4C8.2 21 7 20.3 7 19.2z"/></svg>',
 sound:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9a5 5 0 0 1 0 6m2.5-9a9 9 0 0 1 0 12"/></svg>',
 arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
 bookopen:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6C9 3.5 5.5 3 3 4v15c3-.9 6-.4 9 2 3-2.4 6-2.9 9-2V4c-2.5-1-6-.5-9 2Z"/><path d="M12 6v15"/></svg>',
 close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
 download:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/></svg>',
 mic2:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v18M8 7v10m8-10v10M4 10v4m16-4v4"/></svg>'
};
function icon(name){return ICONS[name]||''}
document.getElementById('brandIcon').innerHTML=icon('logo');
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon));

// Небольшой учебный словарь. Это стартовый локальный слой, а не замена полного академического словаря.
const RAW_WORDS=[
['dobry','добры','хороший','прилагательное','dobry den','добрый день'],['dobro','добро','хорошо; добро','наречие','Vse jest dobro.','Всё хорошо.'],['zly','злы','плохой; злой','прилагательное','zly den','плохой день'],['veliky','велики','большой; великий','прилагательное','veliky dom','большой дом'],['maly','малы','маленький','прилагательное','maly kot','маленький кот'],
['to','то','это; то','местоимение','To jest kniga.','Это книга.'],['ja','ја','я','местоимение','Ja uču medžuslovjansky.','Я учу межславянский.'],['ty','ты','ты','местоимение','Ty govoriš?','Ты говоришь?'],['on','он','он','местоимение','On čita.','Он читает.'],['ona','она','она','местоимение','Ona piše.','Она пишет.'],['my','мы','мы','местоимение','My učimo sę.','Мы учимся.'],['vy','вы','вы','местоимение','Vy razuměte?','Вы понимаете?'],['oni','они','они','местоимение','Oni govorę.','Они говорят.'],['se','се','себя; -ся','местоимение','učiti sę','учиться'],['moj','мой','мой','местоимение','moj dom','мой дом'],['tvoj','твой','твой','местоимение','tvoj prijatelj','твой друг'],['naš','наш','наш','местоимение','naš jezyk','наш язык'],['vas','вас','ваш; вас','местоимение','vaš dom','ваш дом'],
['člověk','чловек','человек','существительное','dobry člověk','хороший человек'],['muž','муж','мужчина; муж','существительное','toj muž','этот мужчина'],['žena','жена','женщина; жена','существительное','ta žena','эта женщина'],['dete','дете','ребёнок','существительное','veselo dětę','весёлый ребёнок'],['prijatelj','пријатељ','друг','существительное','moj prijatelj','мой друг'],['familija','фамилија','семья','существительное','moja familija','моя семья'],['mati','мати','мать','существительное','moja mati','моя мать'],['otec','отец','отец','существительное','moj otec','мой отец'],['brat','брат','брат','существительное','moj brat','мой брат'],['sestra','сестра','сестра','существительное','moja sestra','моя сестра'],
['dom','дом','дом','существительное','moj dom','мой дом'],['grad','град','город','существительное','veliky grad','большой город'],['selo','село','село; деревня','существительное','malo selo','маленькая деревня'],['ulica','улица','улица','существительное','ta ulica','эта улица'],['komnata','комната','комната','существительное','moja komnata','моя комната'],['vrata','врата','дверь; ворота','существительное','otvori vrata','открой дверь'],['okno','окно','окно','существительное','otvoreno okno','открытое окно'],['stol','стол','стол','существительное','kniga na stole','книга на столе'],['stolica','столица','стул','существительное','sědi na stolici','сядь на стул'],['kniga','книга','книга','существительное','čitam knigu','читаю книгу'],['slovo','слово','слово','существительное','novo slovo','новое слово'],['jezyk','језык','язык','существительное','medžuslovjansky jezyk','межславянский язык'],['pismo','писмо','письмо; письменность','существительное','pismo i govor','письмо и речь'],['ime','име','имя','существительное','Moje ime jest Ana.','Меня зовут Анна.'],
['voda','вода','вода','существительное','pijem vodu','пью воду'],['hleb','хлеб','хлеб','существительное','svěži hleb','свежий хлеб'],['mlěko','млеко','молоко','существительное','toplo mlěko','тёплое молоко'],['kava','кава','кофе','существительное','piju kavu','пью кофе'],['čaj','чај','чай','существительное','čaj s medom','чай с мёдом'],['jabloko','јаблоко','яблоко','существительное','červeno jabloko','красное яблоко'],['meso','месо','мясо','существительное','jesti meso','есть мясо'],['ryba','рыба','рыба','существительное','svěža ryba','свежая рыба'],['sir','сир','сыр','существительное','tvrdy sir','твёрдый сыр'],['sol','сол','соль','существительное','malo soli','мало соли'],
['den','ден','день','существительное','dobry den','добрый день'],['noč','ноч','ночь','существительное','dobra noč','доброй ночи'],['jutro','јутро','утро; завтра','существительное/наречие','do jutra','до завтра'],['večer','вечер','вечер','существительное','dobry večer','добрый вечер'],['čas','час','время; час','существительное','koliko časa?','сколько времени?'],['dnes','днес','сегодня','наречие','dnes učim','сегодня учусь'],['včera','вчера','вчера','наречие','včera čital','вчера читал'],['zajtra','зајтра','завтра','наречие','zajtra pojdu','завтра пойду'],['zima','зима','зима','существительное','hladna zima','холодная зима'],['lěto','лето','лето','существительное','toplo lěto','тёплое лето'],['vesna','весна','весна','существительное','ranna vesna','ранняя весна'],['jesen','јесен','осень','существительное','dolga jesen','долгая осень'],
['učiti','учити','учить','глагол','učiti jezyk','учить язык'],['učiti sę','учити се','учиться','глагол','Ja uču sę.','Я учусь.'],['govoriti','говорити','говорить','глагол','govoriti jasno','говорить ясно'],['razuměti','разумети','понимать','глагол','Ja razuměju.','Я понимаю.'],['znati','знати','знать; уметь','глагол','Ja znam slovo.','Я знаю слово.'],['čuti','чути','слышать','глагол','Čuju te.','Я слышу тебя.'],['slušati','слушати','слушать','глагол','slušati govor','слушать речь'],['čitati','читати','читать','глагол','čitam knigu','читаю книгу'],['pisati','писати','писать','глагол','pisati pismo','писать письмо'],['govor','говор','речь','существительное','medžuslovjanski govor','межславянская речь'],['jesti','јести','есть, кушать','глагол','jesti hleb','есть хлеб'],['piti','пити','пить','глагол','piti vodu','пить воду'],['hotěti','хотети','хотеть','глагол','Ja hoču čaj.','Я хочу чай.'],['mogti','могти','мочь','глагол','Mogu pomoći.','Могу помочь.'],['dělati','делати','делать','глагол','Što ty dělaješ?','Что ты делаешь?'],['rabotati','работати','работать','глагол','rabotati doma','работать дома'],['spati','спати','спать','глагол','hoču spati','хочу спать'],['ljubiti','љубити','любить','глагол','ljubim te','я люблю тебя'],['dati','дати','дать','глагол','dajte mi vodu','дайте мне воды'],['viděti','видети','видеть','глагол','vidim dom','вижу дом'],['iti','ити','идти','глагол','iti v grad','идти в город'],['hoditi','ходити','ходить','глагол','hoditi pěškom','ходить пешком'],['prěkladati','прекладати','переводить','глагол','prěkladati slova','переводить слова'],
['jest','јест','есть; является','глагол','To jest kniga.','Это книга.'],['byti','быти','быть','глагол','Ja hoču byti tamo.','Я хочу быть там.'],['iměti','имети','иметь','глагол','iměti čas','иметь время'],['budu','буду','буду','глагол','Ja budu doma.','Я буду дома.'],['ne','не','не','частица','Ja ne znam.','Я не знаю.'],['da','да','да; чтобы','частица','Da, razuměju.','Да, понимаю.'],['li','ли','ли','частица','Znaš li?','Знаешь ли?'],['i','и','и','союз','ty i ja','ты и я'],['a','а','а; но','союз','Ja, a ty?','Я, а ты?'],['ili','или','или','союз','čaj ili kava','чай или кофе'],['no','но','но','союз','maly, no dobry','маленький, но хороший'],['zato','зато','поэтому','союз/наречие','zato učim','поэтому учусь'],['tako','тако','так','наречие','tako dobro','так хорошо'],['tuto','туто','здесь','наречие','Ja jesm tuto.','Я здесь.'],['tam','там','там','наречие','On jest tam.','Он там.'],['kde','где','где','наречие','Kde jest dom?','Где дом?'],['kuda','куда','куда','наречие','Kuda idete?','Куда вы идёте?'],['kto','кто','кто','местоимение','Kto jest to?','Кто это?'],['čto','что','что','местоимение','Čto ty hočeš?','Что ты хочешь?'],['kako','како','как','наречие','Kako se zoveš?','Как тебя зовут?'],['koliko','колико','сколько','наречие','Koliko to stoji?','Сколько это стоит?'],['kogda','когда','когда','наречие','Kogda?','Когда?'],['zašto','зашто','почему','наречие','Zašto ne?','Почему нет?'],['někde','његде','где-то','наречие','někde','где-нибудь'],
['hvala','хвала','спасибо','междометие','Hvala za pomoć!','Спасибо за помощь!'],['pozdrav','поздрав','приветствие','существительное','toply pozdrav','тёплое приветствие'],['zdravo','здраво','здравствуй; здорово','междометие','Zdravo, prijatelju!','Здравствуй, друг!'],['do svidanja','до свиданја','до свидания','выражение','Do svidanja!','До свидания!'],['prosim','просим','пожалуйста; прошу','междометие','Prosim, pomozi.','Пожалуйста, помоги.'],['izvinite','извините','извините','междометие','Izvinite, kde jest...?','Извините, где...?'],['oprosti','опрости','прости','междометие','Oprosti mene.','Прости меня.'],['da, dobro','да, добро','да, хорошо','выражение','Da, dobro.','Да, хорошо.'],['pomoc','помоц','помощь','существительное','potrěbujem pomoć','мне нужна помощь'],['pomoći','помоћи','помочь','глагол','Možeš mi pomoći?','Можешь мне помочь?'],['prěd','пред','перед; до','предлог','prěd domom','перед домом'],['v','в','в','предлог','v gradu','в городе'],['na','на','на','предлог','na stole','на столе'],['s','с','с','предлог','s prijateljem','с другом'],['bez','без','без','предлог','bez vody','без воды'],['do','до','до','предлог','do jutra','до завтра'],['od','од','от','предлог','od mene','от меня'],['za','за','за; для','предлог','za tebe','для тебя'],['k','к','к','предлог','k domu','к дому'],['pod','под','под','предлог','pod stolom','под столом'],['nad','над','над','предлог','nad gradom','над городом'],
['ruka','рука','рука','существительное','moja ruka','моя рука'],['glava','глава','голова','существительное','boli me glava','у меня болит голова'],['oko','око','глаз','существительное','modro oko','голубой глаз'],['srce','срце','сердце','существительное','dobro srce','доброе сердце'],['zdravje','здравје','здоровье','существительное','zdravje jest važno','здоровье важно'],['bolěti','болети','болеть','глагол','glava boli','голова болит'],['lěkar','лекар','врач','существительное','gdě jest lěkar?','где врач?'],['pogoda','погода','погода','существительное','kakva jest pogoda?','какая погода?'],['slunce','слунце','солнце','существительное','jasno slunce','яркое солнце'],['měsec','месец','месяц; луна','существительное','novy měsec','новый месяц'],['hvězda','хвезда','звезда','существительное','daleka hvězda','далёкая звезда'],['more','море','море','существительное','modro more','синее море'],['rěka','река','река','существительное','široka rěka','широкая река'],['gora','гора','гора','существительное','vysoka gora','высокая гора'],['les','лес','лес','существительное','gusty les','густой лес'],['put','пут','путь','существительное','dobry put','хороший путь'],['most','мост','мост','существительное','stary most','старый мост'],['avto','авто','машина; автомобиль','существительное','moje avto','моя машина'],['voz','воз','поезд; транспорт','существительное','brzy voz','быстрый транспорт'],['novy','новы','новый','прилагательное','novy den','новый день'],['stary','стары','старый','прилагательное','stary grad','старый город'],['mlady','млады','молодой','прилагательное','mlady člověk','молодой человек'],['brzy','брзы','быстрый; скоро','прилагательное/наречие','brzy odgovor','быстрый ответ'],['spokojny','спокојны','спокойный','прилагательное','spokojny den','спокойный день'],['važno','важно','важно','наречие','To jest važno.','Это важно.'],['mnogo','много','много','наречие','mnogo slov','много слов'],['malo','мало','мало','наречие','malo časa','мало времени'],['vse','все','всё; все','местоимение','vse jest dobro','всё хорошо'],['něšto','њешто','что-то','местоимение','něšto novo','что-то новое'],['ničto','ничто','ничто','местоимение','ničto ne znam','ничего не знаю'],['segda','сегда','всегда','наречие','segda skupaj','всегда вместе'],['često','често','часто','наречие','često čitam','часто читаю'],['redko','редко','редко','наречие','redko govorim','редко говорю'],['sam','сам','сам','местоимение','ja sam','я сам'],['drugy','другы','другой','прилагательное','drugy den','другой день'],['jedin','једин','один','числительное','jedin den','один день'],['dva','два','два','числительное','dva slova','два слова'],['tri','три','три','числительное','tri dni','три дня'],['četyri','четыри','четыре','числительное','četyri knigi','четыре книги'],['pet','пет','пять','числительное','pet minut','пять минут']
];
// Несколько опечаткоустойчивых вариантов добавлены как формы, не как самостоятельные переводы.
const WORDS=RAW_WORDS.map((r,i)=>({id:i,lat:r[0],cy:r[1],ru:r[2],pos:r[3],example:r[4],exampleRu:r[5]}));
let REMOTE_WORDS=[];
function getDictionaryWords(){return WORDS.concat(REMOTE_WORDS)}
function exactDictionaryKey(value){return String(value??'').normalize('NFC').trim().toLocaleLowerCase('ru')}
async function refreshApprovedDictionary(){
 try{
  const data=await window.medzuCloud?.loadApprovedDictionary?.();
  if(!data)return;
  let illustrationRows=[];
  try{
   const illustrations=await window.medzuCloud?.loadDictionaryIllustrations?.();
   illustrationRows=Array.isArray(illustrations?.illustrations)?illustrations.illustrations:[];
  }catch(error){console.warn('Dictionary illustration sync unavailable:',error)}
  const illustrationMap=new Map(illustrationRows.map(row=>[exactDictionaryKey(row.word_key||row.word_latin),row]));
  const overrides=Array.isArray(data.overrides)?data.overrides:[];
  const overrideMap=new Map(overrides.map(row=>[exactDictionaryKey(row.target_latin),row]));
  const approved=Array.isArray(data.entries)?data.entries:[];
  const entryMap=new Map(approved.map(row=>[exactDictionaryKey(row.latin),row]));
  const staticKeys=new Set(WORDS.map(word=>exactDictionaryKey(word.targetLatin||word.lat)));
  for(const word of WORDS){
   const key=exactDictionaryKey(word.targetLatin||word.lat);
   const entry=entryMap.get(key);
   const override=overrideMap.get(key);
   if(override){
    word.targetLatin=override.target_latin;
    Object.assign(word,{lat:override.latin,cy:override.cyrillic,ru:override.russian,pos:override.part_of_speech,example:override.example_isv,exampleRu:override.example_ru});
   }
   if(entry)word.dbId=Number(entry.id);
   const illustration=illustrationMap.get(exactDictionaryKey(word.targetLatin||word.lat));
   word.imageUrl=String(illustration?.illustration_url||entry?.illustration_url||'');
   word.imagePrompt=String(illustration?.illustration_prompt||entry?.illustration_prompt||'');
  }
  REMOTE_WORDS=approved
   .filter(row=>row&&Number.isSafeInteger(Number(row.id))&&row.source_status!=='deprecated')
   .filter(row=>!staticKeys.has(exactDictionaryKey(row.latin)))
   .map(row=>{
    const override=overrideMap.get(exactDictionaryKey(row.latin));
    const illustration=illustrationMap.get(exactDictionaryKey(row.latin));
    return {id:-Math.abs(Number(row.id)),dbId:Number(row.id),targetLatin:row.latin,
     lat:String(override?.latin||row.latin||''),cy:String(override?.cyrillic||row.cyrillic||''),
     ru:String(override?.russian||row.russian||''),pos:String(override?.part_of_speech||row.part_of_speech||''),
     example:String(override?.example_isv||row.example_isv||''),exampleRu:String(override?.example_ru||row.example_ru||''),
     imageUrl:String(illustration?.illustration_url||row.illustration_url||''),imagePrompt:String(illustration?.illustration_prompt||row.illustration_prompt||'')};
   });
  if(currentView==='dictionary'||currentView==='tutor')render();
 }catch(error){console.warn('Approved dictionary sync unavailable:',error)}
}
const EXTRA_FORMS={
 'ja':['я'],'ty':['ты'],'dom':['дома','дому','домом','доме'],'kniga':['книгу','книги','книгой'],'voda':['воду','воды','водой'],'prijatelj':['друга','другу','другом'],'žena':['жену','женщину','женщины'],'muž':['мужа','мужчину'],'hleb':['хлеба','хлебом'],'den':['дня','днём','день'],'slovo':['слова','словом'],'grad':['города','городе','городом'],'učiti':['учу','учишь','учит','учим','учат'],'govoriti':['говорю','говоришь','говорит','говорим','говорят'],'razuměti':['понимаю','понимаешь','понимает','понял','поняла'],'znati':['знаю','знаешь','знает','знаем'],'jesti':['ем','ешь','ест'],'piti':['пью','пьёшь','пьёт'],'hotěti':['хочу','хочешь','хочет'],'dělati':['делаю','делаешь','делает'],'byti':['быть','буду','будешь','есть'],'jest':['есть','это'],'hvala':['благодарю','благодарность'],'včera':['вчера'],'zajtra':['завтра'],'zdravo':['здравствуйте','здравствуй','привет']
};
const PHRASES=[
{ru:'привет',lat:'Zdravo!',cy:'Здраво!',note:'Неформальное приветствие.'},
{ru:'добрый день',lat:'Dobry den!',cy:'Добры ден!',note:'Нейтральное приветствие.'},
{ru:'доброе утро',lat:'Dobro jutro!',cy:'Добро јутро!',note:'Утреннее приветствие.'},
{ru:'добрый вечер',lat:'Dobry večer!',cy:'Добры вечер!',note:'Вечернее приветствие.'},
{ru:'доброй ночи',lat:'Dobra noč!',cy:'Добра ноч!',note:'Пожелание спокойной ночи.'},
{ru:'до свидания',lat:'Do svidanja!',cy:'До свиданја!',note:'Прощание.'},
{ru:'спасибо',lat:'Hvala!',cy:'Хвала!',note:'Благодарность.'},
{ru:'большое спасибо',lat:'Veliko hvala!',cy:'Велико хвала!',note:'Усиленная благодарность.'},
{ru:'пожалуйста',lat:'Prosim.',cy:'Просим.',note:'Вежливая просьба или ответ на благодарность.'},
{ru:'извините',lat:'Izvinite.',cy:'Извините.',note:'Вежливое обращение.'},
{ru:'как дела',lat:'Kako se imaš?',cy:'Како се имаш?',note:'Неформальный вопрос о самочувствии.'},
{ru:'как тебя зовут',lat:'Kako se zoveš?',cy:'Како се зовеш?',note:'Вопрос об имени.'},
{ru:'меня зовут',lat:'Moje ime jest',cy:'Моје име јест',note:'Дословно: «моё имя есть…» — добавь имя.'},
{ru:'я не понимаю',lat:'Ja ne razuměju.',cy:'Ја не разумеју.',note:'Полезная фраза для общения.'},
{ru:'я понимаю',lat:'Ja razuměju.',cy:'Ја разумеју.',note:'Я понимаю.'},
{ru:'я говорю по-русски',lat:'Ja govorim po-rusky.',cy:'Ја говорим по-руски.',note:'Уточнение языка общения.'},
{ru:'где находится',lat:'Gdě jest',cy:'Где јест',note:'Добавь название места.'},
{ru:'сколько это стоит',lat:'Koliko to stoji?',cy:'Колико то стоји?',note:'Вопрос о цене.'},
{ru:'я хочу воду',lat:'Ja hoču vodu.',cy:'Ја хочу воду.',note:'Пример простого желания.'},
{ru:'помогите мне',lat:'Pomožite mi!',cy:'Поможите ми!',note:'Просьба о помощи.'},
{ru:'да',lat:'Da.',cy:'Да.',note:'Подтверждение.'},{ru:'нет',lat:'Ne.',cy:'Не.',note:'Отрицание.'}
];
const LESSONS=[
['Звуки и две письменности','Освой базовые буквы, диграфы и принцип чтения.','Алфавит · произношение',['dobry','slovo','jezyk','člověk','zima']],
['Знакомство и приветствия','Представься, поприветствуй собеседника и попрощайся.','Фразы · вежливость',['zdravo','hvala','prosim','ime','prijatelj']],
['Кто я? Местоимения','Научись говорить о себе, собеседнике и других людях.','Местоимения',['ja','ty','on','ona','my','vy','oni']],
['Быть, есть, не есть','Построй первые короткие предложения и отрицания.','Связка · отрицание',['jest','byti','ne','da','to']],
['Действия каждый день','Первые глаголы и фразы о том, что ты делаешь.','Глаголы · настоящее время',['učiti','govoriti','čitati','pisati','dělati']],
['Вопросы и ответы','Задавай вопросы: кто, что, где, как и почему.','Вопросительные слова',['kto','čto','kde','kako','zašto']],
['Закрепление: основы','Собери приветствие, знакомство и простой диалог.','Повторение · аудирование',['dobry','zdravo','hvala','ja','govoriti']],
['Мой дом и вещи','Назови помещение, предметы и то, что вокруг тебя.','Лексика · существительные',['dom','komnata','vrata','okno','stol','kniga']],
['Род и число существительных','Познакомься с тремя родами и множественным числом.','Грамматика · род и число',['muž','žena','dete','slovo','grad']],
['Люди и отношения','Расскажи о семье, друзьях и близких.','Лексика · люди',['familija','mati','otec','brat','sestra','prijatelj']],
['Прилагательные','Описывай людей, предметы и места.','Согласование · описание',['dobry','zly','veliky','maly','novy','stary']],
['Еда и напитки','Закажи напиток, попроси еду и назови продукты.','Лексика · еда',['voda','hleb','mlěko','kava','čaj','jabloko']],
['Объект действия','Разберись, кто действует и на что направлено действие.','Винительный падеж · основы',['kniga','voda','hleb','jesti','piti']],
['Распорядок дня','Расскажи, что делаешь утром, днём и вечером.','Время · привычки',['jutro','den','večer','spati','rabotati','učiti']],
['Вчера, сегодня, завтра','Построй простую временную линию рассказа.','Временные слова · будущее',['včera','dnes','zajtra','čas','budu']],
['Передвижение и город','Спроси дорогу и назови транспорт и места.','Город · движение',['grad','ulica','avto','voz','put','most']],
['Где? Куда? Откуда?','Потренируй предлоги и вопросы о месте.','Предлоги · падежное управление',['v','na','od','do','k','pod']],
['Здоровье и тело','Назови части тела, здоровье и попроси врача.','Практическая лексика',['ruka','glava','oko','zdravje','lěkar','pomoc']],
['Числа, даты и время','Используй простые числительные и спрашивай о времени.','Числа · календарь',['jedin','dva','tri','četyri','pet','čas']],
['Закрепление: повседневная речь','Повтори лексику, падежные роли и повседневные фразы.','Повторение · письмо',['dom','voda','grad','dnes','hvala']],
['Путешествие','Собери фразы для дороги и новых мест.','Путешествие · вопросы',['put','more','gora','rěka','kuda','kde']],
['Ориентация и направления','Попроси подсказать направление и понять ответ.','Пространство · предлоги',['prěd','nad','pod','tam','tuto','kuda']],
['Покупки и стоимость','Узнавай цену и говори о количестве.','Покупки · числа',['koliko','mnogo','malo','sir','sol','kava']],
['Самочувствие и помощь','Скажи, что болит, и попроси о помощи.','Здоровье · просьбы',['bolěti','glava','lěkar','pomoći','izvinite']],
['Связки и сложные фразы','Соединяй короткие мысли союзами и наречиями.','Союзы · порядок слов',['i','a','ili','no','zato','tako']],
['Виды глагола: первый взгляд','Заметь разницу процесса и завершённого действия.','Глагольный вид · обзор',['učiti','dělati','čitati','pisati','viděti']],
['Чтение короткого текста','Прочитай небольшой рассказ и вытащи смысл из контекста.','Чтение · понимание',['člověk','grad','familija','dnes','govoriti']],
['Диалог без паники','Собери беседу: знакомство, вопрос, просьба и ответ.','Говорение · диалог',['zdravo','ime','kako','razuměti','prosim']],
['Большое повторение','Проверь основные слова, письменность и конструкции.','Смешанная практика',['dobry','jezyk','učiti','prijatelj','hvala','vse']],
['Финиш: говорю по-межславянски','Итоговый маршрут: рассказ о себе и понимание базовой речи.','Итог · все навыки',['ja','govoriti','razuměti','dom','dnes','prijatelj']]
];
const START_DATE='2026-12-05';
const defaultState=()=>({startDate:START_DATE,xp:0,completed:[],wordStats:{},mistakes:[],activeDay:1,studyDays:[],lastStudy:null,settings:{script:'both',pace:'balanced',goal:'all',voice:'ru-RU'},chat:[],chatOwnerId:null,translatorMode:'ru-isv',tutorMode:'all',v45:{completed:[],scores:{}},aiEnabled:false});
function normalizeState(input){return normalizeProgressState(input,{wordCount:WORDS.length,startDate:START_DATE})}
let state=loadState();let currentView='home',activeDictFilter='all',dictLetter='',dictQuery='',activeLesson=1,lessonSession=null,speakIndex=0,lastRecognition='',tutorInput='';
let dictionaryAdminState={userId:'',checked:false,isAdmin:false,proposals:[],audit:[],trainingExamples:[]};
let slovoAiStatusCache=null;
function currentChatScope(){const session=window.medzuCloud?.getSession?.();return session?.user?.id||'local'}
function ensureChatOwner(){const scope=currentChatScope();if(state.chatOwnerId!==scope){state.chat=[];state.chatOwnerId=scope;save()}return scope}
function selectedSlovoTier(){const session=window.medzuCloud?.getSession?.();const owner=session?.user?.id||'';const savedTier=localStorage.getItem('medzu_slovo_ai_tier');const savedOwner=localStorage.getItem('medzu_slovo_ai_tier_user');if(localStorage.getItem('medzu_ai_provider')==='nvidia'&&localStorage.getItem('medzu_ai_provider_user')===owner&&owner){localStorage.setItem('medzu_slovo_ai_tier','pro');localStorage.setItem('medzu_slovo_ai_tier_user',owner);localStorage.setItem('medzu_slovo_ai_enabled_user',owner);localStorage.setItem('medzu_slovo_ai_enabled_tier','pro');localStorage.removeItem('medzu_ai_provider');localStorage.removeItem('medzu_ai_provider_user');return 'pro'}return savedOwner===owner&&['flash','pro','ultra'].includes(savedTier)?savedTier:'flash'}
function slovoAiEnabled(){const session=window.medzuCloud?.getSession?.();const owner=session?.user?.id||'';const acceptedTier=localStorage.getItem('medzu_slovo_ai_enabled_tier');return Boolean(owner)&&localStorage.getItem('medzu_slovo_ai_enabled_user')===owner&&(!acceptedTier||acceptedTier===selectedSlovoTier())}
async function refreshSlovoAiStatus(){
 const statusEl=document.getElementById('slovoAiServerStatus');if(!statusEl)return;
 const session=window.medzuCloud?.getSession?.();if(!session?.access_token){statusEl.textContent='Войди в аккаунт, чтобы проверить серверное подключение.';return}
 try{
  slovoAiStatusCache=await window.medzuCloud.getSlovoAiStatus();
  let tier=selectedSlovoTier();
  if(tier==='ultra'&&!slovoAiStatusCache.ultraConfigured){tier='pro';localStorage.setItem('medzu_slovo_ai_tier','pro');localStorage.setItem('medzu_slovo_ai_tier_user',session.user.id);}
  const configured=tier==='ultra'?slovoAiStatusCache.ultraConfigured:tier==='pro'?slovoAiStatusCache.proConfigured:slovoAiStatusCache.flashConfigured;
  const name=tier==='ultra'?'V1 Ultra':tier==='pro'?'V1.5 Pro':'V1.5 Flash';
  statusEl.textContent=configured?(slovoAiEnabled()?'Slovo AI '+name+' готов.':'Модель настроена. Нажми «Включить Slovo AI».'):(tier==='flash'?'Slovo AI V1.5 Flash пока не настроен.':'Slovo AI V1.5 Pro пока не настроен.');
  const knowledgeTools=document.getElementById('slovoKnowledgeAdminTools');
  if(knowledgeTools)knowledgeTools.innerHTML=slovoAiStatusCache.knowledgeSyncAllowed?
    (slovoAiStatusCache.knowledgeConfigured?
      '<button class="btn btn-light btn-sm" data-action="sync-slovo-knowledge">Индексировать базу знаний</button><small id="slovoKnowledgeSyncStatus" class="tiny muted">Утверждённая Wiki, проверенные словарные записи и примеры → общая память V1.5 Flash, V1.5 Pro и V1 Ultra.</small>':
      '<small class="tiny muted">Cloudflare embeddings не настроены: проверь серверные переменные SLOVO_WIKI_AI_BASE_URL и SLOVO_WIKI_AI_API_KEY.</small>') : '';
  const badge=document.getElementById('slovoAiStatus');if(badge)badge.textContent=configured?(slovoAiEnabled()?'AI включён':'Готов к включению'):'Ожидает настройки';
  const grid=document.querySelector('.slovo-model-grid');
  if(grid){const existing=grid.querySelector('[data-tier="ultra"]');if(slovoAiStatusCache.ultraConfigured&&!existing)grid.insertAdjacentHTML('beforeend','<button type="button" class="slovo-model-card" data-action="slovo-tier" data-tier="ultra"><span class="slovo-model-name">Slovo AI V1 Ultra</span><strong>Экспертный режим</strong><small>Nemotron 3 Ultra 550B · только доверенные аккаунты</small></button>');else if(!slovoAiStatusCache.ultraConfigured&&existing)existing.remove();}
  document.querySelectorAll('.slovo-model-card').forEach(card=>card.classList.toggle('active',card.dataset.tier===selectedSlovoTier()));
 }catch(error){statusEl.textContent='Не удалось проверить подключение: '+String(error.message||error)}
}
function loadState(){try{const raw=localStorage.getItem('medzu_academy_v1');if(!raw)return defaultState();return normalizeState(JSON.parse(raw))}catch(e){return defaultState()}}
function save(){try{localStorage.setItem('medzu_academy_v1',JSON.stringify(state))}catch(e){toast('Не удалось сохранить данные: проверь настройки браузера.')}}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function fold(s){return String(s??'').toLocaleLowerCase('ru').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[ъь]/g,'').replace(/ё/g,'е').replace(/[^a-zа-я0-9ј]/gi,'')}
function toCyr(text){let s=String(text);const map=[['dž','дж'],['lj','љ'],['nj','њ'],['č','ч'],['š','ш'],['ž','ж'],['ě','є'],['j','ј'],['c','ц'],['h','х'],['y','ы'],['a','а'],['b','б'],['d','д'],['e','е'],['f','ф'],['g','г'],['i','и'],['k','к'],['l','л'],['m','м'],['n','н'],['o','о'],['p','п'],['r','р'],['s','с'],['t','т'],['u','у'],['v','в'],['z','з']];
 return s.replace(/DŽ|LJ|NJ|Č|Š|Ž|Ě|[A-Z]/g,x=>x.toLowerCase()).replace(/dž|lj|nj|č|š|ž|ě|[a-z]/g,x=>{const f=map.find(m=>m[0]===x);return f?f[1]:x});}
function toLat(text){let s=String(text).toLowerCase();const map=[['дж','dž'],['љ','lj'],['њ','nj'],['ч','č'],['ш','š'],['ж','ž'],['є','ě'],['ј','j'],['ц','c'],['х','h'],['ы','y'],['а','a'],['б','b'],['д','d'],['е','e'],['ф','f'],['г','g'],['и','i'],['к','k'],['л','l'],['м','m'],['н','n'],['о','o'],['п','p'],['р','r'],['с','s'],['т','t'],['у','u'],['в','v'],['з','z'],['й','j'],['ъ',''],['ь','']];for(const [a,b] of map)s=s.replaceAll(a,b);return s;}
// Расширенный словарь v2: дополнительные частотные слова, формы и темы для повседневной речи.
// Основа сверена с учебным списком и грамматическими материалами; это учебный словарь, не полный нормативный тезаурус.
const EXTENDED_WORDS_RAW=[
['svoj','свой','свой','местоимение','To jest moja svoja kniga.','Это моя собственная книга.'],
['jego','јего','его','местоимение','To jest jego dom.','Это его дом.'],
['jej','јеј','её','местоимение','To jest jej kniga.','Это её книга.'],
['jih','јих','их; ихний','местоимение','Ja vidim jih.','Я вижу их.'],
['one','оне','они (жен./ср. род)','местоимение','One čitaju.','Они читают.'],
['toj','тој','тот; этот (м. род)','местоимение','Toj dom jest veliky.','Тот дом большой.'],
['tutoj','тутoј','этот (м. род)','местоимение','Tutoj člověk govori.','Этот человек говорит.'],
['takoj','такој','такой','местоимение','Takoj plan jest dobry.','Такой план хороший.'],
['nebo','небо','небо','существительное','Nebo jest jasno.','Небо ясное.'],
['věk','век','возраст; век','существительное','Koliko ti jest věk?','Сколько тебе лет?'],
['mir','мир','мир; покой','существительное','Mir jest važno.','Мир важен.'],
['město','место','город; населённый пункт','существительное','To jest staro město.','Это старый город.'],
['dengy','денгы','деньги','существительное','Gdě sųt moje dengy?','Где мои деньги?'],
['Slovjan','словјан','славянин','существительное','On jest Slovjan.','Он славянин.'],
['muzej','музеј','музей','существительное','Idemo v muzej.','Мы идём в музей.'],
['napisati','написати','написать','глагол','Ja hoču napisati pismo.','Я хочу написать письмо.'],
['skazati','сказати','сказать','глагол','Hoču skazati pravdu.','Хочу сказать правду.'],
['kupiti','купити','купить','глагол','Hoču kupiti knigu.','Хочу купить книгу.'],
['žiti','жити','жить','глагол','Ja hoču žiti v miru.','Я хочу жить в мире.'],
['igrati','играти','играть','глагол','Deti ljubęt igrati.','Дети любят играть.'],
['stojati','стојати','стоять; стоить','глагол','Koliko to stoji?','Сколько это стоит?'],
['interesny','интересны','интересный','прилагательное','To jest interesny tekst.','Это интересный текст.'],
['bystry','быстры','быстрый','прилагательное','On jest bystry.','Он быстрый.'],
['tihy','тихы','тихий','прилагательное','Tihy glas.','Тихий голос.'],
['zrozumlivy','зрозумливы','понятный; доступный для понимания','прилагательное','To jest zrozumlivy tekst.','Это понятный текст.'],
['bystro','быстро','быстро','наречие','Govori bystro.','Говори быстро.'],
['tiho','тихо','тихо','наречие','Govori tiho.','Говори тихо.'],
['velmi','велми','очень','наречие','To jest velmi dobro.','Это очень хорошо.'],
['tutaj','тутај','здесь','наречие','Ja jesm tutaj.','Я здесь.'],
['vsegda','всегда','всегда','наречие','Ja vsegda čitam.','Я всегда читаю.'],
['nikogda','никогда','никогда','наречие','Ja nikogda ne zabudu.','Я никогда не забуду.'],
['někogda','њекогда','иногда','наречие','Rabota doma někogda.','Иногда я работаю дома.'],
['uže','уже','уже','наречие','Ja uže znam to slovo.','Я уже знаю это слово.'],
['ješče','јешче','ещё; всё ещё','наречие','Ja ješče uču sę.','Я всё ещё учусь.'],
['takože','такоже','тоже; также','наречие','Ja takože razuměju.','Я тоже понимаю.'],
['iz','из','из; изнутри','предлог','Ja jesm iz Jakutska.','Я из Якутска.'],
['po','по','по; после; согласно','предлог','Idemo po ulici.','Мы идём по улице.'],
['pri','при','у; возле; при','предлог','Ja jesm pri domu.','Я возле дома.'],
['o','о','о; об','предлог','Govorimo o jeziku.','Мы говорим о языке.'],
['meže','меже','между','предлог','Meže dvoma domami.','Между двумя домами.'],
['prěz','през','через; сквозь','предлог','Idemo prěz most.','Мы идём через мост.'],
['šest','шест','шесть','числительное','Imam šest knig.','У меня шесть книг.'],
['sedm','седм','семь','числительное','Sedm dni.','Семь дней.'],
['osm','осм','восемь','числительное','Osm ljudi.','Восемь людей.'],
['devet','девет','девять','числительное','Devet slov.','Девять слов.'],
['deset','десет','десять','числительное','Deset minut.','Десять минут.'],
['blagodariti','благодарити','благодарить','глагол','Hoču blagodariti tebe.','Хочу поблагодарить тебя.'],
['sretno','сретно','удачно; счастливого пути','наречие','Sretno!','Удачи!'],
['každy','кажды','каждый','местоимение','Každy den uču sę.','Каждый день я учусь.'],
['narod','народ','народ; люди','существительное','Slovjanski narod.','Славянский народ.'],
['pes','пес','собака','существительное','Moj pes jest dobry.','Моя собака добрая.'],
['volk','волк','волк','существительное','Volk živi v lesu.','Волк живёт в лесу.'],
['morje','морје','море','существительное','Morje jest veliko.','Море большое.'],
['zemja','земја','земля; страна','существительное','Naša zemja.','Наша земля.'],
['kost','кост','кость','существительное','Kost jest tvrda.','Кость твёрдая.'],
['kamen','камен','камень','существительное','Maly kamen.','Маленький камень.'],
['ovca','овца','овца','существительное','Ovca jest v polju.','Овца в поле.'],
['konj','конј','лошадь','существительное','Konj běži.','Лошадь бежит.'],
['volna','волна','шерсть; волна','существительное','Měka volna.','Мягкая шерсть.'],
['brěme','бреме','груз; ноша','существительное','Težko brěme.','Тяжёлый груз.'],
['gospodar','господар','хозяин; господин','существительное','Gospodar doma.','Хозяин дома.'],
['paljto','паљто','пальто','существительное','Moje paljto jest novo.','Моё пальто новое.'],
['ravnina','равнина','равнина','существительное','Široka ravnina.','Широкая равнина.'],
['teply','теплы','тёплый','прилагательное','Teply čaj.','Тёплый чай.'],
['vladati','владати','управлять; владеть','глагол','Vladati jezikom.','Владеть языком.'],
['brati','брати','брать','глагол','Brati knigu.','Брать книгу.'],
['težky','тежкы','тяжёлый','прилагательное','Težky stol.','Тяжёлый стол.'],
['nositi','носити','носить; переносить','глагол','Nositi torbu.','Носить сумку.'],
['věděti','ведети','ведать; знать','глагол','Hoču věděti pravdu.','Хочу знать правду.'],
['nula','нула','ноль','числительное','Nula problemov.','Ноль проблем.'],
['jedinnadset','јединнадсет','одиннадцать','числительное','Jedinnadset dni.','Одиннадцать дней.'],
['dvanadset','дванадсет','двенадцать','числительное','Dvanadset dni.','Двенадцать дней.'],
['trinadset','тринадсет','тринадцать','числительное','Trinadset slov.','Тринадцать слов.'],
['četyrinadset','четырнадсет','четырнадцать','числительное','Četyrinadset ljudi.','Четырнадцать человек.'],
['petnadset','петнадсет','пятнадцать','числительное','Petnadset minut.','Пятнадцать минут.'],
['šestnadset','шестнадсет','шестнадцать','числительное','Šestnadset dni.','Шестнадцать дней.'],
['sedmnadset','седмнадсет','семнадцать','числительное','Sedmnadset slov.','Семнадцать слов.'],
['osmnadset','осмнадсет','восемнадцать','числительное','Osmnadset let.','Восемнадцать лет.'],
['devetnadset','деветнадсет','девятнадцать','числительное','Devetnadset minut.','Девятнадцать минут.'],
['dvadeset','двадесет','двадцать','числительное','Dvadeset dni.','Двадцать дней.'],
['trideset','тридесет','тридцать','числительное','Trideset slov.','Тридцать слов.'],
['sto','сто','сто','числительное','Sto ljudi.','Сто человек.'],
['prvy','првы','первый','числительное','Prvy den.','Первый день.'],
['drugi','други','второй','числительное','Drugi den.','Второй день.'],
['tretji','третји','третий','числительное','Tretji den.','Третий день.'],
['četvrty','четврты','четвёртый','числительное','Četvrty den.','Четвёртый день.'],
['pety','петы','пятый','числительное','Pety den.','Пятый день.'],
['desety','десяты','десятый','числительное','Desety den.','Десятый день.'],
['polovina','половина','половина','существительное','Polovina časa.','Половина времени.'],
['tretjina','третјина','треть','существительное','Tretjina knigy.','Треть книги.'],
['četvrtina','четвртина','четверть','существительное','Četvrtina časa.','Четверть часа.'],
['jednokratno','једнократно','однократно; один раз','наречие','To se děje jednokratno.','Это происходит один раз.'],
['dvakratno','два кратно','дважды','наречие','Povtori dvakratno.','Повтори дважды.'],
['trikratno','трикратно','трижды','наречие','Povtori trikratno.','Повтори трижды.'],
['vsi','вси','все','местоимение','Vsi sųt tutaj.','Все здесь.'],
['dlja','для','для','предлог','To jest d lja tebe.','Это для тебя.'],
['ale','але','но; однако','союз','Hoču, ale ne mogu.','Хочу, но не могу.'],
['ktory','кторы','который; какой','местоимение','Ktory dom?','Который дом?'],
['kdyby','кдыбы','если бы','союз','Kdyby ja znal.','Если бы я знал.'],
['više','више','больше','наречие','Hoču više vody.','Хочу больше воды.'],
['zvati','звати','звать; называть','глагол','Kako te zvati?','Как тебя называть?'],
['veselo','весело','весело; радостно','наречие','Deti igraju veselo.','Дети играют весело.'],
['praznovanje','празнованје','празднование; праздник','существительное','Praznovanje jest dnes.','Праздник сегодня.'],
['hvaliti','хвалити','хвалить','глагол','Hvaliti prijatelja.','Хвалить друга.'],
['pozvoliti','позволити','позволить','глагол','Pozvoli mi govoriti.','Позволь мне говорить.'],
['rěkti','ретки','сказать; произнести','глагол','Što hočeš rěkti?','Что ты хочешь сказать?'],
['izběgnuti','избегнути','избежать; убежать','глагол','Izběgnuti problem.','Избежать проблемы.'],
['uslyšati','услышати','услышать','глагол','Hoču uslyšati odgovor.','Хочу услышать ответ.'],
['voziti','возити','возить; перевозить','глагол','Voziti ljude.','Перевозить людей.'],
['tegati','тегати','тянуть; тащить','глагол','Tegati težky voz.','Тянуть тяжёлую телегу.'],
['vozvyšenost','возвышеност','возвышенность; холм','существительное','Vysoka vozvyšenost.','Высокий холм.'],
['teplo','тепло','тепло; тёплая погода','существительное/наречие','V komnati jest teplo.','В комнате тепло.'],
['šola','шола','школа','существительное','Ja idem v šolu.','Я иду в школу.'],
['učitelj','учитељ','учитель','существительное','Učitelj govori jasno.','Учитель говорит ясно.'],
['učenik','ученик','ученик; учащийся','существительное','Učenik čita knigu.','Ученик читает книгу.'],
['trgovina','трговина','магазин; торговля','существительное','Gdě jest trgovina?','Где магазин?'],
['cěna','цена','цена','существительное','Kakva jest cěna?','Какая цена?'],
['telefon','телефон','телефон','существительное','Moj telefon jest tut.','Мой телефон здесь.'],
['kompjuter','компјутер','компьютер','существительное','Ja rabotam na kompjuteru.','Я работаю за компьютером.'],
['internet','интернет','интернет','существительное','Internet ne rabota.','Интернет не работает.'],
['ključ','клјуч','ключ','существительное','Gdě jest ključ?','Где ключ?'],
['torba','торба','сумка','существительное','Moja torba jest težka.','Моя сумка тяжёлая.'],
['odělo','одело','одежда','существительное','Novo odělo.','Новая одежда.'],
['jajce','јајце','яйцо','существительное','Jedno jajce.','Одно яйцо.'],
['ovocje','овоцје','фрукты','существительное','Svęže ovocje.','Свежие фрукты.'],
['zelenina','зеленина','овощи','существительное','Kupiti zeleninu.','Купить овощи.'],
['krompir','кромпир','картофель','существительное','Variti krompir.','Варить картофель.'],
['luk','лук','лук (овощ)','существительное','Rezati luk.','Резать лук.'],
['maslo','масло','масло; сливочное масло','существительное','Hleb s maslom.','Хлеб с маслом.'],
['med','мед','мёд','существительное','Čaj s medom.','Чай с мёдом.'],
['cukor','цукор','сахар','существительное','Čaj bez cukora.','Чай без сахара.'],
['juha','јуха','суп','существительное','Topla juha.','Тёплый суп.'],
['sok','сок','сок','существительное','Jablokovy sok.','Яблочный сок.'],
['bolnica','болница','больница','существительное','Gdě jest bolnica?','Где больница?'],
['apteka','аптека','аптека','существительное','Apteka jest blizko.','Аптека рядом.'],
['pošta','пошта','почта','существительное','Pošta jest zatvorena.','Почта закрыта.'],
['hotel','хотел','отель; гостиница','существительное','Naš hotel jest blizko.','Наша гостиница рядом.'],
['stanica','станица','станция; остановка','существительное','Autobusna stanica.','Автобусная остановка.'],
['račun','рачун','счёт; расчёт','существительное','Račun, prosim.','Счёт, пожалуйста.'],
['platiti','платити','платить; оплатить','глагол','Hoču platiti kartoj.','Я хочу оплатить картой.'],
['prodati','продати','продать','глагол','Prodati staro avto.','Продать старую машину.'],
['otvoriti','отворити','открыть','глагол','Otvori okno.','Открой окно.'],
['zatvoriti','затворити','закрыть','глагол','Zatvori vrata.','Закрой дверь.'],
['mysliti','мыслити','думать; мыслить','глагол','Ja myslju o tom.','Я думаю об этом.'],
['otgovor','отговор','ответ','существительное','Daj mi otgovor.','Дай мне ответ.'],
['pytanje','пытанје','вопрос','существительное','Imam jedno pytanje.','У меня один вопрос.'],
['problem','проблем','проблема','существительное','To ne jest problem.','Это не проблема.'],
['rěšenje','решенје','решение','существительное','Našli jesmo rěšenje.','Мы нашли решение.'],
['život','живот','жизнь','существительное','Život jest interesny.','Жизнь интересная.'],
['glad','глад','голод','существительное','Ja imam glad.','Я голоден.'],
['žed','жед','жажда','существительное','Ja imam žed.','Я хочу пить.'],
['hladny','хладны','голодный','прилагательное','Ja jesm hladny.','Я голоден.'],
['žedny','жедны','испытывающий жажду','прилагательное','On jest žedny.','Он хочет пить.'],
['vesely','веселы','весёлый','прилагательное','Vesely člověk.','Весёлый человек.'],
['smutny','смутны','грустный','прилагательное','Ona jest smutna.','Она грустная.'],
['umorjeny','уморјены','уставший','прилагательное','Ja jesm unavjeny.','Я устал.'],
['možno','можно','можно; возможно','наречие','Možno li?','Можно ли?'],
['potrěbny','потребны','нужный; необходимый','прилагательное','To jest potrěbno.','Это необходимо.'],
['lěhky','лехкы','лёгкий; нетрудный','прилагательное','Lěhka zadača.','Лёгкая задача.'],
['težko','тежко','трудно; тяжело','наречие','To jest težko.','Это трудно.'],
['jasno','јасно','ясно; понятно','наречие','Jasno, hvala.','Понятно, спасибо.'],
['pravda','правда','правда','существительное','To jest pravda.','Это правда.']
];
let addedWordCount=0;
for(const r of EXTENDED_WORDS_RAW){if(!WORDS.some(w=>fold(w.lat)===fold(r[0]))){WORDS.push({id:WORDS.length,lat:r[0],cy:toCyr(r[0]),ru:r[2],pos:r[3],example:r[4],exampleRu:r[5]});addedWordCount++;}}
// Русские словоформы и частые подсказки для поиска.
Object.assign(EXTRA_FORMS,{
 'svoj':['своя','своё','свои','своего'],'město':['города','городе','городом'],'dengy':['деньги','денег','деньгам'],
 'kupiti':['куплю','купишь','купил','купила'],'žiti':['живу','живёшь','живет','живёт'],'igrati':['играю','играешь','играет'],
 'napisati':['напишу','напишешь','написал','написала'],'skazati':['скажу','скажешь','сказал','сказала'],
 'vsegda':['всегда'],'nikogda':['никогда'],'uže':['уже'],'ješče':['ещё','всё ещё'],'šola':['школе','школу'],
 'trgovina':['магазин','магазине','магазина'],'cěna':['цены','цену','цене'],'telefon':['телефона','телефонный'],
 'jajce':['яйца','яйцо'],'krompir':['картошка','картофель'],'ovocje':['фрукты','фруктов'],
 'platiti':['плачу','платишь','оплатить'],'otvoriti':['открой','открыть'],'zatvoriti':['закрой','закрыть'],
 'otgovor':['ответа','ответить'],'pytanje':['вопроса','вопросы'],'problem':['проблемы','проблему'],
 'život':['жизни'],'hladny':['голодна','голодные'],'žedny':['хочет пить','жаждущий'],'umorjeny':['устал','устала','уставший']
});
const BONUS_BY_DAY={
1:['zrozumlivy','tihy','bystry'],2:['blagodariti','sretno','izvinite'],3:['svoj','jego','jej','one'],4:['skazati','napisati','rěkti'],5:['uže','ješče','takože'],6:['vsegda','nikogda','někogda'],7:['šest','sedm','osm','devet','deset'],
8:['město','nebo','věk'],9:['narod','Slovjan','život'],10:['interesny','teply','težky'],11:['jajce','ovocje','zelenina','maslo'],12:['kupiti','brati','stojati'],13:['vsegda','bystro','tiho'],14:['nula','dvadeset','trideset'],15:['stanica','hotel','muzej'],16:['iz','po','pri','prěz'],17:['bolnica','apteka','račun'],18:['otgovor','pytanje','problem'],19:['jedinnadset','dvanadset','trinadset'],20:['prvy','drugi','tretji'],
21:['morje','zemja','ravnina','vozvyšenost'],22:['meže','nad','pod','prěd'],23:['trgovina','cěna','dengy','platiti'],24:['hladny','žedny','umorjeny'],25:['ale','kdyby','ktory','vsi'],26:['vladati','věděti','mysliti'],27:['ovca','konj','pes','volk'],28:['otvoriti','zatvoriti','pozvoliti'],29:['polovina','tretjina','četvrtina'],30:['praznovanje','veselo','hvaliti','sretno']
};
// Короткие фразы пополняют локальный переводчик; это учебные шаблоны, а не перевод произвольного текста.
PHRASES.push(
{ru:'я не знаю',lat:'Ja ne znam.',cy:'Ја не знам.',note:'Полезная фраза, когда ответа пока нет.'},
{ru:'говори медленнее, пожалуйста',lat:'Govori pomalje, prosim.',cy:'Говори помаље, просим.',note:'Попроси собеседника говорить медленнее.'},
{ru:'я учу межславянский язык',lat:'Ja uču medžuslovjansky jezyk.',cy:'Ја учу меджусловјанскы језык.',note:'Фраза о твоей цели.'},
{ru:'я хочу купить книгу',lat:'Ja hoču kupiti knigu.',cy:'Ја хочу купити книгу.',note:'Практика желания и инфинитива.'},
{ru:'счёт, пожалуйста',lat:'Račun, prosim.',cy:'Рачун, просим.',note:'Фраза в кафе или ресторане.'},
{ru:'где аптека',lat:'Gdě jest apteka?',cy:'Где јест аптека?',note:'Практический вопрос о месте.'},
{ru:'это не проблема',lat:'To ne jest problem.',cy:'То не јест проблем.',note:'Универсальная короткая фраза.'},
{ru:'я думаю об этом',lat:'Ja myslju o tom.',cy:'Ја мыслију о том.',note:'Пример с предлогом o.'}
);

function cyrSearch(s){return toCyr(s.toLowerCase())}
function getDay(){return Math.max(1,Math.min(30,(state.completed||[]).length+1))}
function localDateKey(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function learnedCount(){return Object.values(state.wordStats).filter(x=>x.level>0).length}
function dueWords(){const now=Date.now();return WORDS.filter(w=>state.wordStats[w.id]&&(state.wordStats[w.id].due||0)<=now)}
function streakCount(){let dates=[...new Set(state.studyDays||[])].sort().reverse();if(!dates.length)return 0;let count=0;let d=new Date();let today=localDateKey(d);let yesterday=new Date(d);yesterday.setDate(yesterday.getDate()-1);let y=localDateKey(yesterday);if(dates[0]!==today&&dates[0]!==y)return 0;let prev=new Date(dates[0]+'T12:00:00');for(let i=0;i<dates.length;i++){let x=new Date(dates[i]+'T12:00:00');let gap=Math.round((prev-x)/86400000);if(i===0){count=1;prev=x;continue}if(gap===1){count++;prev=x}else break}return count}
function markStudy(){const d=localDateKey();if(!state.studyDays.includes(d))state.studyDays.push(d);state.lastStudy=d;save()}
function addXp(n){state.xp+=n;markStudy();save();updateTop()}
function updateTop(){document.getElementById('xpTop').textContent=state.xp+' XP';document.getElementById('streakTop').textContent=streakCount()+' дн.'}
function toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2500)}
function setView(v){currentView=v;lessonSession=null;render()}
const viewNames={home:'ОБЗОР',learn:'МОЙ КУРС',dictionary:'СЛОВАРЬ',translator:'ПЕРЕВОДЧИК',speak:'ПРОИЗНОШЕНИЕ',tutor:'УМНЫЙ НАСТАВНИК',progress:'ПРОГРЕСС',account:'АККАУНТ'};
function render(){const account=accountPresentation(window.medzuCloud?.getSession?.()?.user);document.querySelectorAll('[data-view="account"]').forEach(button=>{const labelNode=Array.from(button.childNodes).find(node=>node.nodeType===3);if(labelNode)labelNode.textContent=account.label});const avatar=document.querySelector('.topbar .avatar');if(avatar){avatar.textContent=account.initials;avatar.title=account.title;avatar.setAttribute('aria-label',account.title)}document.getElementById('crumb').textContent='АКАДЕМИЯ / '+(viewNames[currentView]||'ОБЗОР');updateTop();document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===currentView));const page=document.getElementById('page');page.innerHTML=({home:homePage,learn:learnPage,dictionary:dictionaryPage,translator:translatorPage,speak:speakPage,tutor:tutorPage,progress:progressPage,account:accountPage}[currentView]||homePage)();window.scrollTo({top:0,behavior:'instant'});if(currentView==='tutor'){void refreshAdminDictionaryPanel();void refreshSlovoAiStatus();}}
function footer(){return '<div class="footer-note">Medžuslovjansky Academy · Локально по умолчанию · Облако по твоему выбору · Версия V5.4.0</div>'}
function homePage(){return `
<section class="public-hero">
 <div class="public-hero-copy">
  <div class="eyebrow">MEDŽUSLOVJANSKY ACADEMY · OPEN LEARNING</div>
  <h1>Один славянский язык.<br><em>Много общих корней.</em></h1>
  <p>Открытая академия межславянского языка. Изучай грамматику, пополняй словарь, слушай произношение и читай материалы сообщества — в собственном темпе.</p>
  <div class="public-hero-actions"><button class="btn btn-primary" data-view="learn">Начать изучение ${icon('arrow')}</button><button class="btn btn-light" data-view="wiki">Открыть Slovo Wiki</button></div>
  <div class="public-hero-note">Базовые материалы доступны без регистрации. Аккаунт нужен только для синхронизации личного прогресса и авторских правок.</div>
 </div>
 <div class="public-hero-art"><div class="public-language-orbit"></div><div class="public-language-mark">М</div><span>JEDINSTVO V RAZNOČI</span></div>
</section>
<section class="public-section-head"><div><div class="eyebrow">ИЗУЧАЙ И ИСПОЛЬЗУЙ</div><h2>Инструменты академии</h2><p>Все основные разделы собраны в одном месте.</p></div></section>
<section class="public-feature-grid">
 <button class="public-feature-card" data-view="learn"><span class="public-feature-icon">${icon('bookopen')}</span><b>Курс и уроки</b><p>Последовательные темы, упражнения и самостоятельный темп обучения.</p><span>Перейти к урокам ↗</span></button>
 <button class="public-feature-card" data-view="dictionary"><span class="public-feature-icon">${icon('search')}</span><b>Словарь</b><p>Поиск межславянских слов, кириллических форм, значений и примеров.</p><span>Открыть словарь ↗</span></button>
 <button class="public-feature-card" data-view="translator"><span class="public-feature-icon">${icon('translate')}</span><b>Переводчик</b><p>Переводи короткие фразы и сравнивай латиницу с кириллицей.</p><span>Открыть переводчик ↗</span></button>
 <button class="public-feature-card" data-view="speak"><span class="public-feature-icon">${icon('mic')}</span><b>Произношение</b><p>Слушай примеры и тренируй понятную, естественную речь.</p><span>Тренировать речь ↗</span></button>
 <button class="public-feature-card" data-view="tutor"><span class="public-feature-icon">${icon('spark')}</span><b>Умный наставник</b><p>Задавай вопросы о грамматике, словах и построении фраз.</p><span>Спросить наставника ↗</span></button>
 <button class="public-feature-card" data-view="wiki"><span class="public-feature-icon">${icon('book')}</span><b>Slovo Wiki</b><p>Открытая энциклопедия с категориями, статьями и связанными темами.</p><span>Читать энциклопедию ↗</span></button>
</section>
<section class="public-bottom-band"><div><div class="eyebrow">ОТКРЫТЫЙ ПРОЕКТ</div><h2>Учись, проверяй, дополняй.</h2><p>Академия развивается как общедоступный образовательный ресурс. Материалы Wiki проходят редакционную проверку, а личный прогресс остаётся под контролем ученика.</p></div><button class="btn btn-primary" data-view="progress">Мой учебный прогресс ${icon('arrow')}</button></section>
`;}
function lessonWords(day){const ids=LESSONS[day-1][3];const keys=[...ids,...(BONUS_BY_DAY[day]||[])];return [...new Set(keys)].map(k=>WORDS.find(w=>w.lat===k)).filter(Boolean)}
function learnPage(){const day=getDay();if(!activeLesson)activeLesson=day;const lesson=LESSONS[activeLesson-1];const words=lessonWords(activeLesson);let sidebar=LESSONS.map((l,i)=>`<button class="course-day ${activeLesson===i+1?'active':''} ${state.completed.includes(i+1)?'done':''}" data-action="select-day" data-day="${i+1}"><span class="day-dot">${state.completed.includes(i+1)?icon('check'):(i+1).toString().padStart(2,'0')}</span><span class="daycopy"><b>${esc(l[0])}</b><small>${esc(l[2])}</small></span>${state.completed.includes(i+1)?'<span class="check">✓</span>':''}</button>`).join('');
if(lessonSession)return lessonSessionPage();return `<div class="eyebrow">ПОЛНЫЙ КУРС · ${state.completed.length}/30 ЗАВЕРШЕНО</div><h1 class="page-title">Мой курс</h1><p class="page-sub">30 последовательных дней. В каждом — понятная цель, мини-объяснение, лексика и несколько форм практики.</p><div class="course-layout"><aside class="card course-sidebar"><div class="course-side-title">ТВОЙ ПЛАН <span>${state.completed.length}/30</span></div>${sidebar}</aside><section class="card lesson-panel"><div class="eyebrow">УРОК ${String(activeLesson).padStart(2,'0')}</div><div class="lesson-meta"><span class="tag">${esc(lesson[2])}</span><span class="tag">25–35 минут</span><span class="tag">${state.completed.includes(activeLesson)?'ЗАВЕРШЁН':'В ПЛАНЕ'}</span></div><h2>${esc(lesson[0])}</h2><p class="lesson-lead">${esc(lesson[1])} На этом этапе ты используешь обе письменности, постепенно собираешь активный словарь и применяешь материал в коротких контекстах.</p><div class="lesson-block"><h3>Что важно понять</h3><p>${lessonExplanation(activeLesson)}</p></div><div class="lesson-block"><h3>Слова дня</h3><div class="word-chips">${words.map(w=>`<div class="word-chip"><b>${esc(w.lat)}</b><small>${esc(w.cy)} · ${esc(w.ru)}</small></div>`).join('')}</div></div><div class="lesson-block"><h3>Практика сегодня</h3><p>Выбор перевода · ввод слова с клавиатуры · аудирование через озвучивание · короткая проверка. В конце слова попадут в повторение.</p></div><div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:20px"><button class="btn btn-primary" data-action="start-lesson">${state.completed.includes(activeLesson)?'Пройти ещё раз':'Начать тренировку'} ${icon('arrow')}</button><button class="btn btn-light" data-view="dictionary">Открыть словарь</button><button class="btn btn-light" data-view="speak">К произношению</button></div></section></div>${footer()}`}
function lessonExplanation(d){const notes={1:'Латинская и кириллическая запись обозначают одну и ту же речь. Не пытайся читать межславянский как русский с другими буквами: у букв есть свои устойчивые значения. Особенно обрати внимание на č, š, ž, ě и j.',2:'Вежливые короткие формулы дают основу первому диалогу. Запоминай фразы целиком, не только отдельные слова: так легче говорить без долгой сборки.',3:'Местоимение показывает участника действия. Для старта выучи ja, ty, on, ona, my, vy, oni; потом присоединяй к ним глагол.',4:'Глагол jest часто работает как «есть/является». Частица ne ставится перед словом, которое отрицается: ja ne znam — я не знаю.',5:'Осваивай глагол вместе с примером. Межславянский сохраняет глагольные окончания и вид; на первом этапе важнее уверенно узнавать частые формы.',6:'Вопросительные слова удобно держать отдельной группой: kto — кто, čto — что, kde — где, kako — как, zašto — почему.',7:'Повторение — не новый материал, а проверка того, что первые фразы уже вспоминаются без подсказки.',8:'Существительные часто имеют узнаваемые формы, но окончание само по себе не всегда однозначно задаёт род. Учи слово с артикулом в своём мысленном примере.',9:'В полном межславянском есть три грамматических рода, два числа и падежная система. Сначала научись замечать род и единственное/множественное число.',10:'Названия родственников и людей помогут описать себя и окружение. Проговаривай их в коротких словосочетаниях.',11:'Прилагательное согласуется с существительным в полной грамматике. Здесь мы начинаем с частотных форм и базового порядка «прилагательное + существительное».',12:'В ситуации кафе достаточно уметь назвать продукт, попросить его и поблагодарить. Обращай внимание на форму объекта: «пью воду» — не то же самое, что «вода».',13:'Винительный падеж обозначает прямой объект действия. В полной грамматике окончания зависят от рода и типа слова; не переноси русские окончания автоматически.',14:'Временные слова помогают понять, когда происходит действие. Сначала строй короткие предложения: утром учусь, вечером читаю.',15:'Различай вчера, сегодня и завтра. Будущее и прошедшее время учи по моделям и контексту, не пытайся вывести все формы из русского.',16:'В городе часто нужны вопросы «где?» и «куда?», а также слова для транспорта и движения.',17:'Предлоги управляют падежами, и это важно для точной речи. В межславянском есть шесть основных падежей и факультативный звательный.',18:'Слова о теле и здоровье полезны в практическом разговоре. Здесь важнее ясная просьба, чем сложная грамматика.',19:'Выучи числа как звуковые шаблоны, а затем тренируй их в контекстах: время, цена, количество.',20:'Вернись к словам прошлых дней и проверь, можешь ли ты узнать их в обоих алфавитах.',21:'Путешествие соединяет все изученные навыки: спросить, понять направление, назвать место и поблагодарить.',22:'Пространственные предлоги часто требуют падежа. Сейчас фиксируем смысл, а конкретные окончания отрабатываем постепенно.',23:'В магазине используй короткие вопросы и простые числительные. Это хороший повод включить словарь в активную речь.',24:'Не нужно знать медицинскую терминологию: научись сказать, что болит, и попросить помощи.',25:'Союзы связывают простые предложения. Старайся говорить ясно, по одной мысли за раз.',26:'Глагольный вид различает процесс/повторяемость и завершённость действия. Это тема для постепенного освоения, а не механического перевода русских приставок.',27:'Читай короткими фрагментами и угадывай незнакомое слово по корню и соседним словам, затем сверяйся со словарём.',28:'В разговоре важнее поддержать контакт и переспросить, чем строить идеально длинные предложения.',29:'Сделай смешанный повтор и отметь слабые темы: письмо, понимание на слух, окончания или активное вспоминание.',30:'Финальная цель месяца — простой рассказ о себе, понимание базовых вопросов и способность продолжить диалог с помощью уточнений.'};return notes[d]||'Учись на примерах, связывай слово с контекстом и возвращайся к материалу через интервальные повторы.'}
function buildQuestions(day){const base=(LESSONS[day-1]?.[3]||[]).map(k=>WORDS.find(w=>w.lat===k)).filter(Boolean);const bonus=(BONUS_BY_DAY[day]||[]).map(k=>WORDS.find(w=>w.lat===k)).filter(Boolean);const selected=[...base.slice(0,3),...bonus.slice(0,2)];const pool=selected.length?selected:lessonWords(day);while(selected.length<5)selected.push(pool[selected.length%Math.max(1,pool.length)]||WORDS[(day*7+selected.length*13)%WORDS.length]);return selected.slice(0,5).map((w,i)=>({type:i===1?'type':i===3?'listen':'choice',word:w,options:null}));}
function lessonSessionPage(){const s=lessonSession;if(!s)return '';const q=s.questions[s.index];if(s.finished)return `<div class="eyebrow">${s.isReview?'ИНТЕРВАЛЬНОЕ ПОВТОРЕНИЕ':'ТРЕНИРОВКА ЗАВЕРШЕНА'}</div><h1 class="page-title">Dobro dělano! Отличная работа.</h1><p class="page-sub">${s.isReview?'Ты повторил слова из личной очереди. Следующие интервалы рассчитаны по твоим ответам.':`Ты закончил практику дня ${s.day}. Слова добавлены в систему повторения.`}</p><section class="card lesson-panel" style="max-width:720px;margin-top:22px"><div class="ring-wrap"><div class="ring" style="--progress:100%"><div class="ring-inner"><b>${s.correct}/${s.questions.length}</b><span>верно</span></div></div></div><h2 style="text-align:center">+${s.xp} XP</h2><p class="lesson-lead" style="text-align:center;margin:8px auto 20px">${s.correct===s.questions.length?'Без ошибок — отлично!': 'Ошибки — это полезные сигналы. Наставник учтёт их в следующих рекомендациях.'}</p><div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" data-action="finish-session">${s.isReview?'Вернуться к обзору':'Вернуться к курсу'} ${icon('arrow')}</button><button class="btn btn-light" data-view="speak">Практика произношения</button></div></section>${footer()}`;
const w=q.word,opts=q.options||[];let body='';if(q.type==='type')body=`<input class="exercise-input" id="typedAnswer" placeholder="Введи межславянское слово латиницей или кириллицей" autocomplete="off"><div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn btn-primary" data-action="check-typed">Проверить ${icon('arrow')}</button></div>`;else body=`<div class="answer-grid">${opts.map((a,i)=>`<button type="button" class="answer-option" style="color:#172a34!important;-webkit-text-fill-color:#172a34!important;font-size:13px!important;opacity:1!important;visibility:visible!important" data-action="choose-answer" data-word-id="${a.id}" ${s.answered?'disabled':''}>${esc(q.type==='listen'?a.ru:a.lat+'  ·  '+a.cy)}</button>`).join('')}</div>${q.type==='listen'?'<p class="tiny muted" style="margin-top:12px">Сначала нажми «Прослушать», затем выбери значение слова.</p>':''}`;
return `<div class="eyebrow">${s.isReview?'ИНТЕРВАЛЬНОЕ ПОВТОРЕНИЕ':`ЗАНЯТИЕ ${s.day}`}</div><h1 class="page-title">${s.isReview?'Повторение слов':'Практика: '+esc(LESSONS[s.day-1][0])}</h1><p class="page-sub">Сосредоточься на смысле. Ввод допускает латиницу, кириллицу и распространённый вариант без диакритики.</p><section class="card lesson-exercise" style="max-width:800px;margin-top:22px"><div class="exercise-top"><span>ЗАДАНИЕ ${s.index+1} ИЗ ${s.questions.length}</span><span>${s.correct} правильных</span></div><div class="progressline"><span style="width:${(s.index/s.questions.length)*100}%"></span></div><div class="eyebrow">${q.type==='listen'?'АУДИРОВАНИЕ':q.type==='type'?'АКТИВНОЕ ВСПОМИНАНИЕ':'ВЫБЕРИ ПЕРЕВОД'}</div><div class="question-title">${q.type==='listen'?'Что означает услышанное слово?':q.type==='type'?`Как будет «${esc(w.ru)}» по-межславянски?`:`Что означает «${esc(w.lat)}»?`}</div><p class="question-hint">${q.type==='listen'?'Прослушай произношение и выбери перевод.':q.type==='type'?'Напиши латинский или кириллический вариант.':'Выбери самый точный перевод на русский.'}</p>${q.type==='listen'?`<div style="margin:0 0 14px"><button class="btn btn-light" data-action="speak-current">${icon('sound')} Прослушать слово</button></div>`:''}${body}${s.answered?`<div class="exercise-feedback"><b style="color:${s.lastCorrect?'#537c2b':'#b15c4f'}">${s.lastCorrect?'Верно!':'Почти. Правильный ответ: '+esc(w.lat)+' / '+esc(w.cy)}</b><div style="margin-top:4px">${esc(w.ru)} · ${esc(w.example)} — ${esc(w.exampleRu)}</div><button class="btn btn-primary btn-sm" style="margin-top:10px" data-action="next-question">Дальше ${icon('arrow')}</button></div>`:''}</section>${footer()}`}
function makeOptions(correct){let arr=[correct];while(arr.length<4){const w=WORDS[Math.floor(Math.random()*WORDS.length)];if(!arr.some(x=>x.id===w.id))arr.push(w)}return arr.sort(()=>Math.random()-.5)}
function answerWord(w,quality){const old=state.wordStats[w.id]||{level:0,seen:0,correct:0,due:0};old.seen++;if(quality){old.correct++;old.level=Math.min(6,old.level+1)}else{old.level=0;state.mistakes.push({id:w.id,at:Date.now()});if(state.mistakes.length>100)state.mistakes.shift()}const days=[0,1,3,7,14,30,60];old.due=quality?Date.now()+days[Math.max(1,old.level)]*86400000:Date.now();state.wordStats[w.id]=old;save()}
function checkLessonAnswer(value){const s=lessonSession,q=s.questions[s.index],w=q.word;let ans=fold(value),lat=fold(w.lat),cy=fold(w.cy),trans=fold(toLat(value));let ok=ans===lat||ans===cy||trans===lat;s.answered=true;s.lastCorrect=ok;if(ok){s.correct++;s.xp+=10;addXp(10)}else{s.xp+=2;answerWord(w,false);addXp(2)}if(ok)answerWord(w,true);save();render()}
function nextQuestion(){if(lessonSession.index<lessonSession.questions.length-1){lessonSession.index++;lessonSession.answered=false;lessonSession.lastCorrect=false;render()}else{lessonSession.finished=true;if(!lessonSession.isReview&&!state.completed.includes(lessonSession.day))state.completed.push(lessonSession.day);save();render()}}
function startLesson(){const questions=buildQuestions(activeLesson);questions.forEach(q=>{if(q.type!=='type')q.options=makeOptions(q.word)});lessonSession={day:activeLesson,questions,index:0,correct:0,xp:0,answered:false,lastCorrect:false,finished:false,isReview:false};render()}
function startReview(){currentView='learn';let words=dueWords();if(!words.length)words=WORDS.filter(w=>state.wordStats[w.id]?.level>0).slice(0,8);if(!words.length)words=lessonWords(getDay());if(!words.length)words=WORDS.slice(0,8);const chosen=words.slice(0,5);const types=['choice','type','listen','choice','type'];const questions=chosen.map((word,i)=>({type:types[i],word,options:null}));questions.forEach(q=>{if(q.type!=='type')q.options=makeOptions(q.word)});lessonSession={day:getDay(),questions,index:0,correct:0,xp:0,answered:false,lastCorrect:false,finished:false,isReview:true};render()}
function dictionaryPage(){const filtered=filterWords();const letters=['A','B','C','Č','D','DŽ','E','Ě','F','G','H','I','J','K','L','LJ','M','N','NJ','O','P','R','S','Š','T','U','V','Y','Z','Ž'];return `<div class="eyebrow">РАСШИРЕННЫЙ ЛОКАЛЬНЫЙ СЛОВАРЬ</div><h1 class="page-title">Словарь</h1><p class="page-sub">Ищи по межславянским буквам, кириллице или русскому значению. Подсказки появляются сразу — в обе стороны.</p><div class="dictionary-layout"><section><div class="searchbox">${icon('search')}<input id="dictSearch" placeholder="Например: prijatelj, друг, приј..." value="${esc(dictQuery)}" autocomplete="off"><span class="tiny muted">${filtered.length} слов</span></div><div class="dict-toolbar"><button class="filter-chip ${activeDictFilter==='all'?'active':''}" data-action="dict-filter" data-filter="all">Все части речи</button><button class="filter-chip ${activeDictFilter==='noun'?'active':''}" data-action="dict-filter" data-filter="noun">Существительные</button><button class="filter-chip ${activeDictFilter==='verb'?'active':''}" data-action="dict-filter" data-filter="verb">Глаголы</button><button class="filter-chip ${activeDictFilter==='other'?'active':''}" data-action="dict-filter" data-filter="other">Остальное</button><button class="filter-chip" data-action="clear-dict">Сбросить</button><button class="btn btn-light btn-sm" data-action="export-dictionary">Скачать CSV</button></div><div class="dict-results" id="dictResults">${renderDictResults(filtered)}</div></section><aside class="card dict-aside"><h3>Быстрый переход по буквам</h3><p class="tiny muted">Нажми букву, чтобы отфильтровать латинские заголовки.</p><div class="alphabet">${letters.map(l=>`<button class="alpha-key ${dictLetter===l?'active':''}" data-action="dict-letter" data-letter="${l}">${l}</button>`).join('')}</div><div class="tipbox"><b>Как устроен поиск</b><br>Сопоставляются латиница, кириллица и русский перевод. Можно вводить начало слова — например, <span class="mono">prij</span> или <span class="mono">дру</span>.</div><div class="tipbox"><b>О диакритике</b><br>В поиске можно опускать значки: <span class="mono">c/č</span>, <span class="mono">s/š</span>, <span class="mono">z/ž</span> различаются в правильном написании, но поиск старается помочь.</div><button class="btn btn-dark" style="width:100%;margin-top:13px" data-view="translator">Перейти к переводчику ${icon('arrow')}</button></aside></div>${footer()}`}
function filterWords(){let q=fold(dictQuery);return getDictionaryWords().filter(w=>{const pos=w.pos;let cat=activeDictFilter==='all'||(activeDictFilter==='noun'&&pos==='существительное')||(activeDictFilter==='verb'&&pos==='глагол')||(activeDictFilter==='other'&&pos!=='существительное'&&pos!=='глагол');let letter=!dictLetter||fold(w.lat).startsWith(fold(dictLetter))||(dictLetter==='D'&&w.lat.toLowerCase().startsWith('dž'));let forms=(EXTRA_FORMS[w.lat]||[]).join(' ');let hay=fold([w.lat,w.cy,w.ru,w.example,w.exampleRu,forms].join(' '));return cat&&letter&&(!q||hay.includes(q))})}
async function generateDictionaryWordImage(wordLatin,wordCyrillic,wordRussian,button){
 const latin=String(wordLatin||'').trim(),cyr=String(wordCyrillic||'').trim(),russian=String(wordRussian||'').trim();
 if(latin.length<2||!russian){toast('У этой карточки не хватает данных для иллюстрации.');return;}
 if(!window.medzuCloud?.getSession?.()?.user?.id){toast('Для создания иллюстраций войди в аккаунт Академии.');return;}
 if(!window.medzuCloud?.wikiAiGenerateImage){toast('Генератор иллюстраций ещё не подключён.');return;}
 const old=button?.textContent||'Создать рисунок';
 if(button){button.disabled=true;button.textContent='Создаём…';}
 const prompt='Создай одну чистую редакционную учебную иллюстрацию для карточки межславянского слова. Слово: '+latin+(cyr?' ('+cyr+')':'')+'. Значение по-русски: '+russian+'. Изобрази конкретное значение без букв, текста, подписей, логотипов и водяных знаков. Простая выразительная композиция, светлый нейтральный фон, мягкий естественный свет, понятный центральный объект.';
 try{
  const requestId=crypto.randomUUID();
  const result=await window.medzuCloud.wikiAiGenerateImage({
   prompt,wordLatin:latin,wordCyrillic:cyr,wordRussian:russian,
   requestId,idempotencyKey:requestId
  });
  if(!result?.url)throw new Error('Сервер не вернул иллюстрацию.');
  const wordRow=getDictionaryWords().find(item=>exactDictionaryKey(item.targetLatin||item.lat)===exactDictionaryKey(latin));
  if(wordRow){wordRow.imageUrl=result.url;wordRow.imagePrompt=prompt;}
  refreshDict();
  toast('Иллюстрация сохранена в карточке словаря.');
 }catch(error){
  if(button){button.disabled=false;button.textContent=old;}
  toast(error?.message||'Не удалось создать иллюстрацию.');
 }
}
function renderDictResults(words){
 if(!words.length)return '<div class="empty-state">Ничего не найдено. Попробуй другое написание или русский синоним.</div>';
 return words.map(w=>{
  const image=String(w.imageUrl||'');
  const thumb=image.startsWith('https://')?'<img class="dict-entry-image" src="'+esc(image)+'" alt="Иллюстрация к слову '+esc(w.lat)+'" loading="lazy">':'<span class="dict-entry-image dict-entry-image-empty" aria-hidden="true">✦</span>';
  const canIllustrate=String(w.lat||'').trim().length>=2&&String(w.ru||'').trim().length>=1;
  const illustrate=canIllustrate
    ?'<button class="dict-illustrate-button" title="'+(image?'Обновить иллюстрацию':'Создать иллюстрацию')+'" data-action="generate-word-image" data-word="'+esc(w.lat)+'" data-cyr="'+esc(w.cy)+'" data-meaning="'+esc(w.ru)+'">'+(image?'Обновить рисунок':'Создать рисунок')+'</button>'
    :'';
  return '<div class="dict-entry dict-entry-v48"><div class="dict-entry-main"><span class="pos">'+esc(w.pos)+'</span><div class="isv">'+esc(w.lat)+'</div><div class="cyrl">'+esc(w.cy)+'</div></div><div class="dict-entry-copy"><div class="ru">'+esc(w.ru)+'</div><div class="dict-example">'+esc(w.example)+' · '+esc(w.exampleRu)+'</div>'+illustrate+'</div><div class="dict-entry-media">'+thumb+'<button title="Прослушать" data-action="speak-word" data-id="'+esc(w.id)+'">'+icon('sound')+'</button></div></div>';
 }).join('');
}
function refreshDict(){const r=document.getElementById('dictResults');if(r)r.innerHTML=renderDictResults(filterWords());const n=document.querySelector('.searchbox .tiny');if(n)n.textContent=filterWords().length+' слов';document.querySelectorAll('[data-action="dict-letter"]').forEach(b=>b.classList.toggle('active',b.dataset.letter===dictLetter));}
function translateWord(token,direction){const original=token;const trim=token.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,'');if(!trim)return {out:original,known:true};const f=fold(trim),words=getDictionaryWords();let found=null;if(direction==='ru-isv'){
 found=words.find(w=>w.ru.split(/[;,]/).some(a=>fold(a)===f))||words.find(w=>(EXTRA_FORMS[w.lat]||[]).some(a=>fold(a)===f));
 if(!found){const partial=words.find(w=>fold(w.ru).startsWith(f)&&f.length>=3);if(partial)found=partial;}
 if(found){let out=state.settings.script==='cyr'?found.cy:found.lat; if(state.settings.script==='both')out=found.lat;return {out,known:true,word:found,extra:state.settings.script==='both'?found.cy:null};}
}else{
 const lat=fold(trim),asLat=fold(toLat(trim));found=words.find(w=>fold(w.lat)===lat||fold(w.cy)===lat||fold(w.lat)===asLat||fold(w.cy)===fold(toCyr(trim)));
 if(found)return {out:found.ru,known:true,word:found};
}
 return {out:original,known:false};}
function translateText(text,direction){const normalized=fold(text);let phrase=PHRASES.find(p=>fold(direction==='ru-isv'?p.ru:p.lat)===normalized||fold(direction==='ru-isv'?p.ru:p.cy)===normalized);
 if(phrase){const rendered=direction==='ru-isv'?(state.settings.script==='cyr'?phrase.cy:state.settings.script==='both'?phrase.lat+'\n'+phrase.cy:phrase.lat):phrase.ru;return {html:esc(rendered).replace(/\n/g,'<br>'),unknown:0,phrase:true,note:phrase.note};}
 const regex=/[\p{L}]+(?:[’'-][\p{L}]+)?|[^\p{L}]+/gu;let unknown=0,all=[];let out='';for(const tok of text.match(regex)||[]){if(/^\p{L}/u.test(tok)){let r=translateWord(tok,direction);if(!r.known){unknown++;out+=`<span class="unknown" title="Пока нет в учебном словаре">${esc(r.out)}</span>`}else{out+=esc(r.out);if(state.settings.script==='both'&&direction==='ru-isv'&&r.extra)out+=`<span class="muted tiny"> (${esc(r.extra)})</span>`}all.push(r)}else out+=esc(tok)}return {html:out,unknown,phrase:false,note:unknown?'Подчёркнутые фрагменты не найдены в локальном учебном словаре и оставлены без перевода.':'Все слова сопоставлены по учебному словарю.'};}
function translatorPage(){return `<div class="eyebrow">ПРАКТИЧЕСКИЙ ИНСТРУМЕНТ</div><h1 class="page-title">Переводчик</h1><p class="page-sub">Прямой локальный перевод на основе учебного словаря и набора готовых фраз. Незнакомые слова не выдумываются — они отмечаются.</p><div class="translation-tabs"><button class="${state.translatorMode==='ru-isv'?'active':''}" data-action="translate-mode" data-mode="ru-isv">Русский → межславянский</button><button class="${state.translatorMode==='isv-ru'?'active':''}" data-action="translate-mode" data-mode="isv-ru">Межславянский → русский</button></div><div class="translate-grid"><section class="card translate-panel"><div class="panel-label">${state.translatorMode==='ru-isv'?'РУССКИЙ ТЕКСТ':'МЕЖСЛАВЯНСКИЙ ТЕКСТ'}<span>ВВОД</span></div><textarea class="field" id="translateInput" placeholder="${state.translatorMode==='ru-isv'?'Напиши: Привет, мой друг!':'Napiši: Zdravo, moj prijatelj!'}"></textarea><div class="translate-actions"><button class="btn btn-primary" data-action="translate-now">Перевести ${icon('arrow')}</button><button class="btn btn-light" data-action="clear-translate">Очистить</button></div><div class="phrase-suggestions">${PHRASES.map(p=>`<button data-action="fill-phrase" data-phrase="${esc(p.ru)}">${esc(p.ru)}</button>`).join('')}</div></section><section class="card translate-panel"><div class="panel-label">ПЕРЕВОД<span id="translationStatus">ОЖИДАЕТ ВВОДА</span></div><div class="translate-out" id="translateOutput"><span class="muted">Твой перевод появится здесь. Для русского ввода приложение покажет межславянский вариант; при настройке «обе письменности» — также кириллицу.</span></div><div class="result-meta" id="translationNote">Переводчик не заменяет проверку падежей, согласования и глагольного вида.</div><div class="translate-actions"><button class="btn btn-light" data-action="copy-translation">${icon('copy')} Копировать результат</button><button class="btn btn-light" data-action="speak-translation">${icon('sound')} Озвучить</button></div></section></div><div class="tipbox" style="margin-top:16px"><b>Важно:</b> это честный автономный переводчик-ассистент для коротких фраз из встроенного словаря. Он переводит известные слова и фразы, сохраняет порядок исходных слов и помечает незнакомые. Он не выполняет полноценный синтаксический перевод и не должен считаться машинным переводчиком свободного текста.</div>${footer()}`}
let lastTranslationText='',lastTranslationSpeech='';
function performTranslation(){const text=document.getElementById('translateInput')?.value||'';const dir=state.translatorMode;if(!text.trim()){toast('Сначала введи текст.');return}const result=translateText(text,dir);lastTranslationText=result.html.replace(/<[^>]*>/g,'');lastTranslationSpeech=lastTranslationText;document.getElementById('translateOutput').innerHTML=`<div class="translation-result">${result.html}</div>`;document.getElementById('translationStatus').textContent=result.phrase?'ФРАЗА':'ГОТОВО';document.getElementById('translationNote').textContent=result.note+(result.unknown?` Не распознано: ${result.unknown}.`:'');}
const SPEAK_SAMPLES=[{text:'Zdravo, kako se imaš?',cy:'Здраво, како се имаш?',ru:'Привет, как дела?'},{text:'Ja uču medžuslovjansky jezyk.',cy:'Ја учу меджусловјански језык.',ru:'Я учу межславянский язык.'},{text:'Hvala za tvoju pomoć.',cy:'Хвала за твоју помоћ.',ru:'Спасибо за твою помощь.'},{text:'Gdě jest dobra kniga?',cy:'Где јест добра книга?',ru:'Где хорошая книга?'},{text:'Ja ne razuměju, prosim, govori pomalje.',cy:'Ја не разумеју, просим, говори помаље.',ru:'Я не понимаю, пожалуйста, говори медленнее.'},{text:'Moje ime jest...',cy:'Моје име јест...',ru:'Меня зовут…'}];
function speakPage(){const sample=SPEAK_SAMPLES[speakIndex%SPEAK_SAMPLES.length];const hasRec=!!(window.SpeechRecognition||window.webkitSpeechRecognition);return `<div class="eyebrow">СЛУШАЙ · ПОВТОРЯЙ · СРАВНИВАЙ</div><h1 class="page-title">Произношение</h1><p class="page-sub">Сначала слушай модель, затем произноси вслух. Межславянский допускает разные славянские акценты — важнее ясность и узнаваемость.</p><div class="speak-layout"><section class="card speak-stage"><div class="sound-wave">${icon('mic2')}</div><div class="eyebrow">ФРАЗА ${speakIndex+1} / ${SPEAK_SAMPLES.length}</div><div class="target-word">${esc(sample.text)}</div><div class="target-cyr">${esc(sample.cy)}</div><div class="target-meaning">${esc(sample.ru)}</div><div class="speak-controls"><button class="btn btn-primary" data-action="play-sample">${icon('sound')} Прослушать</button><button class="btn btn-dark" data-action="record-sample" ${hasRec?'':'disabled'}>${icon('mic')} Произнести и проверить</button><button class="btn btn-light" data-action="next-sample">Следующая фраза ${icon('arrow')}</button></div><div class="speech-result" id="speechResult"><b>Проверка произношения</b><p>${hasRec?'Нажми на микрофон и произнеси фразу. Браузер покажет, что он распознал.':'В этом браузере нет Web Speech Recognition. Ты всё равно можешь слушать образец и тренироваться самостоятельно.'}</p></div><div class="tipbox" style="text-align:left"><b>Что именно проверяется?</b><br>Распознавание речи пытается записать услышанные слова, а приложение сравнивает их с целевой фразой. Это ориентир, не лабораторная оценка звуков: микрофон, акцент и язык распознавания заметно влияют на результат.</div></section><aside class="card speak-settings"><h3>Настройки речи</h3><div class="setting-row"><label for="voiceLang">Язык синтезатора / распознавания</label><select class="select-field" id="voiceLang"><option value="ru-RU" ${state.settings.voice==='ru-RU'?'selected':''}>Русский — удобная стартовая опора</option><option value="pl-PL" ${state.settings.voice==='pl-PL'?'selected':''}>Польский</option><option value="cs-CZ" ${state.settings.voice==='cs-CZ'?'selected':''}>Чешский</option><option value="sr-RS" ${state.settings.voice==='sr-RS'?'selected':''}>Сербский</option><option value="hr-HR" ${state.settings.voice==='hr-HR'?'selected':''}>Хорватский</option><option value="sk-SK" ${state.settings.voice==='sk-SK'?'selected':''}>Словацкий</option></select></div><div class="tipbox">У межславянского нет единственного обязательного этнического акцента и отдельный синтезатор может быть недоступен. Озвучка использует выбранный установленный голос устройства как приближение.</div><h3 style="margin-top:19px">Тренируй сложные звуки</h3><div class="sample-list"><div class="sample-item"><div><b>Č · Š · Ž</b><small>ч · ш · ж — три контрастных звука</small></div><button data-action="speak-text" data-text="Čas, šum, žaba">${icon('sound')}</button></div><div class="sample-item"><div><b>J · H · Ě</b><small>й · х · йэ/е — не путай буквы</small></div><button data-action="speak-text" data-text="jezyk, hleb, dělo">${icon('sound')}</button></div><div class="sample-item"><div><b>R · LJ · NJ</b><small>р · мягкое ль · мягкое нь</small></div><button data-action="speak-text" data-text="ruka, ljubiti, njiva">${icon('sound')}</button></div></div><div class="tipbox"><b>Небольшой ориентир:</b> ударение достаточно свободное. В учебных материалах часто рекомендуют третью с конца слога как удобную общую модель, но это не жёсткое правило.</div></aside></div>${footer()}`}
function speak(text,lang){if(!('speechSynthesis'in window)){toast('Озвучивание не поддерживается этим браузером.');return}window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang||state.settings.voice||'ru-RU';u.rate=.82;u.pitch=1;const voices=window.speechSynthesis.getVoices();const v=voices.find(x=>x.lang.toLowerCase()===u.lang.toLowerCase())||voices.find(x=>x.lang.toLowerCase().startsWith(u.lang.slice(0,2).toLowerCase()));if(v)u.voice=v;window.speechSynthesis.speak(u)}
function startRecording(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast('Распознавание речи недоступно.');return}const rec=new SR();rec.lang=state.settings.voice||'ru-RU';rec.interimResults=false;rec.maxAlternatives=3;const target=SPEAK_SAMPLES[speakIndex].text;const out=document.getElementById('speechResult');out.innerHTML='<b>Слушаю…</b><p>Произнеси всю фразу обычным голосом.</p>';rec.onresult=e=>{const got=e.results[0][0].transcript;lastRecognition=got;let a=fold(target),b=fold(toLat(got)),c=fold(got);let score=similarity(a,b),score2=similarity(a,c);const best=Math.max(score,score2);out.innerHTML=`<b>Распознано браузером</b><p>«${esc(got)}»</p><div class="score-number">${best}% совпадения</div><p>${best>85?'Хорошо! Повтори ещё раз, стараясь сохранить ясность звуков.':best>55?'Часть фразы распознана. Замедли темп и произнеси ударные слоги отчётливее.':'Распознавание не уловило фразу. Проверь микрофон, попробуй другой язык распознавания или повтори медленнее.'}</p><p class="tiny muted">Сравнение текста приблизительное; оно не является оценкой фонетики.</p>`;};rec.onerror=e=>{out.innerHTML=`<b>Не удалось распознать речь</b><p>${esc(e.error||'Ошибка микрофона')}. Проверь разрешение на микрофон и попробуй ещё раз.</p>`};rec.onend=()=>{};try{rec.start()}catch(e){out.innerHTML='<b>Не удалось начать запись</b><p>Закрой другую запись с микрофона и попробуй снова.</p>'}}
function similarity(a,b){if(!a.length||!b.length)return 0;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}return Math.max(0,Math.round((1-prev[b.length]/Math.max(a.length,b.length))*100))}
function nvidiaTutorCard(){
 const session=window.medzuCloud?.getSession?.();const signedIn=Boolean(session?.access_token);
 const tier=selectedSlovoTier(),enabled=slovoAiEnabled();
 const ready=tier==='ultra'?slovoAiStatusCache?.ultraConfigured:tier==='pro'?slovoAiStatusCache?.proConfigured:slovoAiStatusCache?.flashConfigured;
 const ultra=slovoAiStatusCache?.ultraConfigured?'<button type="button" class="slovo-model-card '+(tier==='ultra'?'active':'')+'" data-action="slovo-tier" data-tier="ultra"><span class="slovo-model-name">Slovo AI V1 Ultra</span><strong>Экспертный режим</strong><small>Nemotron 3 Ultra 550B · только доверенные аккаунты</small></button>':'';
 return '<section class="card pad ai-connect-card" style="margin-top:14px">'+
  '<div class="slovo-ai-heading"><div><b style="font-size:14px">Slovo AI · V1.5 + V1 Ultra</b><p class="tiny muted">V1.5 Flash/Pro — универсальная работа и языковая специализация; V1 Ultra — экспертные многошаговые задачи</p></div><span class="tag" id="slovoAiStatus">'+(ready?(enabled?'AI включён':'Готов к включению'):'Ожидает настройки')+'</span></div>'+
  '<div class="slovo-model-grid">'+
   '<button type="button" class="slovo-model-card '+(tier==='flash'?'active':'')+'" data-action="slovo-tier" data-tier="flash"><span class="slovo-model-name">Slovo AI V1.5 Flash</span><strong>Быстрый режим</strong><small>Nemotron 3.5 Lightning 30B · короткие объяснения и ежедневные вопросы</small></button>'+
   '<button type="button" class="slovo-model-card '+(tier==='pro'?'active':'')+'" data-action="slovo-tier" data-tier="pro"><span class="slovo-model-name">Slovo AI V1.5 Pro</span><strong>Углублённый режим</strong><small>Nemotron 3.5 Super VL 120B · сложная грамматика и длинные разборы</small></button>'+ultra+
  '</div>'+
  '<div id="slovoKnowledgeAdminTools" class="slovo-knowledge-admin-tools"></div>'+
  '<div class="tipbox" style="margin-top:12px"><b>Перед включением AI</b><p class="tiny muted">В NVIDIA отправятся вопрос, до 10 последних реплик текущего аккаунта, учебные примеры и краткая сводка прогресса. Не отправляй пароли и секреты. В trial-режиме NVIDIA может записывать запросы и ответы. Для обычных аккаунтов действует дневная квота; у администратора внутренний счётчик Академии не блокирует запросы, но все операции учитываются в журнале.</p></div>'+
  '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px"><button class="btn '+(enabled?'btn-outline':'btn-primary')+'" data-action="toggle-slovo-ai" '+(!signedIn?'disabled':'')+'>'+(enabled?'Выключить Slovo AI':'Включить Slovo AI')+'</button><button class="btn btn-light btn-sm" data-action="refresh-slovo-ai-status">Проверить подключение</button></div>'+
  '<p id="slovoAiServerStatus" class="tiny muted" aria-live="polite" style="margin:10px 0 0">'+(!signedIn?'Сначала войди в аккаунт.':(ready?(enabled?'AI включён для этого аккаунта.':'Модель доступна после явного согласия.'):'Проверяю серверную настройку…'))+'</p>'+
  '<p class="tiny muted">Ключи Flash и Pro хранятся только в Supabase Secrets. Ultra дополнительно закрыта отдельным списком UUID, проверяемым на сервере.</p>'+
 '</section>';
}
function tutorBubbleMarkup(message){
 const role=message.role==='user'?'user':'bot';
 const provider=message.provider==='flash'?'SLOVO V1 FLASH':message.provider==='ultra'?'SLOVO V1 ULTRA':message.provider==='pro'||message.provider==='nvidia'?'SLOVO V1 PRO':message.provider==='local'?'SLOVO OFFLINE':'SLOVO';
 const body=role==='user'?esc(message.text).replace(/\n/g,'<br>'):renderTutorMarkdown(message.text);
 return '<div class="bubble '+role+'"><small>'+(role==='user'?'ТЫ':provider)+'</small>'+body+'</div>';
}
function appendTutorBubble(message){
 const container=document.getElementById('chatMessages');if(!container)return null;
 container.insertAdjacentHTML('beforeend',tutorBubbleMarkup(message));
 const node=container.lastElementChild;container.scrollTop=container.scrollHeight;return node;
}
function updateTutorBubble(node,message){if(node)node.innerHTML=tutorBubbleMarkup(message)}
function scrollTutorChatToBottom(){const container=document.getElementById('chatMessages');if(container)container.scrollTop=container.scrollHeight}
function buildSlovoStudentContext(){
 const due=dueWords().slice(0,8).map(w=>w.lat+' — '+w.ru);
 const mistakes=state.mistakes.slice(-8).reverse().map(item=>WORDS[item.id]).filter(Boolean).map(w=>w.lat+' — '+w.ru);
 const v45Done=Array.isArray(state.v45?.completed)?state.v45.completed.length:0;
 return ['Маршрут: день '+getDay()+' из 30; завершено базовых дней: '+state.completed.length+'.','Завершено дополнительных занятий: '+v45Done+'.','XP: '+state.xp+'. Письменность: '+state.settings.script+'.','Слова на повторение: '+(due.join(', ')||'пока нет')+'.','Недавние ошибки в словах: '+(mistakes.join(', ')||'пока не зафиксированы')+'.','Помогай на следующем посильном шаге, не перегружай новыми темами.'].join('\n').slice(0,2200);
}
function buildSlovoLessonContext(question){
 const queryTokens=fold(question).match(/[a-zа-яј]{3,}/g)||[];
 const selected=getDictionaryWords().filter(word=>{
  const forms=[word.lat,word.cy,...String(word.ru).split(/[;,]/)].map(fold);
  return queryTokens.some(token=>forms.some(form=>form===token||form.includes(token)||token.includes(form)));
 }).slice(0,6);
 const phrases=PHRASES.filter(phrase=>[phrase.lat,phrase.cy,phrase.ru].some(value=>fold(value)&&fold(question).includes(fold(value)))).slice(0,3);
 const lines=[];
 for(const word of selected)lines.push(word.lat+' / '+word.cy+' — '+word.ru+' ('+word.pos+')');
 for(const phrase of phrases)lines.push(phrase.lat+' / '+phrase.cy+' — '+phrase.ru);
 return lines.join('\n').slice(0,1800);
}
function tutorPage(){
 ensureChatOwner();
 const chat=state.chat.length?state.chat:[{role:'bot',provider:'local',text:'Привет! Я Slovo Offline — локальный режим Академии. При подключении Slovo AI V1.5 Flash, V1.5 Pro или V1 Ultra доступны общие знания модели и проверенная база Академии. Межславянский — основная специализация, но можно спрашивать и о других темах.'}];
 const mode=state.tutorMode||'all';
 return '<div class="eyebrow">ОБЩИЙ AI-ПОМОЩНИК · V1.5 / V1 ULTRA</div>'+
 '<h1 class="page-title">Slovo AI</h1><p class="page-sub">Два поколения моделей: V1.5 Flash и Pro для повседневных и сложных задач; V1 Ultra — для глубокого экспертного анализа.</p>'+
 '<div class="tutor-status"><div class="status-mark">S</div><div><b>Учебная память привязана к текущему аккаунту</b><p>Slovo получает только текущий диалог, выбранные материалы курса и краткую сводку твоего прогресса. Другие пользователи и их диалоги недоступны.</p></div></div>'+
 '<div class="tutor-modebar"><button class="tutor-mode '+(mode==='all'?'active':'')+'" data-action="tutor-mode" data-mode="all">Общий помощник + межславянский</button><button class="tutor-mode '+(mode==='language'?'active':'')+'" data-action="tutor-mode" data-mode="language">Межславянский</button><button class="tutor-mode '+(mode==='daily'?'active':'')+'" data-action="tutor-mode" data-mode="daily">Повседневное</button></div>'+
 nvidiaTutorCard()+
 '<section id="adminDictionaryPanel" class="card pad admin-dict-panel" hidden></section>'+
 '<div class="tutor-chat-wrap"><section class="card chat-card"><div class="chat-top"><div class="tutor-avatar">'+icon('spark')+'</div><div><h3>Slovo AI · универсальный помощник</h3><p><span class="online-dot"></span>334 черновых слов · '+PHRASES.length+' фраз · V1.5 Flash / Pro / V1 Ultra</p></div></div>'+
 '<div class="chat-messages" id="chatMessages">'+chat.map(tutorBubbleMarkup).join('')+'</div>'+
 '<form class="chat-compose" id="chatForm"><input id="chatInput" placeholder="Спроси о грамматике, словах, ошибке или любой теме…" autocomplete="off"><button class="btn btn-primary" type="submit">Отправить '+icon('arrow')+'</button></form></section>'+
 '<aside class="tutor-side-stack"><section class="card pad"><h3 style="font-size:13px;margin:0 0 8px">Межславянский</h3><div class="quick-prompt-grid"><button data-action="ask-prompt" data-prompt="Объясни разницу между винительным и родительным падежом с примерами на латинице и кириллице.">Падежи на примерах</button><button data-action="ask-prompt" data-prompt="Объясни сложные звуки č, š, ž, j и h и приведи слова.">Сложные звуки</button><button data-action="ask-prompt" data-prompt="Разбери мои недавние ошибки и предложи мини-план повторения.">Мои ошибки</button><button data-action="ask-prompt" data-prompt="Помоги составить полезную фразу на межславянском.">Полезная фраза</button></div></section>'+
 '<section class="card pad"><h3 style="font-size:13px;margin:0 0 8px">Свободные вопросы</h3><p class="tiny muted">Спрашивай не только по готовым темам. Slovo может объяснять, сравнивать, приводить примеры и задавать уточняющие вопросы. Для свежих фактов модель должна честно отмечать ограничения.</p></section>'+
 '<section class="tutor-capability"><h4>Как используется память</h4><ul><li>Текущий диалог — до 10 последних реплик.</li><li>Прогресс — выполненные занятия, повторения и недавние ошибки.</li><li>Учебная база — только одобренные материалы Академии и релевантные примеры.</li></ul></section>'+
 '</aside></div>';
}
async function toggleSlovoAI(){
 const session=window.medzuCloud?.getSession?.();if(!session?.access_token){toast('Сначала войди в аккаунт.');setView('account');return}
 const tier=selectedSlovoTier(),name=tier==='ultra'?'Ultra':tier==='pro'?'Pro':'Flash';
 if(slovoAiEnabled()){
  localStorage.removeItem('medzu_slovo_ai_enabled_user');localStorage.removeItem('medzu_slovo_ai_enabled_tier');toast('Slovo AI выключен. Доступен локальный режим.');
  const status=document.getElementById('slovoAiServerStatus');if(status)status.textContent='AI выключен для этого аккаунта.';
  const badge=document.getElementById('slovoAiStatus');if(badge)badge.textContent='Offline';
  const button=document.querySelector('[data-action="toggle-slovo-ai"]');if(button)button.textContent='Включить Slovo AI';return;
 }
 let status=slovoAiStatusCache;
 if(!status){try{status=await window.medzuCloud.getSlovoAiStatus();slovoAiStatusCache=status}catch(e){toast('Не удалось проверить сервер: '+e.message);return}}
 const configured=tier==='ultra'?status.ultraConfigured:tier==='pro'?status.proConfigured:status.flashConfigured;
 if(!configured){toast(tier==='ultra'?'Ultra доступна только доверенным аккаунтам.':'Выбранная модель ещё не настроена на сервере.');return}
 const quotaNotice=status.adminUnlimited===true?'Внутреннего дневного лимита Академии для администратора нет; запросы всё равно учитываются в журнале.':('Внутренний лимит — '+String(status.dailyLimit||10)+' запросов в день.');
 const accepted=confirm('Включить Slovo V1 '+name+'? В NVIDIA отправятся вопрос, до 10 последних реплик текущего аккаунта, учебные примеры и сводка прогресса. Не отправляй пароли и секреты. В trial-режиме провайдер может записывать запросы и ответы. '+quotaNotice);
 if(!accepted)return;
 localStorage.setItem('medzu_slovo_ai_enabled_user',session.user.id);localStorage.setItem('medzu_slovo_ai_enabled_tier',tier);
 toast('Slovo V1 '+name+' включён.');
 const statusEl=document.getElementById('slovoAiServerStatus');if(statusEl)statusEl.textContent='AI включён для этого аккаунта.';
 const badge=document.getElementById('slovoAiStatus');if(badge)badge.textContent='AI включён';
 const button=document.querySelector('[data-action="toggle-slovo-ai"]');if(button)button.textContent='Выключить Slovo AI';
}
async function syncSlovoKnowledge(){
 const button=document.querySelector('[data-action="sync-slovo-knowledge"]');
 const status=document.getElementById('slovoKnowledgeSyncStatus');
 if(button){button.disabled=true;button.textContent='Индексируем материалы…';}
 if(status)status.textContent='Подготавливаем общий индекс: все проверенные словарные записи, опубликованные статьи Wiki и одобренные учебные примеры.';
 try{
  const result=await window.medzuCloud.syncSlovoKnowledge(progress=>{
   if(status){
    const vectorNote=progress.semanticAvailable?' · векторные представления BGE-M3':' · полнотекстовый индекс';
    status.textContent='Словарь: '+String(progress.dictionaryProcessed||0)+' / '+String(progress.dictionaryTotal||0)+
      ' · Wiki в базе: '+String(progress.wikiIndexed||0)+' фрагм. (новых: '+String(progress.wikiSynced||0)+')'+
      ' · учебные примеры: '+String(progress.trainingIndexed||0)+' (новых: '+String(progress.trainingSynced||0)+')'+vectorNote;
   }
   if(button&&progress.semanticAvailable&&progress.dictionaryRemaining>0){
    button.textContent='Индексируем словарь '+String(progress.dictionaryProcessed||0)+'/'+String(progress.dictionaryTotal||0)+' · осталось '+String(progress.dictionaryRemaining||0);
   }
  });
  const mode=result.semanticAvailable?'семантический + полнотекстовый':'полнотекстовый (без внешней модели)';
  const message='В базе '+String(result.indexed||0)+' фрагментов знаний; словарь обработан: '+
    String(result.dictionaryProcessed||0)+' / '+String(result.dictionaryTotal||0)+'. Режим поиска: '+mode+'.';
  if(status)status.textContent=message;
  toast('Индекс Slovo обновлён. '+message);
 }catch(error){
  if(status)status.textContent='Индексация остановлена: '+String(error?.message||error)+'. Полнотекстовый индекс продолжает работать.';
  toast('Не удалось завершить векторную индексацию: '+String(error?.message||error));
 }finally{
  if(button){button.disabled=false;button.textContent='Обновить индекс знаний';}
 }
}

function selectSlovoTier(tier){
 if(!['flash','pro','ultra'].includes(tier))return;
 const session=window.medzuCloud?.getSession?.();if(!session?.user?.id){toast('Войди в аккаунт, чтобы выбрать модель.');return}
 if(tier==='ultra'&&slovoAiStatusCache?.ultraConfigured!==true){toast('Ultra доступна только доверенным аккаунтам.');return}
 if(selectedSlovoTier()!==tier&&localStorage.getItem('medzu_slovo_ai_enabled_user')===session.user.id){localStorage.removeItem('medzu_slovo_ai_enabled_user');localStorage.removeItem('medzu_slovo_ai_enabled_tier');toast('Для новой модели подтверди передачу данных ещё раз.')}
 localStorage.setItem('medzu_slovo_ai_tier',tier);localStorage.setItem('medzu_slovo_ai_tier_user',session.user.id);
 document.querySelectorAll('.slovo-model-card').forEach(card=>card.classList.toggle('active',card.dataset.tier===tier));
 void refreshSlovoAiStatus();
}
async function sendChat(q){
 q=String(q||'').trim();if(!q)return;ensureChatOwner();
 const session=window.medzuCloud?.getSession?.();const tier=selectedSlovoTier();const modelName=tier==='ultra'?'Ultra':tier==='pro'?'Pro':'Flash';
 const useAI=slovoAiEnabled()&&Boolean(session?.user?.id);
 const history=state.chat.slice(-10).filter(m=>m&&['user','bot'].includes(m.role)&&typeof m.text==='string'&&m.text!=='Думаю…').map(m=>({role:m.role==='bot'?'assistant':'user',content:m.text.slice(0,900)}));
 const userMessage={role:'user',text:q};state.chat.push(userMessage);if(state.chat.length>40)state.chat=state.chat.slice(-40);
 appendTutorBubble(userMessage);
 if(!useAI){const reply={role:'bot',provider:'local',text:tutorReply(q)};state.chat.push(reply);save();appendTutorBubble(reply);scrollTutorChatToBottom();return}
 const pending={role:'bot',provider:tier,text:'Slovo AI '+modelName+' обрабатывает вопрос…'};state.chat.push(pending);save();
 const pendingNode=appendTutorBubble(pending);
 try{
  const payload=buildSlovoAiPayload({tier,message:q,history,mode:state.tutorMode||'all',lessonContext:buildSlovoLessonContext(q),studentContext:buildSlovoStudentContext()});
  const result=await window.medzuCloud.askSlovoAi(payload);
  const quotaLabel=result.unlimited===true||result.limit===-1?'Внутренний лимит не применяется; использование журналируется.':'Использовано '+String(result.used||'?')+' из '+String(result.limit||10)+' запросов сегодня.';
  pending.text=String(result.answer||'Модель не вернула текст.')+'\n\n'+('Slovo AI '+modelName)+' · '+quotaLabel;
  pending.provider=tier;
 }catch(error){pending.provider='local';pending.text='Slovo AI временно недоступен: '+String(error?.message||error)+'\n\nПерехожу в локальный режим.\n\n'+tutorReply(q)}
 if(state.chat.length>40)state.chat=state.chat.slice(-40);save();updateTutorBubble(pendingNode,pending);scrollTutorChatToBottom();
}
function renderAdminDictionaryPanel(){
 const targetOptions=getDictionaryWords().slice().sort((a,b)=>a.lat.localeCompare(b.lat)).map(w=>'<option value="'+esc(w.targetLatin||w.lat)+'">'+esc(w.lat)+' — '+esc(w.ru)+'</option>').join('');
 const pending=dictionaryAdminState.proposals.length?dictionaryAdminState.proposals.map(p=>{
  const e=p.proposed_entry||{};
  return '<article class="admin-proposal"><div class="admin-proposal-head"><span class="tag">'+(p.operation==='add'?'Новое слово':'Исправление')+'</span><span class="tiny muted">'+esc(new Date(p.created_at).toLocaleString('ru-RU'))+'</span></div><h4>'+esc(e.latin||'')+' · '+esc(e.cyrillic||'')+'</h4><p><b>'+esc(e.russian||'')+'</b> <span class="muted">('+esc(e.part_of_speech||'')+')</span></p><p class="tiny">'+esc(e.example_isv||'')+' — '+esc(e.example_ru||'')+'</p><p class="tiny muted">'+esc(p.rationale||'')+'</p>'+(Array.isArray(p.uncertainties)&&p.uncertainties.length?'<p class="admin-warning">Нужно проверить: '+esc(p.uncertainties.join('; '))+'</p>':'')+'<p class="tiny muted">Источник/контекст: '+esc(p.source_note||'')+'</p><div class="admin-actions"><button class="btn btn-primary btn-sm" data-action="admin-dictionary-review" data-id="'+esc(p.id)+'" data-decision="approve">Одобрить</button><button class="btn btn-light btn-sm" data-action="admin-dictionary-review" data-id="'+esc(p.id)+'" data-decision="reject">Отклонить</button></div></article>';
 }).join(''):'<p class="tiny muted">Пока нет предложений на проверку.</p>';
 const audit=dictionaryAdminState.audit.length?dictionaryAdminState.audit.map(a=>{
  const canRollback=['approved_add','approved_edit'].includes(a.action)&&!a.rolled_back_at;
  const label={approved_add:'Добавлено слово',approved_edit:'Изменено слово',rejected:'Предложение отклонено',rollback:'Изменение отменено'}[a.action]||a.action;
  return '<div class="admin-audit-row"><div><b>'+esc(label)+'</b><small>'+esc(a.entity_key||'')+' · '+esc(new Date(a.created_at).toLocaleString('ru-RU'))+'</small></div>'+(canRollback?'<button class="btn btn-light btn-sm" data-action="admin-dictionary-rollback" data-id="'+esc(a.id)+'">Откатить</button>':a.rolled_back_at?'<span class="tag">Откат выполнен</span>':'')+'</div>';
 }).join(''):'<p class="tiny muted">Журнал пока пуст.</p>';
 const training=dictionaryAdminState.trainingExamples||[];
 const trainingMarkup=training.map(example=>{
  const statusLabel={pending:'Ожидает проверки',approved:'Одобрено',rejected:'Отклонено'}[example.status]||example.status;
  return '<article class="training-example"><div class="admin-proposal-head"><span class="tag">'+esc(statusLabel)+'</span><span class="tiny muted">'+esc(example.target_tier||'all')+'</span></div><h4>'+esc(example.prompt)+'</h4><p>'+esc(example.expected_answer).replace(/\n/g,'<br>')+'</p><p class="tiny muted">Источник: '+esc(example.source_note)+'</p>'+(example.status==='pending'?'<div class="training-actions"><button class="btn btn-primary btn-sm" data-action="slovo-training-review" data-id="'+esc(example.id)+'" data-decision="approve">Одобрить</button><button class="btn btn-light btn-sm" data-action="slovo-training-review" data-id="'+esc(example.id)+'" data-decision="reject">Отклонить</button></div>':'')+'</article>';
 }).join('')||'<p class="tiny muted">Пока нет эталонных примеров. Добавь первые проверенные вопросы и ответы.</p>';
 return '<div class="admin-panel-head"><div><span class="eyebrow">ЗАКРЫТЫЙ РЕЖИМ</span><h3>Редакция Академии</h3><p class="tiny muted">Только администратор может утверждать словарь и эталонные ответы Slovo. Сообщения учеников не добавляются сюда автоматически.</p></div><span class="tag">ADMIN</span></div>'+
 '<form id="adminDictionaryForm" class="admin-dictionary-form">'+
 '<label>Что сделать?<select id="adminDictOperation" class="select-field"><option value="add">Предложить новое слово</option><option value="edit">Исправить существующую запись</option></select></label>'+
 '<label id="adminDictTargetWrap" hidden>Какое слово исправить?<select id="adminDictTarget" class="select-field">'+targetOptions+'</select></label>'+
 '<label>Задача для ИИ<textarea id="adminDictRequest" class="field admin-textarea" required maxlength="1200" placeholder="Например: предложи нейтральное межславянское слово для «перекрёсток» и приведи простой пример."></textarea></label>'+
 '<label>Источник или контекст<textarea id="adminDictSource" class="field admin-textarea" required maxlength="1000" placeholder="Укажи реальный словарь/ссылку/пример. Если не проверял — напиши «не проверено, нужна проверка»"></textarea></label>'+
 '<button class="btn btn-primary" type="submit">Подготовить предложение с ИИ</button><p id="adminDictStatus" class="tiny muted" aria-live="polite">AI только подготавливает черновик. В словарь изменение попадёт после твоего одобрения.</p></form>'+
 '<div class="admin-section"><h4>Ожидают решения по словарю</h4>'+pending+'</div>'+
 '<div class="admin-section"><h4>История словаря и откат</h4>'+audit+'</div>'+
 '<div class="admin-section"><h4>Оценка Slovo AI · Flash / Pro / Ultra</h4><p class="tiny muted">Независимый от словаря грамматический набор: 30 заданий по опубликованным эталонным статьям Wiki. Для воспроизводимого сравнения сохраняй ответы моделей в JSONL и запускай npm run evaluate:slovo -- responses.jsonl. Проверка оценивает обязательные факты и наличие ссылки [K#]; это автоматический скрининг, не замена редакторской оценки.</p><p class="tiny muted">Набор: tests/fixtures/slovo-grammar-gold.json · корпус правил: src/data/slovo-grammar-corpus.json. Сравнивай одинаковые задания отдельно для каждой модели; тестовые запросы не запускаются автоматически и не расходуют API-квоту.</p></div>'+
 '<div class="admin-section"><h4>Собственная база знаний Slovo V1</h4><p class="tiny muted">Добавляй пары «вопрос → эталонный ответ» с источником. Они попадут в контекст моделей только после одобрения. Это retrieval-набор, а не мгновенное изменение весов модели.</p>'+
 '<form id="slovoTrainingForm" class="admin-training-form">'+
 '<label>Вопрос / типичная ошибка<textarea id="slovoTrainingPrompt" required maxlength="2000" placeholder="Например: Почему в фразе Ja vidju psa используется форма psa?"></textarea></label>'+
 '<label>Проверенный эталонный ответ<textarea id="slovoTrainingAnswer" required maxlength="6000" placeholder="Дай объяснение, примеры латиницей и кириллицей, русский перевод и оговорки по вариантам."></textarea></label>'+
 '<label>Источник и обоснование<textarea id="slovoTrainingSource" required maxlength="1200" placeholder="Ссылка на источник, название грамматики или описание редакторской проверки."></textarea></label>'+
 '<label>Для какой модели?<select id="slovoTrainingTier" class="select-field"><option value="all">Flash и Pro</option><option value="flash">Только Flash</option><option value="pro">Только Pro</option></select></label>'+
 '<button class="btn btn-primary" type="submit">Сохранить черновик примера</button><p id="slovoTrainingStatus" class="tiny muted" aria-live="polite">Черновик не используется моделью, пока ты его не одобришь.</p></form>'+
 '<div class="training-actions"><button class="btn btn-light btn-sm" data-action="slovo-training-export">Выгрузить одобренные примеры JSONL</button></div>'+trainingMarkup+'</div>'+
 '<p class="admin-footnote">Важно: словарные записи со статусом reviewed ещё не являются verified. Эталонные ответы требуют проверенного источника. Сырые чаты учеников никогда не становятся учебными примерами автоматически.</p>';
}
async function refreshAdminDictionaryPanel(force=false){
 const panel=document.getElementById('adminDictionaryPanel');if(!panel)return;
 const session=window.medzuCloud?.getSession?.();const userId=session?.user?.id||'';
 if(!userId){panel.hidden=true;dictionaryAdminState={userId:'',checked:false,isAdmin:false,proposals:[],audit:[]};return}
 panel.hidden=false;
 if(force||!dictionaryAdminState.checked||dictionaryAdminState.userId!==userId){
  panel.innerHTML='<p class="tiny muted">Проверяю права администратора…</p>';
  try{
   const status=await window.medzuCloud.getDictionaryAdminStatus();
   dictionaryAdminState={userId,checked:true,isAdmin:status.isAdmin===true,proposals:[],audit:[]};
   if(!dictionaryAdminState.isAdmin){panel.hidden=true;return}
  }catch(error){panel.innerHTML='<p class="tiny muted">Не удалось проверить доступ к редактору словаря.</p>';return}
 }
 if(!dictionaryAdminState.isAdmin){panel.hidden=true;return}
 try{
  const data=await window.medzuCloud.listDictionaryAdminChanges();
  dictionaryAdminState.proposals=Array.isArray(data.proposals)?data.proposals:[];
  dictionaryAdminState.audit=Array.isArray(data.audit)?data.audit:[];
  dictionaryAdminState.trainingExamples=Array.isArray(data.trainingExamples)?data.trainingExamples:[];
  panel.innerHTML=renderAdminDictionaryPanel();panel.hidden=false;
 }catch(error){panel.innerHTML='<h3>Редактор словаря</h3><p class="tiny muted">'+esc(error.message||error)+'</p>';panel.hidden=false}
}
async function createDictionaryProposal(){
 const status=document.getElementById('adminDictStatus'),button=document.querySelector('#adminDictionaryForm button[type="submit"]');
 const operation=document.getElementById('adminDictOperation')?.value||'add';
 const request=document.getElementById('adminDictRequest')?.value||'';
 const sourceNote=document.getElementById('adminDictSource')?.value||'';
 const targetLatin=document.getElementById('adminDictTarget')?.value||'';
 const current=getDictionaryWords().find(w=>exactDictionaryKey(w.targetLatin||w.lat)===exactDictionaryKey(targetLatin));
 if(operation==='edit'&&!current){if(status)status.textContent='Выбери существующее слово.';return}
 if(button)button.disabled=true;if(status)status.textContent='ИИ готовит черновик. Словарь пока не меняется…';
 try{
  await window.medzuCloud.createDictionaryProposal({
   operation,request,sourceNote,targetLatin:operation==='edit'?targetLatin:null,
   currentEntry:operation==='edit'?{latin:current.lat,cyrillic:current.cy,russian:current.ru,part_of_speech:current.pos,example_isv:current.example,example_ru:current.exampleRu}:null,
   knownLatin:getDictionaryWords().flatMap(w=>[w.targetLatin||w.lat,w.lat])
  });
  const req=document.getElementById('adminDictRequest'),src=document.getElementById('adminDictSource');
  if(req)req.value='';if(src)src.value='';
  if(status)status.textContent='Предложение сохранено в очереди. Проверь каждое поле и источник перед одобрением.';
  toast('Черновик готов. Он ещё не изменил словарь.');
  await refreshAdminDictionaryPanel(true);
 }catch(error){if(status)status.textContent='Не удалось подготовить предложение: '+String(error.message||error)}
 finally{if(button&&button.isConnected)button.disabled=false}
}
async function reviewDictionaryProposal(id,decision){
 const label=decision==='approve'?'добавить это изменение в учебный словарь':'отклонить предложение';
 if(!confirm('Подтверди: '+label+'?'))return;
 try{
  await window.medzuCloud.reviewDictionaryProposal(id,decision);
  await refreshApprovedDictionary();
  await refreshAdminDictionaryPanel(true);
  if(currentView==='dictionary')render();
  toast(decision==='approve'?'Изменение одобрено и записано в журнал.':'Предложение отклонено.');
 }catch(error){toast('Не удалось обработать предложение: '+String(error.message||error))}
}
async function rollbackDictionaryChange(id){
 if(!confirm('Откатить это изменение словаря? Предыдущая запись будет восстановлена.'))return;
 try{
  await window.medzuCloud.rollbackDictionaryChange(id);
  await refreshApprovedDictionary();
  await refreshAdminDictionaryPanel(true);
  if(currentView==='dictionary')render();
  toast('Изменение отменено. Запись об откате сохранена.');
 }catch(error){toast('Не удалось выполнить откат: '+String(error.message||error))}
}


async function createSlovoTrainingExample(){
 const status=document.getElementById('slovoTrainingStatus');
 const button=document.querySelector('#slovoTrainingForm button[type="submit"]');
 const prompt=document.getElementById('slovoTrainingPrompt')?.value?.trim()||'';
 const expectedAnswer=document.getElementById('slovoTrainingAnswer')?.value?.trim()||'';
 const sourceNote=document.getElementById('slovoTrainingSource')?.value?.trim()||'';
 const targetTier=document.getElementById('slovoTrainingTier')?.value||'all';
 if(prompt.length<3||expectedAnswer.length<10||sourceNote.length<3){if(status)status.textContent='Заполни вопрос, эталонный ответ и источник.';return}
 if(button)button.disabled=true;
 if(status)status.textContent='Сохраняю закрытый черновик…';
 try{
  await window.medzuCloud.createSlovoTrainingExample({prompt,expectedAnswer,sourceNote,targetTier});
  const p=document.getElementById('slovoTrainingPrompt'),a=document.getElementById('slovoTrainingAnswer'),s=document.getElementById('slovoTrainingSource');
  if(p)p.value='';if(a)a.value='';if(s)s.value='';
  if(status)status.textContent='Черновик сохранён. Он не попадёт в контекст AI до твоего одобрения.';
  toast('Черновик учебного примера сохранён.');
  await refreshAdminDictionaryPanel(true);
 }catch(error){if(status)status.textContent='Не удалось сохранить: '+String(error.message||error)}
 finally{if(button&&button.isConnected)button.disabled=false}
}
async function reviewSlovoTrainingExample(id,decision){
 if(!confirm(decision==='approve'?'Одобрить этот эталонный ответ и разрешить его подбор моделями?':'Отклонить учебный пример?'))return;
 try{
  await window.medzuCloud.reviewSlovoTrainingExample(id,decision);
  await refreshAdminDictionaryPanel(true);
  toast(decision==='approve'?'Эталонный пример одобрен.':'Пример отклонён.');
 }catch(error){toast('Не удалось изменить статус примера: '+String(error.message||error))}
}
async function exportSlovoTrainingExamples(){
 try{
  const result=await window.medzuCloud.exportSlovoTrainingExamples();
  const lines=(result.examples||[]).map(example=>JSON.stringify({
   messages:[{role:'user',content:example.prompt},{role:'assistant',content:example.expected_answer}],
   metadata:{source:example.source_note,status:'approved',tier:example.target_tier}
  }));
  if(!lines.length){toast('Пока нет одобренных примеров для выгрузки.');return}
  const blob=new Blob([lines.join('\n')+'\n'],{type:'application/x-ndjson;charset=utf-8'});
  const url=URL.createObjectURL(blob);const link=document.createElement('a');
  link.href=url;link.download='slovo-v1-approved-training.jsonl';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast('Одобренные эталонные примеры выгружены.');
 }catch(error){toast('Не удалось выгрузить набор: '+String(error.message||error))}
}

function progressPage(){const pct=Math.round(state.completed.length/30*100),days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const key=localDateKey(d);return {label:['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][d.getDay()===0?6:d.getDay()-1],done:state.studyDays.includes(key)}});const learned=learnedCount(),due=dueWords().length;const byLevel=[1,2,3,4,5,6].map(l=>Object.values(state.wordStats).filter(w=>w.level===l).length);return `<div class="eyebrow">ТВОИ РЕЗУЛЬТАТЫ</div><h1 class="page-title">Прогресс</h1><p class="page-sub">Здесь видно не только очки, но и регулярность, закреплённые слова и то, что пора повторить.</p><div class="progress-grid"><section class="card chart-card"><h3>Активность за последние 7 дней</h3><p class="tiny muted">Учебные дни отмечены заполненными столбцами.</p><div class="bar-chart">${days.map((d,i)=>`<div class="bar-col"><div class="bar" style="height:${d.done?Math.max(28,30+(i*11)%65):4}px;background:${d.done?'#b4d77b':'#e9eee5'}"></div><span>${d.label}</span></div>`).join('')}</div></section><section class="card chart-card"><h3>Слова по уровню повторения</h3><div class="big-number">${learned}</div><div class="tiny muted">слов заведено в личную систему карточек</div>${byLevel.map((n,i)=>`<div class="progress-line-row"><label><span>Уровень ${i+1}</span><b>${n}</b></label><div class="track"><i style="width:${learned?Math.round(n/learned*100):0}%"></i></div></div>`).join('')}</section><section class="card chart-card"><h3>Дорожная карта</h3><div class="big-number">${pct}%</div><div class="tiny muted">пройдено занятий</div><div class="progress-line-row"><label><span>Уроки завершены</span><b>${state.completed.length}/30</b></label><div class="track"><i style="width:${pct}%"></i></div></div><div class="progress-line-row"><label><span>Накоплено опыта</span><b>${state.xp} XP</b></label><div class="track"><i style="width:${Math.min(100,state.xp/15)}%"></i></div></div><div class="progress-line-row"><label><span>Серия занятий</span><b>${streakCount()} дней</b></label><div class="track"><i style="width:${Math.min(100,streakCount()/7*100)}%"></i></div></div></section><section class="card chart-card"><h3>Твой словарь</h3><div class="big-number">${learned}</div><div class="tiny muted">слов с историей повторений</div><div class="progress-line-row"><label><span>Ждут повтора</span><b>${due}</b></label><div class="track"><i style="width:${learned?due/learned*100:0}%"></i></div></div><div class="progress-line-row"><label><span>Зафиксировано ошибок</span><b>${state.mistakes.length}</b></label><div class="track"><i style="width:${Math.min(100,state.mistakes.length*3)}%"></i></div></div><p class="tiny muted" style="margin-top:15px">Правильные ответы повышают интервал повтора; ошибки возвращают слово в ближайшую очередь.</p></section></div><div class="section-head"><div><h2>Настройки академии</h2><p>Параметры, выбранные при запуске, сохранены.</p></div></div><div class="settings-grid"><div class="card setting-card"><h3>Письменность</h3><p>Текущая настройка: обе письменности.</p><select class="select-field" id="settingScript"><option value="both" ${state.settings.script==='both'?'selected':''}>Обе: латиница + кириллица</option><option value="lat" ${state.settings.script==='lat'?'selected':''}>Только латиница</option><option value="cyr" ${state.settings.script==='cyr'?'selected':''}>Только кириллица</option></select></div><div class="card setting-card"><h3>Темп</h3><p>Текущая настройка: сбалансированный.</p><select class="select-field" id="settingPace"><option value="balanced" ${state.settings.pace==='balanced'?'selected':''}>Сбалансированный · 25–35 минут</option><option value="light" ${state.settings.pace==='light'?'selected':''}>Лёгкий · 10–15 минут</option><option value="intense" ${state.settings.pace==='intense'?'selected':''}>Интенсивный · 45–60 минут</option></select></div><div class="card setting-card"><h3>Цель обучения</h3><p>Текущая настройка: все навыки.</p><select class="select-field" id="settingGoal"><option value="all" ${state.settings.goal==='all'?'selected':''}>Все навыки: чтение, письмо, слух, речь</option><option value="speak" ${state.settings.goal==='speak'?'selected':''}>Разговор</option><option value="read" ${state.settings.goal==='read'?'selected':''}>Чтение и понимание</option></select></div></div>${footer()}`}
function accountPage(){
 const cloud=window.medzuCloud;const configured=cloud?.isConfigured?.()||false;const session=cloud?.getSession?.();const user=session?.user;
 return `<div class="eyebrow">АККАУНТ · ОБЛАЧНАЯ СИНХРОНИЗАЦИЯ</div><h1 class="page-title">Аккаунт</h1><p class="page-sub">Вход нужен для сохранения прогресса между устройствами и защищённого доступа к Slovo V1 AI. Учиться можно и локально.</p>
 <section class="card pad" style="margin-top:20px;max-width:760px">
 <div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><b style="font-size:13px">Подключение аккаунта</b><p class="tiny muted" style="margin:4px 0 0">${configured?'Supabase настроен для Medžuslovjansky Academy.':'Сервис аккаунтов ещё не настроен.'}</p></div><span class="tag">${configured?'Подключено':'Локально'}</span></div>
 ${user?`<div class="tipbox" style="margin-top:14px"><b>Вход выполнен: ${esc(user.email||'пользователь')}.</b><br>Твой прогресс сохраняется только по твоей команде. Сессия остаётся активной на этом устройстве после закрытия вкладки; на общем устройстве нажми «Выйти». AI-память и история диалога изолированы по аккаунту.</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn btn-primary" data-action="cloud-save">${icon('download')} Сохранить прогресс</button><button class="btn btn-light" data-action="cloud-restore">${icon('book')} Восстановить прогресс</button><button class="btn btn-outline" data-action="cloud-logout">Выйти</button></div>`:
 `<div class="tipbox" style="margin-top:14px">Создай аккаунт или войди. Если требуется подтверждение email, сначала открой письмо.</div><div style="display:grid;gap:10px;margin-top:14px;max-width:420px"><label class="tiny muted" for="cloudEmail">Электронная почта</label><input class="exercise-input" id="cloudEmail" type="email" autocomplete="email" placeholder="you@example.com"><label class="tiny muted" for="cloudPassword">Пароль</label><input class="exercise-input" id="cloudPassword" type="password" autocomplete="current-password" placeholder="Не менее 8 символов"><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" data-action="cloud-login">Войти</button><button class="btn btn-light" data-action="cloud-signup">Создать аккаунт</button></div></div>`}
 <p id="cloudMessage" class="tiny muted" aria-live="polite" style="margin:14px 0 0">${configured?'Синхронизация выполняется только по твоей команде.':'Сервис аккаунтов недоступен.'}</p></section>
 <section class="card pad" style="margin-top:14px;max-width:760px"><b style="font-size:12px">Резервная копия обучения</b><p class="tiny muted">Экспорт и импорт переносят XP, занятия, настройки, карточки повторения, ошибки и учебную историю. API-ключи не входят в копию. История чата привязана к аккаунту; при импорте в другой профиль она не переносится.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn btn-light" data-action="export-data">${icon('download')} Экспорт JSON</button><button class="btn btn-outline" data-action="import-data">Импорт JSON</button><input id="importFile" type="file" accept="application/json" hidden></div></section>
 <section class="card pad" style="margin-top:14px;max-width:760px"><b style="font-size:12px">Что синхронизируется</b><p class="tiny muted">XP, завершённые уроки, настройки, карточки повторения, ошибки, завершённые занятия и история диалога текущего аккаунта. Пароли, session tokens и API-ключи не попадают в профиль обучения.</p></section>${footer()}`;
}
async function cloudMessage(text){const el=document.getElementById('cloudMessage');if(el)el.textContent=text;}
async function cloudLogin(){try{const email=document.getElementById('cloudEmail')?.value?.trim(),password=document.getElementById('cloudPassword')?.value||'';await window.medzuCloud.signIn(email,password);toast('Вход выполнен.');render()}catch(e){cloudMessage('Не удалось войти: '+e.message)}}
async function cloudSignup(){try{const email=document.getElementById('cloudEmail')?.value?.trim(),password=document.getElementById('cloudPassword')?.value||'';const result=await window.medzuCloud.signUp(email,password);cloudMessage(result.access_token?'Аккаунт создан, вход выполнен.':'Аккаунт создан. Проверь почту и подтверди адрес, затем войди.');render()}catch(e){cloudMessage('Не удалось создать аккаунт: '+e.message)}}
async function cloudLogout(){try{await window.medzuCloud.signOut();localStorage.removeItem('medzu_ai_provider');localStorage.removeItem('medzu_ai_provider_user');localStorage.removeItem('medzu_slovo_ai_enabled_user');localStorage.removeItem('medzu_slovo_ai_enabled_tier');localStorage.removeItem('medzu_slovo_ai_tier');localStorage.removeItem('medzu_slovo_ai_tier_user');toast('Выход выполнен.');render()}catch(e){toast('Ошибка выхода: '+e.message)}}
async function cloudSave(){try{await window.medzuCloud.saveProgress(state);cloudMessage('Прогресс сохранён в Supabase.');toast('Облачная копия обновлена.')}catch(e){cloudMessage('Не удалось сохранить: '+e.message)}}
async function cloudRestore(){try{if(!confirm('Заменить текущий локальный прогресс облачной копией? Перед этим рекомендуется сделать экспорт JSON.'))return;const remote=await window.medzuCloud.loadProgress();if(!remote){cloudMessage('Облачной копии пока нет. Сначала сохрани прогресс с другого устройства.');return}state=normalizeState(remote.state);state.chatOwnerId=window.medzuCloud.getSession()?.user?.id||'local';save();cloudMessage('Прогресс восстановлен. Неподдерживаемые или некорректные поля были отброшены.');toast('Синхронизация завершена.');render()}catch(e){cloudMessage('Не удалось восстановить: '+e.message)}}

// Взаимодействия
function handleClick(e){const btn=e.target.closest('[data-action],[data-view]');if(!btn)return;if(btn.dataset.view){setView(btn.dataset.view);return}const a=btn.dataset.action;
switch(a){case'open-today':activeLesson=getDay();setView('learn');break;case'review-due':startReview();break;case'select-day':activeLesson=Number(btn.dataset.day);render();break;case'start-lesson':startLesson();break;case'choose-answer':{if(!lessonSession||lessonSession.answered)break;const q=lessonSession.questions[lessonSession.index];const selected=(q.options||[]).find(w=>w.id===Number(btn.dataset.wordId));if(!selected)break;const ok=selected.id===q.word.id;lessonSession.answered=true;lessonSession.lastCorrect=ok;if(ok){lessonSession.correct++;lessonSession.xp+=10;answerWord(q.word,true);addXp(10)}else{lessonSession.xp+=2;answerWord(q.word,false);addXp(2)}render();break}case'check-typed':checkLessonAnswer(document.getElementById('typedAnswer')?.value||'');break;case'next-question':nextQuestion();break;case'finish-session':{const review=lessonSession?.isReview;lessonSession=null;if(review)setView('home');else render();break;}case'dict-filter':activeDictFilter=btn.dataset.filter;refreshDict();document.querySelectorAll('[data-action="dict-filter"]').forEach(b=>b.classList.toggle('active',b.dataset.filter===activeDictFilter));break;case'clear-dict':dictQuery='';dictLetter='';activeDictFilter='all';document.getElementById('dictSearch').value='';refreshDict();break;case'dict-letter':dictLetter=btn.dataset.letter;refreshDict();break;case'speak-word':{const w=getDictionaryWords().find(x=>x.id===Number(btn.dataset.id));if(w)speak(state.settings.script==='cyr'?w.cy:w.lat);break}case'generate-word-image':void generateDictionaryWordImage(btn.dataset.word,btn.dataset.cyr,btn.dataset.meaning,btn);break;case'translate-mode':state.translatorMode=btn.dataset.mode;save();render();break;case'translate-now':performTranslation();break;case'clear-translate':document.getElementById('translateInput').value='';document.getElementById('translateOutput').innerHTML='<span class="muted">Твой перевод появится здесь.</span>';document.getElementById('translationNote').textContent='Переводчик не заменяет проверку грамматики.';break;case'fill-phrase':document.getElementById('translateInput').value=btn.dataset.phrase;performTranslation();break;case'copy-translation':if(lastTranslationText)copyText(lastTranslationText);else toast('Сначала выполни перевод.');break;case'speak-translation':if(lastTranslationSpeech)speak(lastTranslationSpeech);else toast('Сначала выполни перевод.');break;case'play-sample':speak(SPEAK_SAMPLES[speakIndex].text);break;case'record-sample':startRecording();break;case'next-sample':speakIndex=(speakIndex+1)%SPEAK_SAMPLES.length;render();break;case'speak-current':speak(lessonSession.questions[lessonSession.index].word.lat);break;case'speak-text':speak(btn.dataset.text);break;case'ask-prompt':sendChat(btn.dataset.prompt);break;case'admin-dictionary-review':void reviewDictionaryProposal(btn.dataset.id,btn.dataset.decision);break;case'admin-dictionary-rollback':void rollbackDictionaryChange(btn.dataset.id);break;case'slovo-training-review':void reviewSlovoTrainingExample(btn.dataset.id,btn.dataset.decision);break;case'slovo-training-export':void exportSlovoTrainingExamples();break;case'tutor-mode':state.tutorMode=btn.dataset.mode;save();render();break;case'toggle-slovo-ai':void toggleSlovoAI();break;case'slovo-tier':selectSlovoTier(btn.dataset.tier);break;case'refresh-slovo-ai-status':void refreshSlovoAiStatus();case'sync-slovo-knowledge':void syncSlovoKnowledge();break;case'cloud-login':cloudLogin();break;case'cloud-signup':cloudSignup();break;case'cloud-logout':cloudLogout();break;case'cloud-save':cloudSave();break;case'cloud-restore':cloudRestore();break;case'export-dictionary':exportDictionaryCsv();break;case'save-settings':saveSettings();break;case'export-data':exportData();break;case'import-data':document.getElementById('importFile').click();break;}
}
function copyText(t){if(navigator.clipboard?.writeText){navigator.clipboard.writeText(t).then(()=>toast('Скопировано.')).catch(()=>fallbackCopy(t))}else fallbackCopy(t)}function fallbackCopy(t){const el=document.createElement('textarea');el.value=t;document.body.appendChild(el);el.select();try{document.execCommand('copy');toast('Скопировано.')}catch(e){toast('Не удалось скопировать.')}el.remove()}
function saveSettings(){const s=document.getElementById('settingScript'),p=document.getElementById('settingPace'),g=document.getElementById('settingGoal');if(s)state.settings.script=s.value;if(p)state.settings.pace=p.value;if(g)state.settings.goal=g.value;save();toast('Настройки сохранены.');render()}
function exportDictionaryCsv(){const q=v=>'\"'+String(v??'').replace(/\"/g,'\"\"')+'\"';const rows=[['Latin','Cyrillic','Russian','Part of speech','Example','Example in Russian'],...getDictionaryWords().map(w=>[w.lat,w.cy,w.ru,w.pos,w.example,w.exampleRu])];const csv='\ufeff'+rows.map(r=>r.map(q).join(';')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='medzu-dictionary.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Словарь CSV подготовлен.');}
function exportData(){const data={app:'Medžuslovjansky Academy',version:2,exportedAt:new Date().toISOString(),state};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='medzu-progress-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Резервная копия готова.')}
function importData(file){if(!file||file.size>262144){toast('Резервная копия слишком большая (максимум 256 КБ).');return}const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(String(reader.result||''));const source=data&&typeof data==='object'&&!Array.isArray(data)&&data.state&&typeof data.state==='object'&&!Array.isArray(data.state)?data.state:data;state=normalizeState(source);const owner=currentChatScope();if(source.chatOwnerId!==owner)state.chat=[];state.chatOwnerId=owner;save();render();toast('Прогресс восстановлен. Некорректные поля отброшены.')}catch(e){toast('Файл не распознан как безопасная резервная копия академии.')}};reader.onerror=()=>toast('Не удалось прочитать файл резервной копии.');reader.readAsText(file)}
document.addEventListener('click',handleClick);
document.addEventListener('input',e=>{if(e.target.id==='dictSearch'){dictQuery=e.target.value;refreshDict()}if(e.target.id==='translateInput'){/* Перевод запускается кнопкой, чтобы не прыгал курсор. */}});
document.addEventListener('change',e=>{if(e.target.id==='voiceLang'){state.settings.voice=e.target.value;save();toast('Режим речи обновлён.')}if(e.target.id==='adminDictOperation'){const target=document.getElementById('adminDictTargetWrap');if(target)target.hidden=e.target.value!=='edit'}if(e.target.id==='importFile'&&e.target.files?.[0])importData(e.target.files[0])});
document.addEventListener('submit',e=>{if(e.target.id==='chatForm'){e.preventDefault();const input=document.getElementById('chatInput');const q=input.value;input.value='';sendChat(q)}if(e.target.id==='adminDictionaryForm'){e.preventDefault();void createDictionaryProposal()}if(e.target.id==='slovoTrainingForm'){e.preventDefault();void createSlovoTrainingExample()}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='typedAnswer'){e.preventDefault();checkLessonAnswer(e.target.value)}if(e.key==='Enter'&&e.target.id==='dictSearch'){e.preventDefault()}});
// Public bridge for isolated V4.5 learning modules. No network calls are made here.
window.medzuAcademy = Object.freeze({
  getWords: () => WORDS.map((word) => ({ ...word })),
  getState: () => JSON.parse(JSON.stringify(state)),
  recordWord: (id, correct) => {
    const word = WORDS.find((item) => item.id === Number(id));
    if (!word) return false;
    answerWord(word, Boolean(correct));
    markStudy();
    return true;
  },
  completeV45: (id, result) => {
    const key = String(id || '');
    if (!/^v45-[a-z0-9-]{1,56}$/.test(key)) return false;
    if (!state.v45 || typeof state.v45 !== 'object') state.v45 = { completed: [], scores: {} };
    if (!Array.isArray(state.v45.completed)) state.v45.completed = [];
    if (!state.v45.scores || typeof state.v45.scores !== 'object') state.v45.scores = {};
    const firstCompletion = !state.v45.completed.includes(key);
    if (firstCompletion) state.v45.completed.push(key);
    const safeScore = Number.isFinite(result) ? Math.min(100, Math.max(0, Math.round(result))) : 0;
    state.v45.scores[key] = Math.max(Number(state.v45.scores[key]) || 0, safeScore);
    save();
    if (firstCompletion) addXp(20);
    else markStudy();
    return { firstCompletion, bestScore: state.v45.scores[key] };
  },
  speak: (text) => speak(String(text || '')),
  toast: (message) => toast(String(message || ''))
});

// Первая загрузка
render();
void refreshApprovedDictionary();
