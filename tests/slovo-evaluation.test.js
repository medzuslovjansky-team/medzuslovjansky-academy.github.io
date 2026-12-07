import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gradeAnswer, evaluateRows } from '../src/lib/slovo-evaluation.js';
const grammar=JSON.parse(fs.readFileSync('src/data/slovo-grammar-corpus.json','utf8'));
const benchmark=JSON.parse(fs.readFileSync('tests/fixtures/slovo-grammar-gold.json','utf8'));
test('grammar corpus is sourced from published reference Wiki articles',()=>{
 assert.equal(grammar.sources.length,7);
 assert.equal(grammar.rules.length,31);
 for(const rule of grammar.rules)assert.ok(grammar.sources.some(source=>source.slug===rule.source_slug),rule.id);
});
test('grammar benchmark covers seven grammar reference articles and thirty questions',()=>{
 assert.equal(benchmark.cases.length,30);
 assert.equal(new Set(benchmark.cases.map(item=>item.source_slug)).size,7);
 for(const item of benchmark.cases){assert.ok(item.question);assert.ok(item.required_terms.length>=2);}
});
test('grader normalizes case and diacritics and requires evidence marker',()=>{
 const item=benchmark.cases.find(x=>x.id==='G007');
 const pass=gradeAnswer(item,'[K2] Dobry, dobro, dobra — мужской, средний и женский род.');
 assert.equal(pass.passed,true);
 const noCitation=gradeAnswer(item,'Dobry, dobro, dobra — мужской, средний и женский род.');
 assert.equal(noCitation.passed,false);
});
test('evaluation report separates model tiers and reports coverage',()=>{
 const result=evaluateRows([
  {id:'G007',tier:'flash',answer:'[K1] dobry dobro dobra'},
  {id:'G007',tier:'pro',answer:'dobry dobro'},
  {id:'unknown',tier:'ultra',answer:'x'}
 ]);
 assert.equal(result.known,2);
 assert.equal(result.tiers.find(x=>x.tier==='flash').passed,1);
 assert.equal(result.tiers.find(x=>x.tier==='pro').passed,0);
 assert.equal(result.results[2].error,'unknown_case');
});

test('Wiki submission runs a non-blocking quality checklist before editorial review',()=>{
  const wiki=fs.readFileSync('src/v47-wiki.js','utf8');
  assert.match(wiki,/Объём текста \(не менее 120 слов\)/);
  assert.match(wiki,/Структура \(не менее двух заголовков\)/);
  assert.match(wiki,/Источники \(желательно два и более\)/);
  assert.match(wiki,/Отправить материал на редакционную проверку всё равно\?/);
});
