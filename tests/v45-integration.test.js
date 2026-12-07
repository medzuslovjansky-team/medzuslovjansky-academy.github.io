import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const app = read('src/legacy-app.js');

test('Slovo V1 has clear Flash/Pro identities and account-scoped chat state', () => {
  assert.match(app, /Slovo AI V1.5 Flash/);
  assert.match(app, /Slovo AI V1.5 Pro/);
  assert.match(app, /function currentChatScope\(\)/);
  assert.match(app, /function ensureChatOwner\(\)/);
  assert.match(app, /state\.chatOwnerId!==scope/);
  assert.match(app, /renderTutorMarkdown\(message\.text\)/);
});
test('Sending and receiving chat messages never call the full page renderer', () => {
  const start = app.indexOf('async function sendChat(q){');
  const end = app.indexOf('function renderAdminDictionaryPanel(){', start);
  assert.ok(start >= 0 && end > start);
  const send = app.slice(start, end);
  assert.doesNotMatch(send, /render\(\)/);
  assert.match(send, /appendTutorBubble\(userMessage\)/);
  assert.match(send, /updateTutorBubble\(pendingNode,pending\)/);
  assert.match(send, /scrollTutorChatToBottom\(\)/);
});
test('Account page keeps backup import/export but GitHub/export page is removed', () => {
  const index = read('index.html');
  assert.doesNotMatch(index, /data-view="github"|GitHub и экспорт|Облачный аккаунт/);
  assert.ok(index.includes('Medžuslovjansky Academy · V5.4.0'));
  assert.match(app, /data-action="export-data"/);
  assert.match(app, /data-action="import-data"/);
  assert.doesNotMatch(app, /function githubPage\(\)/);
  assert.doesNotMatch(app, /автономен в пределах этой HTML-страницы/i);
});
test('Supabase browser client has model selectors but never contains server secrets', () => {
  const client = read('src/lib/supabase.ts');
  assert.match(client, /askSlovoAi/);
  assert.match(client, /getSlovoAiStatus/);
  assert.match(client, /createSlovoTrainingExample/);
  assert.doesNotMatch(client, /NVIDIA_API_KEY|SLOVO_FLASH_API_KEY|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY/);
});
test('Tutor Edge Function parses and restricts Flash/Pro server credentials', () => {
  const edge = read('supabase/functions/medzu-nvidia-tutor/index.ts');
  assert.doesNotThrow(() => new vm.Script(edge, { filename: 'medzu-nvidia-tutor/index.ts' }));
  assert.match(edge, /SLOVO_FLASH_API_KEY/);
  assert.match(edge, /NVIDIA_API_KEY/);
  assert.match(edge, /NVIDIA_ALLOWED_USER_IDS/);
  assert.match(edge, /NVIDIA_AI_ENTERPRISE_LICENSED/);
  assert.match(edge, /v5_consume_ai_request/);
  assert.match(edge, /v45_search_slovo_training_examples/);
  assert.match(edge, /MAX_HISTORY = 10/);
  assert.match(edge, /Backward compatibility: V5.1 clients/);
  assert.match(edge, /body\?\.tier===undefined/);
  assert.match(edge, /trainingExamplesUsed/);
});
test('Dictionary admin Edge Function exposes editor and corpus actions only via admin guard', () => {
  const edge = read('supabase/functions/medzu-dictionary-admin/index.ts');
  assert.doesNotThrow(() => new vm.Script(edge, { filename: 'medzu-dictionary-admin/index.ts' }));
  assert.match(edge, /isAdmin/);
  assert.match(edge, /training-propose/);
  assert.match(edge, /training-review/);
  assert.match(edge, /training-export/);
  assert.match(edge, /v45_review_slovo_training_example/);
});
test('Training migration protects corpus tables with RLS and SECURITY INVOKER RPCs', () => {
  const sql = read('supabase/migrations/20261206083506_v45_slovo_training.sql');
  assert.match(sql, /v45_slovo_training_examples/);
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /security invoker/i);
  assert.match(sql, /status text not null default 'pending'/);
  assert.match(sql, /status='approved'/);
  assert.match(sql, /revoke all on table public\.v45_slovo_training_examples from public, anon, authenticated/i);
  assert.match(sql, /v45_search_slovo_training_examples/);
});
test('Offline PWA cache changes for the V4.8.0 Wiki release', () => {
  const sw = read('public/sw.js');
  assert.match(sw, /medzu-academy-v540-slovo-quality-evaluation/);
});
test('The app presents itself as V5.4.0 with consistent release metadata', () => {
  const pkg = JSON.parse(read('package.json'));
  const manifest = read('public/manifest.webmanifest');
  const index = read('index.html');
  assert.equal(pkg.version, '5.4.0');
  assert.ok(manifest.includes('V5.4.0'));
  assert.ok(index.includes('Medžuslovjansky Academy · V5.4.0'));
});

test('Auth sessions persist across tabs and migrate old tab-scoped sessions',()=>{const c=read('src/lib/supabase.ts'),h=read('src/lib/auth-session.js');assert.match(c,/persistentStorage:\s*localStorage/);assert.match(c,/tabStorage:\s*sessionStorage/);assert.match(h,/safeSet\(persistentStorage,\s*storageKey,\s*tabValue\)/);assert.match(h,/safeRemove\(persistentStorage,\s*storageKey\)/)});
test('Ultra is available to verified admins and remains allowlisted for other accounts',()=>{const e=read('supabase/functions/medzu-nvidia-tutor/index.ts');assert.match(e,/SLOVO_ULTRA_ALLOWED_USER_IDS/);assert.match(e,/function ultraAccessAllowed\(userId,adminUnlimited=false\)/);assert.match(e,/if\(adminUnlimited\)return true/);assert.match(e,/const aiAccess=aiAccessAllowed\(user\.id\)\|\|adminUnlimited/);assert.match(e,/ultraAccessAllowed\(user\.id,adminUnlimited\)/);assert.match(e,/nvidia\/nemotron-3-ultra-550b-a55b/);assert.match(e,/ultra_not_allowed/);assert.match(e,/ultraConfigured/)});
