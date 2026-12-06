import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('Academy homepage is a public language-learning landing page',()=>{
  const html=read('index.html');
  const app=read('src/legacy-app.js');
  const start=app.indexOf('function homePage(){');
  const end=app.indexOf('function lessonWords(day)',start);
  assert.ok(start>=0&&end>start);
  const home=app.slice(start,end);
  assert.match(html,/Открытая Академия межславянского языка/);
  assert.match(home,/Понимай славянские языки/);
  assert.match(home,/Открыть Slovo Wiki/);
  assert.match(home,/собственном темпе/);
  assert.doesNotMatch(home,/ТВОЙ 30-ДНЕВНЫЙ МАРШРУТ/);
  assert.doesNotMatch(home,/Сегодня:|День \\d+ \\/ 30/);
});

test('Learning advances by completion, never by current date',()=>{
  const app=read('src/legacy-app.js');
  assert.match(app,/function getDay\\(\\)\\{for\\(let n=1;n<=30;n\\+\\+\\)if\\(!state\\.completed\\.includes\\(n\\)\\)return n;return 30\\}/);
  const start=app.indexOf('function learnPage(){');
  const end=app.indexOf('function lessonExplanation(d)',start);
  const learning=app.slice(start,end);
  assert.ok(start>=0&&end>start);
  assert.doesNotMatch(learning,/dayDate\\(/);
  assert.doesNotMatch(learning,/formatDate\\(/);
  assert.match(learning,/УРОК \\d\{2\} ИЗ 30/);
  assert.match(learning,/не привязаны к датам/);
});

test('Editor exposes only the two requested work modes and opens in split view',()=>{
  const wiki=read('src/v47-wiki.js');
  const options=[...wiki.matchAll(/<option value="(agent|basic)"/g)].map((m)=>m[1]);
  assert.deepEqual(options,['agent','basic']);
  assert.match(wiki,/editorMode:'split'/);
  assert.match(wiki,/data-mode="split">▤ Вместе/);
  assert.match(wiki,/wiki-content-workspace .*is-split/);
});

test('Public sidebar no longer presents the site as an individual 30-day challenge',()=>{
  const html=read('index.html');
  assert.match(html,/OPEN LANGUAGE ACADEMY/);
  assert.match(html,/Учебный курс/);
  assert.match(html,/Один язык — много связей/);
  assert.doesNotMatch(html,/30 дней практики/);
  assert.doesNotMatch(html,/ACADEMY · V4/);
});
