import './v45.css';
import {
  V45_PATHS, V45_UNITS, V45_UNIT_INDEX,
  searchAcademyWords, buildReviewQueue, summarizeV45Progress
} from './lib/v45-learning.js';

const academy = window.medzuAcademy;
if (!academy) throw new Error('Academy V4.5 bridge is not initialized.');
const stateLabel = (view) => ({
  home: 'МАРШРУТЫ', path: 'УЧЕБНЫЙ МАРШРУТ', unit: 'УРОК', review: 'ИНТЕРВАЛЬНОЕ ПОВТОРЕНИЕ', dictionary: 'СЛОВАРНАЯ ЛАБОРАТОРИЯ'
}[view] || 'МАРШРУТЫ');
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const icon = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 14.4 9.6 21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/></svg>';

let view = 'home';
let activePath = 'writing';
let activeUnitId = '';
let exerciseIndex = 0;
let selectedAnswer = '';
let score = 0;
let reviewQueue = [];
let reviewIndex = 0;
let reviewRevealed = false;
let dictionaryQuery = '';
let dictionaryPos = 'all';

function addNavigationButton(container, mobile = false) {
  if (!container || container.querySelector('[data-view="v45"]')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.view = 'v45';
  button.setAttribute('aria-label', 'Открыть учебные маршруты V4.5');
  button.innerHTML = '<span aria-hidden="true">' + icon + '</span>' + (mobile ? 'V4.5' : 'Практика V4.5');
  container.append(button);
}

addNavigationButton(document.getElementById('sideNav'));
addNavigationButton(document.getElementById('mobileNav'), true);

function openHome() {
  view = 'home';
  render();
}
function openPath(pathId) {
  if (!V45_PATHS.some((path) => path.id === pathId)) return openHome();
  activePath = pathId;
  view = 'path';
  render();
}
function openUnit(unitId) {
  const unit = V45_UNIT_INDEX[unitId];
  if (!unit) return;
  activeUnitId = unitId;
  activePath = unit.path;
  exerciseIndex = 0;
  selectedAnswer = '';
  score = 0;
  view = 'unit';
  render();
}
function beginReview() {
  const appState = academy.getState();
  reviewQueue = buildReviewQueue(academy.getWords(), appState.wordStats, Date.now(), 12);
  reviewIndex = 0;
  reviewRevealed = false;
  view = 'review';
  render();
}

function handleClick(event) {
  const nav = event.target.closest('[data-view="v45"]');
  if (nav) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    view = 'home';
    render();
    return;
  }
  const actionNode = event.target.closest('[data-v45-action]');
  if (!actionNode || !document.getElementById('page')?.contains(actionNode)) return;
  const action = actionNode.dataset.v45Action;
  if (action === 'open-path') return openPath(actionNode.dataset.id);
  if (action === 'open-unit') return openUnit(actionNode.dataset.id);
  if (action === 'home') return openHome();
  if (action === 'review') return beginReview();
  if (action === 'dictionary') { view = 'dictionary'; render(); return; }
  if (action === 'answer') return answerQuestion(actionNode.dataset.answer);
  if (action === 'next-exercise') return nextExercise();
  if (action === 'speak') { academy.speak(actionNode.dataset.text || ''); return; }
  if (action === 'reveal') { reviewRevealed = true; render(); return; }
  if (action === 'review-known') return answerReview(true);
  if (action === 'review-hard') return answerReview(false);
  if (action === 'back-path') return openPath(activePath);
}
document.addEventListener('click', handleClick, true);

