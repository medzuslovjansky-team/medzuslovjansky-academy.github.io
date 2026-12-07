import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const benchmark=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/slovo-grammar-gold.json'),'utf8'));
function normalize(value){return String(value??'').toLocaleLowerCase('ru').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/ё/g,'е').replace(/[^\\p{L}\\p{N}]+/gu,' ').trim();}
export function gradeAnswer(testCase,answer){
 const text=normalize(answer);const missing=testCase.required_terms.filter(term=>!text.includes(normalize(term)));
 const cited=String(answer??'').includes(testCase.required_source_marker);
 return {id:testCase.id,passed:missing.length===0&&cited,coverage:testCase.required_terms.length?1-missing.length/testCase.required_terms.length:1,missing,cited};
}
export function evaluateRows(rows){
 const byId=new Map(benchmark.cases.map(item=>[item.id,item]));
 const results=rows.map(row=>{const testCase=byId.get(row.id);if(!testCase)return {id:row.id,error:'unknown_case'};return {...gradeAnswer(testCase,row.answer),tier:row.tier||'unspecified'};});
 const tiers=[...new Set(results.map(x=>x.tier))].map(tier=>{const subset=results.filter(x=>x.tier===tier&&!x.error);return {tier,attempted:subset.length,passed:subset.filter(x=>x.passed).length,passRate:subset.length?subset.filter(x=>x.passed).length/subset.length:0,meanCoverage:subset.length?subset.reduce((a,x)=>a+x.coverage,0)/subset.length:0};});
 return {total:results.length,known:results.filter(x=>!x.error).length,tiers,results};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const input=process.argv[2];if(!input){console.error('Usage: npm run evaluate:slovo -- responses.jsonl');process.exit(2);}
 const rows=fs.readFileSync(input,'utf8').split(/\\r?\\n/).filter(Boolean).map(line=>JSON.parse(line));
 const report=evaluateRows(rows);console.log(JSON.stringify(report,null,2));
}
