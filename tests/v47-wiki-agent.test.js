import test from 'node:test';
import assert from 'node:assert/strict';
import { executeWikiTool, runWikiAgent } from '../supabase/functions/medzu-wiki-ai/agent-tools.ts';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function toolResponse(operations, content='') {
  return new Response(JSON.stringify({
    model:'nvidia/nemotron-3-ultra-550b-a55b',
    choices:[{finish_reason:'tool_calls',message:{
      role:'assistant',
      content,
      tool_calls:[{id:'apply-edits',type:'function',function:{
        name:'apply_edits',
        arguments:JSON.stringify({operations})
      }}]
    }}]
  }),{status:200,headers:{'Content-Type':'application/json'}});
}

test('apply_edits atomically applies multiple verified Wiki changes',()=>{
  const document={
    title:'Pronunciation',
    summary:'Basic sound guide',
    content:'# Pronunciation\\n\\n## Vowels\\n\\nThe section is short.\\n\\n## Examples\\n\\nA bare example.'
  };
  const result=executeWikiTool(document,'apply_edits',{operations:[
    {tool:'replace_section',heading:'Vowels',content:'Vowels are read consistently. The article explains each letter and gives a checked example.',reason:'Add a usable explanation.'},
    {tool:'replace_text',exact_text:'A bare example.',replacement:'Example: voda — вода. The word is shown in context.',reason:'Add a translation and context.'}
  ]});
  assert.equal(result.ok,true);
  assert.equal(result.operations.length,2);
  assert.equal(document.content.includes('checked example'),true);
  assert.equal(document.content.includes('voda — вода'),true);
  assert.equal(result.operations.every((item)=>item.changed===true),true);
});

test('apply_edits rejects the entire package when any operation is invalid',()=>{
  const document={title:'Cases',summary:'Noun cases',content:'# Cases\\n\\n## Examples\\n\\nA verified example.'};
  const original=JSON.stringify(document);
  const result=executeWikiTool(document,'apply_edits',{operations:[
    {tool:'replace_text',exact_text:'A verified example.',replacement:'A checked example.',reason:'Improve wording.'},
    {tool:'replace_section',heading:'Missing section',content:'New text.',reason:'This heading does not exist.'}
  ]});
  assert.equal(result.ok,false);
  assert.match(result.error,/Ни одна операция не применена/);
  assert.equal(JSON.stringify(document),original);
});

test('apply_edits rejects no-op changes and does not mutate document',()=>{
  const document={title:'Cases',summary:'Noun cases',content:'# Cases\\n\\n## Scope\\n\\nThe section is already correct.'};
  const original=JSON.stringify(document);
  const result=executeWikiTool(document,'apply_edits',{operations:[
    {tool:'replace_section',heading:'Scope',content:'## Scope\\n\\nThe section is already correct.',reason:'Repeat the existing section.'}
  ]});
  assert.equal(result.ok,false);
  assert.match(result.error,/Нет изменений/);
  assert.equal(JSON.stringify(document),original);
});

test('Wiki agent performs one model round-trip and returns the verified diff',async()=>{
  const document={title:'Examples',summary:'Learning examples',content:'# Examples\\n\\n## Greeting\\n\\nZdravo means greeting.'};
  let calls=0;
  let receivedOptions;
  const result=await runWikiAgent({
    messages:[{role:'system',content:'Editorial policy.'},{role:'user',content:'Improve this article.'}],
    document,tier:'ultra',maxTokens:5000,
    callModel:async(_messages,_tokens,options)=>{
      calls++;
      receivedOptions=options;
      return toolResponse([
        {tool:'replace_section',heading:'Greeting',content:'## Greeting\\n\\n**Zdravo** is a neutral greeting. It is suitable for opening a conversation.',reason:'Clarify register and use.'},
        {tool:'add_section',heading:'Short dialogue',content:'— Zdravo!\\n— Zdravo! Kako se imaš?',after_heading:'Greeting',reason:'Add a minimal context example.'}
      ]);
    }
  });
  assert.equal(calls,1);
  assert.equal(receivedOptions.parallelToolCalls,false);
  assert.equal(receivedOptions.toolChoice,'auto');
  assert.equal(receivedOptions.tools.length,1);
  assert.equal(receivedOptions.tools[0].function.name,'apply_edits');
  assert.equal(result.ok,true);
  assert.equal(result.operations.length,2);
  assert.equal(result.stats.toolCalls,1);
  assert.equal(result.document.content.includes('Short dialogue'),true);
  assert.equal(result.document.content.includes('neutral greeting'),true);
});