function answerQuestion(answer) {
  if (selectedAnswer) return;
  const unit = V45_UNIT_INDEX[activeUnitId];
  const exercise = unit?.exercises[exerciseIndex];
  if (!exercise) return;
  selectedAnswer = answer;
  const correct = answer === exercise.answer;
  if (correct) score += 1;
  if (exercise.wordLat) {
    const word = academy.getWords().find((item) => item.lat === exercise.wordLat);
    if (word) academy.recordWord(word.id, correct);
  }
  render();
}
function nextExercise() {
  const unit = V45_UNIT_INDEX[activeUnitId];
  if (!unit) return openHome();
  if (exerciseIndex + 1 < unit.exercises.length) {
    exerciseIndex += 1;
    selectedAnswer = '';
    render();
    return;
  }
  const finalScore = Math.round((score / unit.exercises.length) * 100);
  academy.completeV45(unit.id, finalScore);
  view = 'unit';
  selectedAnswer = '__complete__';
  render();
}
function answerReview(known) {
  const word = reviewQueue[reviewIndex];
  if (!word) return openHome();
  academy.recordWord(word.id, known);
  reviewIndex += 1;
  reviewRevealed = false;
  if (reviewIndex >= reviewQueue.length) {
    view = 'review';
    reviewQueue = [];
  }
  render();
}

