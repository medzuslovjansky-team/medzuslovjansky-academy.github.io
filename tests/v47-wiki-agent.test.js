import test from 'node:test';
import assert from 'node:assert/strict';
import { executeWikiTool, runWikiAgent } from '../supabase/functions/medzu-wiki-ai/agent-tools.ts';
import { slugifyWikiTitle } from '../src/lib/v47-wiki.js';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

test('Wiki agent executes a section tool and recovers when final prose is empty', async () => {
  const document = {
    title: 'Pronunciation',
    summary: 'Rules and examples',
    content: '# Pronunciation\n\n## Examples\n\nRepeated example line.\n\n## Stress\n\nStress is marked here.',
    sources: []
  };
  const responses = [
    {
      choices: [{
        message: {
          role: 'assistant',
          content: null,
          tool_calls: [{id:'call_inspect',type:'function',function:{name:'inspect_article',arguments:'{}'}}]
        },
        finish_reason: 'tool_calls'
      }]
    },
    {
      choices: [{
        message: {
          role: 'assistant',
          content: null,
          tool_calls: [{
            id:'call_replace',
            type:'function',
            function:{
              name:'replace_section',
              arguments:JSON.stringify({
                heading:'Examples',
                content:'The examples have been consolidated.',
                reason:'Remove duplicated example wording'
              })
            }
          }]
        },
        finish_reason: 'tool_calls'
      }]
    },
    {
      choices: [{
        message: {role:'assistant',content:'',reasoning_content:'The work is complete.'},
        finish_reason: 'stop'
      }]
    }
  ];
  let callIndex=0;
  const result=await runWikiAgent({
    messages:[{role:'system',content:'Editor policy.'},{role:'user',content:'Fix duplicate examples.'}],
    document,tier:'pro',maxTokens:1600,
    callModel:async()=>new Response(JSON.stringify(responses[callIndex++]),{status:200,headers:{'Content-Type':'application/json'}})
  });
  assert.equal(callIndex,3);
  assert.equal(result.operations.length,1);
  assert.match(result.document.content,/The examples have been consolidated/);
  assert.match(result.summary,/Подготовлены реальные изменения/);
  assert.equal(result.operations[0].changed,true);
  assert.equal(result.stats.changedOperations,1);
  assert.match(result.reviewNotes.join(' '),/итоговое резюме/);
});

test('Wiki agent ignores reasoning_content and reports no change honestly', async () => {
  const result=await runWikiAgent({
    messages:[{role:'system',content:'Editor policy.'},{role:'user',content:'Inspect.'}],
    document:{title:'Test',summary:'',content:'# Test',sources:[]},
    tier:'ultra',maxTokens:500,
    callModel:async()=>new Response(JSON.stringify({
      model:'nvidia/nemotron-3-ultra-550b-a55b',
      choices:[{message:{role:'assistant',content:'',reasoning_content:'Private reasoning is not the final answer.'},finish_reason:'stop'}]
    }),{status:200,headers:{'Content-Type':'application/json'}})
  });
  assert.equal(result.operations.length,0);
  assert.match(result.summary,/не подготовила реальных изменений/i);
  assert.match(result.reviewNotes.join(' '),/Ничего не применено/);
});



test('Wiki tools reject no-op edits and leave the document untouched', () => {
  const document={
    title:'Cases',
    summary:'Noun cases',
    content:'# Cases\n\n## Scope\n\nThe section is already correct.\n\n## Examples\n\nA checked example.'
  };
  const original=document.content;
  const noOpSection=executeWikiTool(document,'replace_section',{
    heading:'Scope',
    content:'## Scope\n\nThe section is already correct.',
    reason:'No actual correction'
  });
  assert.equal(noOpSection.ok,false);
  assert.match(noOpSection.error,/Нет изменений/);
  assert.equal(document.content,original);

  const noOpText=executeWikiTool(document,'replace_text',{
    exact_text:'A checked example.',
    replacement:'A checked example.',
    reason:'Repeat the same example'
  });
  assert.equal(noOpText.ok,false);
  assert.match(noOpText.error,/Нет изменений/);
  assert.equal(document.content,original);

  const noOpMetadata=executeWikiTool(document,'update_metadata',{
    title:'Cases',summary:'Noun cases',reason:'No metadata change'
  });
  assert.equal(noOpMetadata.ok,false);
  assert.match(noOpMetadata.error,/Метаданные уже совпадают/);
  assert.equal(document.content,original);
});