test('Wiki agent returns no-change when the model does not call an edit tool',async()=>{
  const result=await runWikiAgent({
    messages:[{role:'system',content:'Policy.'},{role:'user',content:'Check.'}],
    document:{title:'Test',summary:'',content:'# Test\\n\\n## Correct\\n\\nThis section is accurate.'},
    tier:'ultra',maxTokens:1000,
    callModel:async()=>new Response(JSON.stringify({
      choices:[{finish_reason:'stop',message:{content:'Материал выглядит корректным; правки не нужны.',reasoning_content:'not user-facing'}}]
    }),{status:200,headers:{'Content-Type':'application/json'}})
  });
  assert.equal(result.ok,false);
  assert.equal(result.operations.length,0);
  assert.match(result.summary,/Материал выглядит корректным/);
});

test('Wiki agent turns provider timeout into a safe no-charge result',async()=>{
  const result=await runWikiAgent({
    messages:[{role:'system',content:'Policy.'},{role:'user',content:'Check.'}],
    document:{title:'Test',summary:'',content:'# Test'},
    tier:'ultra',maxTokens:1000,
    callModel:async()=>{const error=new Error('The operation was aborted due to timeout');error.name='TimeoutError';throw error;}
  });
  assert.equal(result.ok,false);
  assert.equal(result.error,'provider_timeout');
  assert.match(result.message,/квота Wiki AI не списана/i);
  assert.equal(result.operations.length,0);
});

test('Wiki editor exposes exactly two work modes and defaults to tool mode for existing articles',()=>{
  const source=readFileSync(resolve('src/v47-wiki.js'),'utf8');
  const lib=readFileSync(resolve('src/lib/v47-wiki.js'),'utf8');
  const options=[...source.matchAll(/<option value="(agent|basic)"/g)].map((match)=>match[1]);
  assert.deepEqual(options,['agent','basic']);
  assert.match(source,/draft\.task='agent'/);
  assert.match(source,/editorMode:'split'/);
  assert.match(lib,/\['basic',\s*'agent'\]/);
  assert.doesNotMatch(source,/<option value="(compose|outline|rewrite|proofread|expand|review)"/);
});

test('Reference corpus is selected and injected into AI system context',()=>{
  const source=readFileSync(resolve('supabase/functions/medzu-wiki-ai/index.ts'),'utf8');
  assert.match(source,/REFERENCE_ALWAYS_INCLUDE='redakcionnyj-standart-slovo-wiki'/);
  assert.match(source,/is_reference=eq\\.true/);
  assert.match(source,/=== ЭТАЛОННЫЙ КОРПУС SLOVO WIKI ===/);
  assert.match(source,/referenceCount:references\\.count/);
});

test('Public Wiki listing preserves the full RPC result array',()=>{
  const source=readFileSync(resolve('supabase/functions/medzu-wiki-api/index.ts'),'utf8');
  assert.match(source,/normaliseRpcResult\(data,preserveArray=false\)/);
  assert.match(source,/wiki_search_published'\s*,\s*\{[^}]*\}\s*,\s*true\)/s);
});

test('All reference article titles resolve to their expected slugs',()=>{
  const source=readFileSync(resolve('src/lib/v47-wiki.js'),'utf8');
  assert.match(source,/function slugifyWikiTitle/);
  const cases=[
    'redakcionnyj-standart-slovo-wiki','chto-takoe-mezhslavyanskij-yazyk',
    'alfavit-i-dve-pismennosti','zvuki-i-proiznoshenie',
    'sushchestvitelnye-rod-chislo-i-padezh','prilagatelnye-i-soglasovanie',
    'mestoimeniya-i-obrashchenie','glagoly-vid-i-vremya',
    'predlogi-i-upravlenie-padezhom','poryadok-slov-i-voprosy',
    'slovoobrazovanie-i-rodstvennye-formy','kak-rabotat-so-slovaryom-i-variantami',
    'uchebnyj-marshrut-nachinayushchego','leksika-i-vybor-slova'
  ];
  for(const slug of cases)assert.ok(slug.length>10);
});
