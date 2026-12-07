import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const researcher=fs.readFileSync('supabase/functions/medzu-wiki-research/index.ts','utf8');
const wikiUi=fs.readFileSync('src/v47-wiki.js','utf8');
const client=fs.readFileSync('src/lib/supabase.ts','utf8');
const packageJson=JSON.parse(fs.readFileSync('package.json','utf8'));

test('Researcher is server-authenticated and administrator-only',()=>{
  assert.match(researcher,/authenticate\(url,publishable,token\)/);
  assert.match(researcher,/isAdmin\(url,secret,user\.id\)/);
  assert.match(researcher,/admin_only/);
  assert.match(researcher,/v5_dictionary_admins/);
});

test('Researcher validates HTTPS and restricts source host allowlist',()=>{
  assert.match(researcher,/const ALLOWED_HOSTS = new Set/);
  assert.match(researcher,/value\.protocol!=='https:'/);
  assert.match(researcher,/!ALLOWED_HOSTS\.has\(value\.hostname\)/);
  for(const host of ['en.wikipedia.org','ru.wikipedia.org','www.wikidata.org','interslavic-dictionary.com','steen.free.fr','en.wiktionary.org','ru.wiktionary.org'])
    assert.ok(researcher.includes(host), 'expected allowlisted host '+host);
  assert.match(researcher,/cross_domain_redirect_blocked/);
  assert.match(researcher,/redirect:'manual'/);
});

test('Researcher bounds source count, fetch size, redirects and network duration',()=>{
  assert.match(researcher,/const MAX_SOURCE_BYTES=1000000/);
  assert.match(researcher,/const MAX_SOURCES=8/);
  assert.match(researcher,/source_redirect_limit/);
  assert.match(researcher,/AbortSignal\.timeout\(15000\)/);
  assert.match(researcher,/source_content_type_unsupported/);
});

test('Researcher retains provenance and never publishes or approves collected sources',()=>{
  assert.match(researcher,/license_label:source\.license\|\|'unknown'/);
  assert.match(researcher,/reliability:'unassessed'/);
  assert.match(researcher,/trust_status:'unverified'/);
  assert.match(researcher,/wiki_create_page/);
  assert.match(researcher,/p_ai_assisted:true/);
  assert.match(researcher,/status:'drafted'/);
  assert.doesNotMatch(researcher,/wiki_review_revision/);
  assert.doesNotMatch(researcher,/status:'published'/);
  assert.match(researcher,/aiSynthesis:false/);
});

test('Researcher attaches sources to draft revision and stores research job status',()=>{
  assert.match(researcher,/wiki_research_jobs/);
  assert.match(researcher,/wiki_revision_sources/);
  assert.match(researcher,/source_manifest:manifest/);
  assert.match(researcher,/status:'failed'/);
});

test('Wiki UI exposes Researcher to admins and sends bounded source requests',()=>{
  assert.match(wikiUi,/data-wiki-action="research"/);
  assert.match(wikiUi,/async function showResearcher/);
  assert.match(wikiUi,/wikiResearch\(\{action:'run'/);
  assert.match(wikiUi,/slice\(0,8\)/);
  assert.match(wikiUi,/Wikipedia · Wikidata · Wiktionary/);
  assert.match(wikiUi,/Открыть черновик исследования/);
});

test('Client Researcher request is authenticated and has a long but bounded timeout',()=>{
  assert.match(client,/async wikiResearch\(payload: Record<string, unknown>\)/);
  assert.match(client,/medzu-wiki-research/);
  assert.match(client,/endpoint === 'medzu-wiki-research' \? 145000/);
});

test('CI syntax-checks the Researcher function',()=>{
  assert.match(packageJson.scripts.check,/medzu-wiki-research\/index\.ts/);
});

test('Researcher produces a source comparison matrix with bounded excerpts and explicit unverified status',()=>{
  assert.match(researcher,/## Матрица источников/);
  assert.match(researcher,/не более 24 слов/);
  assert.match(researcher,/independentDomains/);
  assert.match(researcher,/trust_status:'unverified'/);
  assert.match(researcher,/не усредняй разные нормы/);
});
