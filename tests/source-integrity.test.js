import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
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


test('progress import and cloud restore both use the same validated normalizer', () => {
  assert.match(app, /normalizeState\(JSON\.parse\(raw\)\)/);
  assert.match(app, /state=normalizeState\(remote\.state\)/);
  assert.match(app, /state=normalizeState\(source\)/);
  assert.match(app, /file\.size>262144/);
});

test('production Vite configuration does not publish source maps', () => {
  const vite = fs.readFileSync(path.join(root, 'vite.config.js'), 'utf8');
  assert.match(vite, /sourcemap:\s*false/);
});

test('Supabase auth sessions are tab-scoped with legacy localStorage cleanup', () => {
  const client = fs.readFileSync(path.join(root, 'src/lib/supabase.ts'), 'utf8');
  assert.match(client, /sessionStorage\.getItem\(SESSION_KEY\)/);
  assert.match(client, /sessionStorage\.setItem\(SESSION_KEY/);
  assert.match(client, /localStorage\.removeItem\(SESSION_KEY\)/);
  assert.doesNotMatch(client, /localStorage\.setItem\(SESSION_KEY/);
});


test('V4.5 module is loaded after the Academy bridge and navigation is isolated', () => {
  const entry = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
  const v45 = fs.readFileSync(path.join(root, 'src/v45.js'), 'utf8');
  assert.match(entry, /await import\('\.\/legacy-app\.js'\);[\s\S]*await import\('\.\/v45\.js'\);/);
  assert.match(app, /window\.medzuAcademy = Object\.freeze/);
  assert.match(v45, /dataset\.view = 'v45'/);
  assert.doesNotMatch(v45, /fetch\s*\(/);
});

test('V4.5 progress is normalized and preserved in export/cloud state', () => {
  const normalizer = fs.readFileSync(path.join(root, 'src/lib/progress-state.js'), 'utf8');
  assert.match(normalizer, /v45: \{ completed: v45Completed, scores: v45Scores \}/);
  assert.match(normalizer, /Math\.min\(100, Math\.max\(0, score\)\)/);
  assert.match(app, /completeV45/);
});

test('package declares V5.0 and workflow generates a lockfile for review', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/deploy.yml'), 'utf8');
  assert.equal(pkg.version, '5.0.0');
  assert.match(pkg.scripts.check, /v45-learning\.js/);
  assert.match(workflow, /npm install --no-audit --no-fund/);
  assert.match(workflow, /Upload generated lockfile for review/);
});


test('PWA shell cache is versioned for the V5.1 update', () => {
  const worker = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
  assert.match(worker, /medzu-academy-v51-shell/);
  assert.match(worker, /await cache\.put\(req, response\.clone\(\)\)/);
});


test('GitHub Pages project-site base uses the repository path, not organization root', () => {
  const vite = fs.readFileSync(path.join(root, 'vite.config.js'), 'utf8');
  assert.match(vite, /base:\s*'\/medzuslovjansky-academy\.github\.io\/'/);
});


test('V5 NVIDIA tutor is optional, authenticated and keeps provider keys server-side', () => {
  const client = fs.readFileSync(path.join(root, 'src/lib/supabase.ts'), 'utf8');
  const helper = fs.readFileSync(path.join(root, 'src/lib/v5-ai.js'), 'utf8');
  const edge = fs.readFileSync(path.join(root, 'supabase/functions/medzu-nvidia-tutor/index.ts'), 'utf8');
  const config = fs.readFileSync(path.join(root, 'supabase/config.toml'), 'utf8');
  assert.match(app, /toggle-nvidia-ai/);
  assert.match(app, /tutorReply\(q\)/);
  assert.doesNotMatch(app, /medzu_ai_endpoint|saveAiEndpoint|testAiEndpoint/);
  assert.match(client, /functions\/v1\/medzu-nvidia-tutor/);
  assert.doesNotMatch(client, /NVIDIA_API_KEY|SUPABASE_SECRET_KEYS|SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(helper, /V5_AI_DAILY_LIMIT = 10/);
  assert.match(edge, /NVIDIA_API_KEY/);
  assert.match(edge, /NVIDIA_ALLOWED_USER_IDS/);
  assert.match(edge, /NVIDIA_AI_ENTERPRISE_LICENSED/);
  assert.match(edge, /v5_consume_ai_request/);
  assert.match(config, /verify_jwt = false/);
});

test('V5 AI quota is server-only and private from browser roles', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/sql/v5_ai_usage.sql'), 'utf8');
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all on table public\.v5_ai_usage_daily from anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.v5_consume_ai_request\(uuid, integer\) to service_role/i);
  assert.match(sql, /security invoker/i);
});

test('V5.1 keeps its PWA cache namespace separate from V4.5', () => {
  const worker = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
  assert.match(worker, /medzu-academy-v51-shell/);
  assert.doesNotMatch(worker, /medzu-academy-v45-shell/);
});


test('V5 NVIDIA beta preference is scoped to the signed-in user and cleared on logout', () => {
  assert.match(app, /localStorage\.setItem\('medzu_ai_provider_user',session\.user\.id\)/);
  assert.match(app, /localStorage\.getItem\('medzu_ai_provider_user'\)===currentSession\.user\.id/);
  assert.match(app, /localStorage\.removeItem\('medzu_ai_provider_user'\)/);
});

test('V5 quota SQL uses a single consistent target alias for atomic limit checks', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/sql/v5_ai_usage.sql'), 'utf8');
  assert.match(sql, /insert into public\.v5_ai_usage_daily as daily_usage/);
  assert.match(sql, /where daily_usage\.request_count < p_daily_limit/);
  assert.match(sql, /from public\.v5_ai_usage_daily as daily_usage/);
  assert.doesNotMatch(sql, /as usage\b/);
});