test('Wiki agent continues after a rejected no-op and records only a real change', async () => {
  const document={
    title:'Cases',
    summary:'Noun cases',
    content:'# Cases\n\n## Scope\n\nThe section is already correct.\n\n## Examples\n\nAn example without a translation.'
  };
  const responses=[
    {choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'inspect',type:'function',function:{name:'inspect_article',arguments:'{}'}}]},finish_reason:'tool_calls'}]},
    {choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'noop',type:'function',function:{name:'replace_section',arguments:JSON.stringify({heading:'Scope',content:'## Scope\n\nThe section is already correct.',reason:'Try a duplicate edit'})}}]},finish_reason:'tool_calls'}]},
    {choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'read',type:'function',function:{name:'get_section',arguments:JSON.stringify({heading:'Examples'})}}]},finish_reason:'tool_calls'}]},
    {choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'edit',type:'function',function:{name:'replace_section',arguments:JSON.stringify({heading:'Examples',content:'An example with a precise translation and a short explanation of the grammatical form.',reason:'Add the missing translation and grammatical explanation'})}}]},finish_reason:'tool_calls'}]},
    {choices:[{message:{role:'assistant',content:JSON.stringify({summary:'Добавлен перевод и объяснение к примеру.',changeSummary:'Улучшен учебный пример.',reviewNotes:[]})},finish_reason:'stop'}]}
  ];
  let index=0;
  const result=await runWikiAgent({
    messages:[{role:'system',content:'Editor policy.'},{role:'user',content:'Improve the examples without changing correct sections.'}],
    document,tier:'ultra',maxTokens:6000,
    callModel:async(_messages,_tokens,options)=>{
      assert.equal(options.parallelToolCalls,false);
      return new Response(JSON.stringify({model:'nvidia/nemotron-3-ultra-550b-a55b',...responses[index++]}),{status:200,headers:{'Content-Type':'application/json'}});
    }
  });
  assert.equal(index,5);
  assert.equal(result.operations.length,1);
  assert.equal(result.stats.toolCalls,4);
  assert.equal(result.document.content.includes('The section is already correct.'),true);
  assert.match(result.document.content,/precise translation and a short explanation/);
  assert.equal(result.operations[0].target,'Examples');
  assert.equal(result.operations[0].changed,true);
});

test('Ultra tool-calling request uses the documented non-empty reasoning template', () => {
  const source=readFileSync(resolve('supabase/functions/medzu-wiki-ai/index.ts'),'utf8');
  assert.match(source,/providerCall\(config,history,tier,limit,\{\.\.\.options,agentMode:true\}\)/);
  assert.match(source,/enable_thinking:true,force_nonempty_content:true/);
  assert.match(source,/requestedTask==='agent'&&requestedTier==='flash'\?'pro':requestedTier/);
  assert.doesNotMatch(source,/providerCall\(config,history,'pro',limit,options\)/);
});

test('Reference corpus is explicitly selected and injected into AI system context', () => {
  const source=readFileSync(resolve('supabase/functions/medzu-wiki-ai/index.ts'),'utf8');
  assert.match(source,/REFERENCE_ALWAYS_INCLUDE='redakcionnyj-standart-slovo-wiki'/);
  assert.match(source,/is_reference=eq\.true/);
  assert.match(source,/=== ЭТАЛОННЫЙ КОРПУС SLOVO WIKI ===/);
  assert.match(source,/referenceCount:references\.count/);
});


test('All 14 reference article titles resolve to their stored Wiki slugs', () => {
  const cases = [
    ['Редакционный стандарт Slovo Wiki','redakcionnyj-standart-slovo-wiki'],
    ['Что такое межславянский язык','chto-takoe-mezhslavyanskij-yazyk'],
    ['Алфавит и две письменности','alfavit-i-dve-pismennosti'],
    ['Звуки и произношение','zvuki-i-proiznoshenie'],
    ['Существительные: род, число и падеж','sushchestvitelnye-rod-chislo-i-padezh'],
    ['Прилагательные и согласование','prilagatelnye-i-soglasovanie'],
    ['Местоимения и обращение','mestoimeniya-i-obrashchenie'],
    ['Глаголы: вид и время','glagoly-vid-i-vremya'],
    ['Предлоги и управление падежом','predlogi-i-upravlenie-padezhom'],
    ['Порядок слов и вопросы','poryadok-slov-i-voprosy'],
    ['Словообразование и родственные формы','slovoobrazovanie-i-rodstvennye-formy'],
    ['Как работать со словарём и вариантами','kak-rabotat-so-slovaryom-i-variantami'],
    ['Учебный маршрут начинающего','uchebnyj-marshrut-nachinayushchego'],
    ['Лексика и выбор слова','leksika-i-vybor-slova']
  ];
  for (const [title, slug] of cases) assert.equal(slugifyWikiTitle(title), slug, title);
});

test('Wiki editor keeps the AI proposal outside the editor/assistant grid', () => {
  const source=readFileSync(resolve('src/v47-wiki.js'),'utf8');
  const css=readFileSync(resolve('src/v47.css'),'utf8');
  assert.match(source,/class="wiki-editor-grid wiki-editor-grid-v49"/);
  assert.match(source,/<div id="wiki-agent-preview-root">/);
  assert.ok(source.includes('function renderAgentProposal(){'));
  assert.ok(css.includes('.wiki-editor-grid-v49{display:grid;grid-template-columns:minmax(0,1fr)'));
  assert.ok(css.includes('.wiki-agent-preview-v49{width:100%;max-width:none'));
});

test('A cached agent proposal preserves Ultra model and selected reference articles', () => {
  const source=readFileSync(resolve('supabase/functions/medzu-wiki-ai/index.ts'),'utf8');
  assert.ok(source.includes('proposal.model=config.model'));
  assert.ok(source.includes('proposal.tier=effectiveTier'));
  assert.ok(source.includes('proposal.referenceSlugs=references.slugs'));
  assert.ok(source.includes('const stored=JSON.stringify(proposal)'));
});
