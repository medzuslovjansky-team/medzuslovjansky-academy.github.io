import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration=fs.readFileSync('supabase/migrations/20261207200000_v501_slovo_hybrid_knowledge_engine.sql','utf8');
const migration530=fs.readFileSync('supabase/migrations/20261207220000_v530_resumable_dictionary_index.sql','utf8');
const dictionaryGold=JSON.parse(fs.readFileSync('tests/fixtures/slovo-dictionary-gold.json','utf8'));
const tutor=fs.readFileSync('supabase/functions/medzu-nvidia-tutor/index.ts','utf8');
const wiki=fs.readFileSync('supabase/functions/medzu-wiki-ai/index.ts','utf8');
const client=fs.readFileSync('src/lib/supabase.ts','utf8');

test('shared knowledge migration provides hybrid full-text and vector retrieval',()=>{
  assert.match(migration,/search_document tsvector/);
  assert.match(migration,/using gin\(search_document\)/);
  assert.match(migration,/slovo_search_knowledge_hybrid/);
  assert.match(migration,/p_embedding extensions\.vector\(1024\) default null/);
  assert.match(migration,/trust_status in \('official','approved','reviewed'\)/);
});

test('dictionary index preserves licence/source metadata and non-verified Cyrillic status',()=>{
  assert.match(migration,/'CC BY-SA 4\.0'/);
  assert.match(migration,/official-isv\.csv/);
  assert.match(migration,/'cyrillic_verified'/);
  assert.match(migration,/'examples_present'/);
  assert.match(migration,/в исходной записи отсутствует/);
});

test('only approved Wiki revisions and approved teaching examples enter retrieval',()=>{
  assert.match(migration,/r\.status='approved'/);
  assert.match(migration,/e\.status='approved'/);
  assert.match(migration,/'Internal Academy content','approved'/);
});

test('tutor uses shared hybrid retrieval, with lexical fallback and no sync on every user message',()=>{
  const start=tutor.indexOf('async function retrieveSemanticKnowledge');
  const end=tutor.indexOf('\nasync function isAcademyAdmin',start);
  assert.ok(start>=0&&end>start);
  const fn=tutor.slice(start,end);
  assert.match(fn,/slovo_search_knowledge_hybrid/);
  assert.match(fn,/p_embedding:vector\?'\['\+vector\.join/);
  assert.match(fn,/p_query:cleanText\(message,1800\)/);
  assert.doesNotMatch(fn,/syncPublishedWikiKnowledge|syncReviewedDictionaryEntries|syncApprovedTrainingKnowledge/);
});