test('V5 Edge Function source parses and rejects oversized request bodies', () => {
  const edge = fs.readFileSync(path.join(root, 'supabase/functions/medzu-nvidia-tutor/index.ts'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(edge, { filename: 'medzu-nvidia-tutor/index.ts' }));
  assert.match(edge, /MAX_REQUEST_CHARS = 20000/);
  assert.match(edge, /request_too_large/);
  assert.match(edge, /invalid_json/);
  assert.ok(edge.includes('temperature: 1.0'));
  assert.ok(edge.includes('top_p: 0.95'));
  assert.ok(edge.includes('max_tokens: 2048'));
  assert.ok(edge.includes('chat_template_kwargs: { enable_thinking: true }'));
});

test('V5.1 tutor output is rendered by a safe Markdown formatter', () => {
  const appSource = fs.readFileSync(path.join(root, 'src/legacy-app.js'), 'utf8');
  const formatter = fs.readFileSync(path.join(root, 'src/lib/tutor-format.js'), 'utf8');
  assert.match(appSource, /renderTutorMarkdown\(m\.text\)/);
  assert.match(formatter, /escapeHtml/);
  assert.match(formatter, /<strong>/);
  assert.doesNotMatch(formatter, /innerHTML\s*=|DOMPurify|marked/);
});
test('V5.1 dictionary editor is server-admin-only and stages proposals before approval', () => {
  const edge = fs.readFileSync(path.join(root, 'supabase/functions/medzu-dictionary-admin/index.ts'), 'utf8');
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/20261206100000_v51_dictionary_admin.sql'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'src/lib/supabase.ts'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(edge, { filename: 'medzu-dictionary-admin/index.ts' }));
  assert.match(edge, /isAdmin/);
  assert.match(edge, /admin_only/);
  assert.match(edge, /v5_review_dictionary_proposal/);
  assert.match(edge, /v5_rollback_dictionary_change/);
  assert.match(sql, /v5_dictionary_admins/);
  assert.match(sql, /exactly one existing Auth user/i);
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /security invoker/i);
  assert.match(sql, /revoke all on table public\.v5_dictionary_proposals from public, anon, authenticated/i);
  assert.match(client, /functions\/v1\/medzu-dictionary-admin/);
  assert.doesNotMatch(client, /SUPABASE_SERVICE_ROLE_KEY|NVIDIA_API_KEY/);
});