function progressForPath(path, appState) {
  const completed = new Set(appState.v45?.completed || []);
  const count = path.units.filter((id) => completed.has(id)).length;
  return { count, total: path.units.length, percent: Math.round(count / path.units.length * 100) };
}
function homePage() {
  const appState = academy.getState();
  const summary = summarizeV45Progress(appState);
  const completed = new Set(appState.v45?.completed || []);
  const nextUnit = V45_UNITS.find((unit) => !completed.has(unit.id)) || V45_UNITS[V45_UNITS.length - 1];
  const due = buildReviewQueue(academy.getWords(), appState.wordStats, Date.now(), 12).length;
  return '<div class="v45-page">' +
    '<div class="eyebrow">MEDŽUSLOVJANSKY ACADEMY · RELEASE 4.5</div>' +
    '<h1 class="page-title">Учись глубже. Говори увереннее.</h1>' +
    '<p class="page-sub">Дополнительная программа из 18 коротких занятий: от письменности до самостоятельного диалога. Всё работает локально и сохраняется в твоём профиле.</p>' +
    '<section class="v45-hero"><div class="v45-hero-main"><div class="v45-kicker">НОВАЯ УЧЕБНАЯ ПРОГРАММА · V4.5</div>' +
    '<h2>Не просто запоминай слова — собирай из них речь.</h2><p>Каждый блок сочетает объяснение, примеры в двух письменностях и проверку понимания. После занятий слова попадают в интервальное повторение.</p>' +
    '<div class="v45-hero-stats"><div class="v45-stat"><b>' + summary.completed + '/' + summary.total + '</b><span>занятий завершено</span></div>' +
    '<div class="v45-stat"><b>' + summary.averageScore + '%</b><span>средний результат</span></div>' +
    '<div class="v45-stat"><b>' + due + '</b><span>карточек в повторении</span></div></div></div>' +
    '<section class="v45-panel"><div class="v45-kicker">ПРОДОЛЖИТЬ</div><h3 style="margin-top:12px">' + esc(nextUnit.title) + '</h3>' +
    '<p>' + esc(nextUnit.aim) + '</p><button class="v45-action" style="margin-top:17px" data-v45-action="open-unit" data-id="' + nextUnit.id + '">Открыть занятие →</button>' +
    '<div style="height:1px;background:var(--line);margin:18px 0"></div><button class="v45-action light" data-v45-action="review">Повторить слова</button> <button class="v45-action light" data-v45-action="dictionary">Словарь</button></section></section>' +
    '<div class="section-head"><div><h2>Учебные маршруты</h2><p>Шесть направлений, по три занятия в каждом</p></div></div>' +
    '<div class="v45-path-grid">' + V45_PATHS.map((path) => {
      const p = progressForPath(path, appState);
      return '<section class="v45-panel v45-path"><div class="v45-path-meta"><span>' + esc(path.level.toUpperCase()) + '</span><span>' + p.count + '/' + p.total + '</span></div>' +
        '<h3>' + esc(path.title) + '</h3><p>' + esc(path.description) + '</p><div class="v45-path-progress"><span style="width:' + p.percent + '%"></span></div>' +
        '<div class="v45-path-foot"><span>' + p.percent + '% пройдено</span><button class="v45-action light" data-v45-action="open-path" data-id="' + path.id + '">Открыть →</button></div></section>';
    }).join('') + '</div>' +
    '<p class="v45-muted" style="margin-top:18px">Озвучивание использует голосовые возможности браузера. Совпадение распознанного текста не является оценкой акцента или точности фонетики.</p></div>';
}
function pathPage() {
  const path = V45_PATHS.find((item) => item.id === activePath);
  if (!path) return openHome();
  const appState = academy.getState();
  const completed = new Set(appState.v45?.completed || []);
  return '<div class="v45-page"><button class="v45-back" data-v45-action="home">← Все маршруты</button>' +
    '<div class="eyebrow">' + esc(path.level.toUpperCase()) + ' · V4.5</div><h1 class="page-title">' + esc(path.title) + '</h1><p class="page-sub">' + esc(path.description) + '</p>' +
    '<div class="v45-unit-list">' + path.units.map((id, index) => {
      const unit = V45_UNIT_INDEX[id];
      const isDone = completed.has(id);
      const result = appState.v45?.scores?.[id];
      return '<section class="v45-unit-row"><div class="v45-unit-index">' + (isDone ? '✓' : String(index + 1).padStart(2, '0')) + '</div>' +
        '<div class="v45-unit-copy"><b>' + esc(unit.title) + '</b><small>' + esc(unit.aim) + ' · ' + unit.minutes + ' мин.' + (isDone ? ' · Результат: ' + (Number(result) || 0) + '%' : '') + '</small></div>' +
        '<button class="v45-action ' + (isDone ? 'light' : '') + '" data-v45-action="open-unit" data-id="' + id + '">' + (isDone ? 'Повторить' : 'Начать') + '</button></section>';
    }).join('') + '</div></div>';
}
function unitPage() {
  const unit = V45_UNIT_INDEX[activeUnitId];
  if (!unit) return openHome();
  if (selectedAnswer === '__complete__') {
    const appState = academy.getState();
    const result = Number(appState.v45?.scores?.[unit.id] || 0);
    return '<div class="v45-page"><button class="v45-back" data-v45-action="back-path">← К маршруту</button>' +
      '<section class="v45-panel" style="max-width:760px;margin:35px auto;text-align:center;padding:30px"><div class="v45-kicker">ЗАНЯТИЕ ЗАВЕРШЕНО</div>' +
      '<h1 class="page-title" style="margin-top:12px">Dobro dělano!</h1><p class="page-sub" style="margin:0 auto">Ты завершил «' + esc(unit.title) + '». Результат сохранён вместе с твоим учебным прогрессом.</p>' +
      '<div style="font-size:38px;font-weight:900;margin:18px 0">' + result + '%</div>' +
      '<button class="v45-action" data-v45-action="back-path">Вернуться к маршруту →</button></section></div>';
  }
  const exercise = unit.exercises[exerciseIndex];
  const correct = selectedAnswer === exercise.answer;
  const appState = academy.getState();
  const completedAlready = (appState.v45?.completed || []).includes(unit.id);
  return '<div class="v45-page"><button class="v45-back" data-v45-action="back-path">← К маршруту</button>' +
    '<div class="eyebrow">V4.5 · ЗАНЯТИЕ ' + (exerciseIndex + 1) + ' ИЗ ' + unit.exercises.length + ' · ' + unit.minutes + ' МИН.</div>' +
    '<h1 class="page-title">' + esc(unit.title) + '</h1><p class="page-sub">' + esc(unit.aim) + '</p>' +
    '<div class="v45-lesson-grid"><section class="v45-panel"><div class="v45-kicker">ОБЪЯСНЕНИЕ</div><h3 style="margin-top:9px">Разберём идею</h3><p>' + esc(unit.explanation) + '</p>' +
    '<div class="v45-example"><b>Запомни</b><span>' + esc(unit.rule) + '</span></div><h3 style="margin-top:17px">Примеры</h3>' +
    unit.examples.map((example) => '<div class="v45-example"><b>' + esc(example.isv) + ' <span>·</span> ' + esc(example.cy) + '</b><span>' + esc(example.ru) + '</span>' +
      '<button class="v45-action light" style="margin-top:8px" data-v45-action="speak" data-text="' + esc(example.isv) + '">Прослушать</button></div>').join('') +
    '</section><aside class="v45-panel"><div class="v45-kicker">ТВОЙ РЕЗУЛЬТАТ</div><h3 style="margin-top:9px">' + score + ' из ' + unit.exercises.length + '</h3>' +
    '<p>Верные ответы в этом занятии. ' + (completedAlready ? 'Занятие уже пройдено; новый результат обновит лучший показатель без повторной награды XP.' : 'За первое завершение начисляется XP.') + '</p>' +
    '<div style="height:7px;background:#edf1e9;border-radius:20px;margin-top:13px;overflow:hidden"><div style="height:100%;width:' + Math.round((exerciseIndex / unit.exercises.length) * 100) + '%;background:#a9cb64"></div></div></aside></div>' +
    '<section class="v45-quiz"><div class="v45-kicker">ПРОВЕРКА ПОНИМАНИЯ</div><h3>' + esc(exercise.prompt) + '</h3>' +
    '<div class="v45-quiz-options">' + exercise.options.map((option) => '<button class="v45-quiz-option" data-v45-action="answer" data-answer="' + esc(option) + '"' + (selectedAnswer ? ' disabled' : '') + '>' + esc(option) + '</button>').join('') + '</div>' +
    (selectedAnswer ? '<div class="v45-feedback"><b>' + (correct ? 'Верно!' : 'Пока нет — правильный ответ: ' + esc(exercise.answer)) + '</b><div style="margin-top:5px">' + esc(exercise.explain) + '</div>' +
      '<button class="v45-action" style="margin-top:11px" data-v45-action="next-exercise">' + (exerciseIndex + 1 === unit.exercises.length ? 'Завершить занятие' : 'Следующий вопрос →') + '</button></div>' : '') +
    '</section></div>';
}
function reviewPage() {
  if (!reviewQueue.length || reviewIndex >= reviewQueue.length) {
    return '<div class="v45-page"><div class="eyebrow">ИНТЕРВАЛЬНОЕ ПОВТОРЕНИЕ</div><h1 class="page-title">Повторение завершено</h1>' +
      '<section class="v45-panel" style="max-width:680px;margin-top:20px"><h3>Хорошая работа!</h3><p>Ответы сохранены в общей системе повторения Academy. Карточки появятся снова по мере наступления следующего интервала.</p>' +
      '<button class="v45-action" style="margin-top:15px" data-v45-action="home">К маршрутам →</button></section></div>';
  }
  const word = reviewQueue[reviewIndex];
  return '<div class="v45-page"><button class="v45-back" data-v45-action="home">← Все маршруты</button><div class="eyebrow">ИНТЕРВАЛЬНОЕ ПОВТОРЕНИЕ · ' + (reviewIndex + 1) + ' ИЗ ' + reviewQueue.length + '</div>' +
    '<h1 class="page-title">Вспомни слово</h1><p class="page-sub">Сначала попробуй вспомнить значение без подсказки. Затем отметь, насколько уверенно ответил.</p>' +
    '<section class="v45-panel" style="max-width:720px;margin:20px auto"><div class="v45-flashcard"><span class="v45-kicker">' + esc(word.pos || 'СЛОВО') + '</span><strong>' +
    esc(word.lat) + '</strong><p>' + esc(word.cy) + '</p>' +
    (reviewRevealed ? '<h3 style="margin:10px 0 0">' + esc(word.ru) + '</h3><p>' + esc(word.example || '') + (word.exampleRu ? ' · ' + esc(word.exampleRu) : '') + '</p>' : '<p>Сначала назови перевод про себя</p>') +
    '</div><div class="v45-actions">' + (reviewRevealed ?
      '<button class="v45-action light" data-v45-action="review-hard">Сложно</button><button class="v45-action" data-v45-action="review-known">Знаю</button>' :
      '<button class="v45-action" data-v45-action="reveal">Показать значение</button>') + '</div></section></div>';
}
function dictionaryPage() {
  const words = searchAcademyWords(academy.getWords(), dictionaryQuery, dictionaryPos, 150);
  return '<div class="v45-page"><button class="v45-back" data-v45-action="home">← Все маршруты</button><div class="eyebrow">V4.5 · СЛОВАРНАЯ ЛАБОРАТОРИЯ</div>' +
    '<h1 class="page-title">Найди слово по любой подсказке</h1><p class="page-sub">Поиск учитывает латиницу, кириллицу, русское значение и примеры из встроенного учебного словаря. Записи пока имеют учебный статус и требуют редакторской вычитки.</p>' +
    '<div class="v45-toolbar"><label class="v45-search"><span aria-hidden="true">⌕</span><input id="v45DictionarySearch" placeholder="Например: č, приј, друг, читать…" value="' + esc(dictionaryQuery) + '" autocomplete="off"></label>' +
    '<select class="v45-select" id="v45DictionaryPos"><option value="all"' + (dictionaryPos === 'all' ? ' selected' : '') + '>Все части речи</option><option value="существительное"' + (dictionaryPos === 'существительное' ? ' selected' : '') + '>Существительные</option><option value="глагол"' + (dictionaryPos === 'глагол' ? ' selected' : '') + '>Глаголы</option><option value="прилагательное"' + (dictionaryPos === 'прилагательное' ? ' selected' : '') + '>Прилагательные</option></select>' +
    '<span class="v45-muted">' + words.length + ' совпадений</span></div><div class="v45-word-list">' +
    (words.length ? words.map((word) => '<div class="v45-word"><div><strong>' + esc(word.lat) + '</strong><small>' + esc(word.pos) + '</small></div><div><strong>' + esc(word.cy) + '</strong></div>' +
      '<div class="v45-word-example"><strong>' + esc(word.ru) + '</strong><small>' + esc(word.example || '') + '</small></div><button type="button" title="Прослушать" data-v45-action="speak" data-text="' + esc(word.lat) + '">▶</button></div>').join('') :
      '<div class="v45-empty">Совпадений нет. Попробуй другую форму или часть слова.</div>') + '</div></div>';
}
function render() {
  const page = document.getElementById('page');
  if (!page) return;
  const pages = { home: homePage, path: pathPage, unit: unitPage, review: reviewPage, dictionary: dictionaryPage };
  page.innerHTML = (pages[view] || homePage)();
  const crumb = document.getElementById('crumb');
  if (crumb) crumb.textContent = 'АКАДЕМИЯ / V4.5 / ' + stateLabel(view);
  const appState = academy.getState();
  const xp = document.getElementById('xpTop');
  if (xp) xp.textContent = String(appState.xp || 0) + ' XP';
  document.querySelectorAll('[data-view]').forEach((button) => button.classList.toggle('active', button.dataset.view === 'v45'));
  if (view === 'dictionary') {
    const search = document.getElementById('v45DictionarySearch');
    const pos = document.getElementById('v45DictionaryPos');
    if (search) search.focus({ preventScroll: true });
    if (search) search.setSelectionRange(search.value.length, search.value.length);
    if (pos) pos.value = dictionaryPos;
  }
}
document.addEventListener('input', (event) => {
  if (event.target?.id === 'v45DictionarySearch') {
    dictionaryQuery = event.target.value;
    const selectionStart = event.target.selectionStart;
    const selectionEnd = event.target.selectionEnd;
    render();
    const replacement = document.getElementById('v45DictionarySearch');
    if (replacement) {
      replacement.focus({ preventScroll: true });
      replacement.setSelectionRange(selectionStart, selectionEnd);
    }
  }
});
document.addEventListener('change', (event) => {
  if (event.target?.id === 'v45DictionaryPos') {
    dictionaryPos = event.target.value;
    render();
  }
});