test('admin knowledge sync refreshes Wiki, approved training and dictionary in bounded batches',()=>{
  assert.match(tutor,/if\(action==='knowledge-sync'\)/);
  assert.match(tutor,/syncPublishedWikiKnowledge\(supabaseUrl,secretKey\)/);
  assert.match(tutor,/syncApprovedTrainingKnowledge\(supabaseUrl,secretKey\)/);
  assert.match(tutor,/syncReviewedDictionaryEntries\(supabaseUrl,secretKey\)/);
  assert.match(tutor,/slovo_next_unembedded_dictionary_entries/);
  assert.match(tutor,/p_limit:120/);
  assert.match(tutor,/dictionaryRemaining/);
  assert.match(tutor,/async function restGetPaged/);
  assert.match(tutor,/Range:offset\+'-'\+\(offset\+pageSize-1\)/);
  assert.match(tutor,/async function restCount/);
  assert.match(tutor,/Prefer:'count=exact'/);
  assert.match(tutor,/restRpc\(supabaseUrl,secretKey,'slovo_next_unembedded_dictionary_entries'/);
  assert.match(tutor,/restCount\(supabaseUrl,secretKey,[\s\S]*dictionary_entries/);
});

test('Wiki AI uses the same hybrid RPC and can retrieve without embeddings',()=>{
  const start=wiki.indexOf('async function loadSemanticKnowledge');
  const end=wiki.indexOf('\nasync function getPrompt',start);
  assert.ok(start>=0&&end>start);
  const fn=wiki.slice(start,end);
  assert.match(fn,/slovo_search_knowledge_hybrid/);
  assert.match(fn,/p_embedding:vector\?'\['\+vector\.join/);
  assert.match(fn,/p_query:query/);
  assert.match(fn,/if\(embedded\.ok\)/);
});

test('admin indexing UI can run multiple batches and report progress',()=>{
  assert.match(client,/async syncSlovoKnowledge\(onProgress\?/);
  assert.match(client,/while \(true\)/);
  assert.doesNotMatch(client,/batch < 24/);
  assert.match(client,/latest\.dictionarySynced === 0/);
  assert.match(client,/onProgress\?\.\(latest\)/);
  assert.match(client,/latest\.complete \|\| !latest\.semanticAvailable \|\| latest\.dictionaryRemaining <= 0/);
});

test('Tutor admin quota bypass is server-verified and remains logged',()=>{
  const quotaMigration=fs.readFileSync('supabase/migrations/20261207210000_v511_tutor_admin_unlimited.sql','utf8');
  assert.match(quotaMigration,/public\.v5_dictionary_admins/);
  assert.match(quotaMigration,/if v_admin then/);
  assert.match(quotaMigration,/request_count=daily_usage\.request_count\+1/);
  assert.match(quotaMigration,/return query select true,v_used,v_reset/);
  assert.match(tutor,/adminUnlimited=await isAcademyAdmin\(supabaseUrl,secretKey,user\.id\)/);
  assert.match(tutor,/limit:adminUnlimited\?-1:DAILY_LIMIT/);
  assert.match(tutor,/unlimited:adminUnlimited/);
});

test('Tutor quota display does not falsely show the daily limit for administrators',()=>{
  const legacy=fs.readFileSync('src/legacy-app.js','utf8');
  assert.match(legacy,/status\.adminUnlimited===true/);
  assert.match(legacy,/result\.unlimited===true\|\|result\.limit===-1/);
  assert.doesNotMatch(legacy,/Общий лимит — до 10 запросов в день/);
});

test('V5.3 selects missing dictionary vectors directly in Postgres and exposes an exact remaining count',()=>{
  assert.match(migration530,/slovo_next_unembedded_dictionary_entries/);
  assert.match(migration530,/not exists/);
  assert.match(migration530,/embedding_model = '@cf\/baai\/bge-m3'/);
  assert.match(migration530,/limit least\(greatest\(coalesce\(p_limit, 120\), 1\), 120\)/);
  assert.match(migration530,/slovo_count_missing_dictionary_embeddings/);
  assert.match(migration530,/to service_role/);
  assert.match(tutor,/dictionary_index_stalled_missing_candidates/);
});

test('knowledge sync is split into explicit Wiki, training and dictionary stages',()=>{
  assert.match(tutor,/syncSource=\['wiki','training','dictionary','all'\]/);
  assert.match(tutor,/syncSource==='wiki'/);
  assert.match(tutor,/syncSource==='training'/);
  assert.match(tutor,/syncSource==='dictionary'/);
  assert.match(client,/for \(const source of \['wiki', 'training', 'dictionary'\] as const\)/);
  assert.match(client,/source !== 'dictionary'/);
});

test('dictionary gold benchmark is source-grounded and labels unverified Cyrillic separately',()=>{
  assert.equal(dictionaryGold.items.length,200);
  assert.equal(dictionaryGold.scope,'dictionary lookup and Russian gloss retrieval only; not an independent linguistic gold standard');
  const categories=new Map();
  const ids=new Set();
  for(const item of dictionaryGold.items){
    assert.ok(item.id&&item.source_id&&item.prompt&&item.lemma&&item.expected_answer&&item.part_of_speech);
    assert.ok(!ids.has(item.source_id));
    ids.add(item.source_id);
    categories.set(item.category,(categories.get(item.category)||0)+1);
    assert.equal(item.source_url,'https://interslavic-dictionary.com/');
    assert.match(item.source_attribution,/CC BY-SA 4\.0/);
    assert.equal(item.cyrillic_status,'automatic_transliteration_unverified');
  }
  assert.equal(categories.size,10);
  for(const count of categories.values()) assert.equal(count,20);
});

test('indexing UI distinguishes total indexed Wiki and training chunks from newly synced rows',()=>{
  const legacy=fs.readFileSync('src/legacy-app.js','utf8');
  assert.match(legacy,/Wiki в базе:/);
  assert.match(legacy,/wikiIndexed/);
  assert.match(legacy,/trainingIndexed/);
  assert.match(client,/wikiIndexed: number/);
  assert.match(client,/trainingIndexed: number/);
});

test('release metadata and offline cache are aligned to V5.3.1',()=>{
  const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
  const html=fs.readFileSync('index.html','utf8');
  const legacy=fs.readFileSync('src/legacy-app.js','utf8');
  const sw=fs.readFileSync('public/sw.js','utf8');
  assert.equal(pkg.version,'5.3.1');
  assert.match(html,/V5\.3\.1/);
  assert.match(legacy,/V5\.3\.1/);
  assert.match(sw,/medzu-academy-v531-resumable-knowledge-index/);
});

test('Tutor attaches stable evidence markers to retrieved knowledge and requires source discipline',()=>{
  assert.ok(tutor.includes("const sourceMarker='[K'"));
  assert.match(tutor,/ставь соответствующий маркер непосредственно после каждого утверждения/);
  assert.match(tutor,/Не придумывай маркеры, заголовки, URL или источники/);
});
