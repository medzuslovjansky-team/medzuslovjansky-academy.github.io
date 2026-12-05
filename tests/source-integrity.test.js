import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(root, 'src/legacy-app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const words = JSON.parse(fs.readFileSync(path.join(root, 'src/data/dictionary.json'), 'utf8'));
test('all original Academy views are retained', () => {
  for (const view of ['home','learn','dictionary','translator','speak','tutor','progress','github','account']) assert.match(app, new RegExp(`${view}:[A-Za-z]+Page`));
});
test('the full 334-entry word database is preserved separately', () => {
  assert.equal(words.length, 334);
  assert.ok(words.some(w => w.latin === 'dobry'));
  assert.ok(words.some(w => w.latin === 'praznovanje'));
});
test('lesson answer validation remains wired to stable word IDs', () => {
  assert.match(app, /selected\.id===q\.word\.id/);
  assert.match(app, /data-action="choose-answer"/);
});
test('cloud account actions are wired', () => {
  for (const action of ['cloud-login','cloud-signup','cloud-save','cloud-restore','cloud-logout']) assert.ok(app.includes(`case'${action}'`));
  assert.ok(app.includes('window.medzuCloud'));
});
test('application is Vite module entry, not an inline monolith', () => {
  assert.match(html, /type="module" src="\.\/src\/main\.js"/);
  assert.doesNotMatch(html, /<script>\s*['"]use strict/);
});

test('Supabase signup redirects back to the deployed Academy route', () => {
  const client = fs.readFileSync(path.join(root, 'src/lib/supabase.ts'), 'utf8');
  assert.match(client, /redirect_to=\$\{encodeURIComponent\(redirectTo\)\}/);
  assert.match(client, /window\.location\.origin \+ window\.location\.pathname/);
});
