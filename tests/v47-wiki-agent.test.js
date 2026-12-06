import test from 'node:test';
import assert from 'node:assert/strict';
import { executeWikiTool, runWikiAgent } from '../supabase/functions/medzu-wiki-ai/agent-tools.ts';
import { slugifyWikiTitle } from '../src/lib/v47-wiki.js';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

test('Wiki agent applies one or more edits in a single model response', async () => {
  const document = {
    title: 'Pronunciation',
    summary: 'Rules and examples',
    content: '# Pronunciation\n\n## Examples\n\nRepeated example line.\n\n## Stress\n\nStress is marked here.',
    sources: []
  };
  let callIndex=0;
  const result=await runWikiAgent({
    messages:[{role:'system',content:'Editor policy.'},{role:'user',content:'Improve the examples and only make supported changes.'}],
    document,tier:'ultra',maxTokens:6000,
    callModel:async(_messages,_tokens,options)=>{
      callIndex++;
      assert.equal(options.toolChoice,'required');
      assert.equal(options.parallelToolCalls,true);
      assert.equal(options.timeoutMs,82000);
      return new Response(JSON.stringify({
        choices:[{message:{
          role:'assistant',
          content:null,
          reasoning_content:'This reasoning must never appear in the proposal.',
          tool_calls:[{id:'call_replace',type:'function',function:{name:'replace_section',arguments:JSON.stringify({
            heading:'Examples',
            content:'## Examples\n\nA complete example with a verified translation and a short explanation.',
            reason:'Add a translation and explain how the example demonstrates the rule.'
          })}}]
        },finish_reason:'tool_calls'}]
      }),{status:200,headers:{'Content-Type':'application/json'}});
    }
  });
  assert.equal(callIndex,1);
  assert.equal(result.operations.length,1);
  assert.match(result.document.content,/verified translation/);
  assert.match(result.summary,/Выполнено 1 реальных изменений/);
  assert.equal(result.operations[0].changed,true);
  assert.equal(result.stats.modelCalls,1);
  assert.equal(result.stats.changedOperations,1);
  assert.equal(result.toolTrace[0].status,'applied');
  assert.match(result.reviewNotes.join(' '),/остаются предварительными/);
  assert.doesNotMatch(JSON.stringify(result),/This reasoning must never appear/);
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
  assert.match(result.summary,/не вызвала ни одного инструмента/i);
  assert.match(result.reviewNotes.join(' '),/Статья не изменена/);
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

test('Wiki agent records rejected no-op calls and applies only real operations', async () => {
  const document={
    title:'Cases',
    summary:'Noun cases',
    content:'# Cases\n\n## Scope\n\nThe section is already correct.\n\n## Examples\n\nAn example without a translation.'
  };
  let index=0;
  const result=await runWikiAgent({
    messages:[{role:'system',content:'Editor policy.'},{role:'user',content:'Improve the examples without changing correct sections.'}],
    document,tier:'ultra',maxTokens:6000,
    callModel:async(_messages,_tokens,options)=>{
      index++;
      assert.equal(options.parallelToolCalls,true);
      return new Response(JSON.stringify({model:'nvidia/nemotron-3-ultra-550b-a55b',choices:[{message:{role:'assistant',content:null,tool_calls:[
        {id:'noop',type:'function',function:{name:'replace_section',arguments:JSON.stringify({heading:'Scope',content:'## Scope\n\nThe section is already correct.',reason:'Try a duplicate edit'})}},
        {id:'edit',type:'function',function:{name:'replace_section',arguments:JSON.stringify({heading:'Examples',content:'## Examples\n\nA complete example with a verified translation and a concise grammatical explanation.',reason:'Supply the missing translation and grammatical explanation'})}}
      ]},finish_reason:'tool_calls'}]}),{status:200,headers:{'Content-Type':'application/json'}});
    }
  });
  assert.equal(index,1);
  assert.equal(result.operations.length,1);
  assert.equal(result.stats.toolCalls,2);
  assert.equal(result.toolTrace[0].status,'rejected');
  assert.equal(result.toolTrace[1].status,'applied');
  assert.equal(result.document.content.includes('The section is already correct.'),true);
  assert.match(result.document.content,/verified translation and a concise grammatical explanation/);
  assert.equal(result.operations[0].target,'Examples');
  assert.equal(result.operations[0].changed,true);
  assert.equal(result.stats.rejectedOperations,1);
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


test('The two supported Wiki AI tasks are basic and tool-based editing only', () => {
  const source=readFileSync(resolve('src/v47-wiki.js'),'utf8');
  const lib=readFileSync(resolve('src/lib/v47-wiki.js'),'utf8');
  assert.match(source,/<option value="agent"/);
  assert.match(source,/<option value="basic"/);
  assert.doesNotMatch(source,/<option value="(?:compose|rewrite|proofread|expand|review|outline)"/);
  assert.match(lib,/\['basic', 'outline', 'compose', 'rewrite', 'proofread', 'expand', 'review', 'agent'\]/);
});
test('V5 dictionary contains 2,500 attributed source entries and no invented examples', () => {
  const rows=JSON.parse(readFileSync(resolve('src/data/dictionary-v5.json'),'utf8'));
  assert.equal(rows.length,2500);
  assert.equal(new Set(rows.map(x=>x.sourceEntryId)).size,2500);
  for(const row of rows){
    assert.ok(row.latin&&row.russian&&row.english&&row.sourceUrl&&row.sourceAttribution);
    assert.ok(row.cyrillicNote.includes('автоматически транслитерирована'));
    assert.equal(row.example,'');
  }
});
test('Public Academy shell and self-paced learning replace personal dashboard framing', () => {
  const html=readFileSync(resolve('index.html'),'utf8');
  const app=readFileSync(resolve('src/legacy-app.js'),'utf8');
  assert.match(html,/app app-v5/);
  assert.match(html,/Открытые учебные материалы/i);
  assert.doesNotMatch(html,/streakTop|xpTop|Мой курс|Мой прогресс/);
  assert.match(app,/без календаря и обязательных дат/);
  assert.match(app,/function getDay\(\)\{const done=new Set/);
  assert.doesNotMatch(app,/Маршрут: день \+getDay\(\)/);
});
test('Wiki home exposes all 14 published reference articles as a visible library', () => {
  const source=readFileSync(resolve('src/v47-wiki.js'),'utf8');
  assert.match(source,/14 эталонных статей/);
  assert.match(source,/renderReferenceLibrary\(\)/);
  assert.match(source,/wiki-reference-card/);
  const titles=['Редакционный стандарт Slovo Wiki','Что такое межславянский язык','Алфавит и две письменности','Звуки и произношение','Существительные: род, число и падеж','Прилагательные и согласование','Местоимения и обращение','Глаголы: вид и время','Предлоги и управление падежом','Порядок слов и вопросы','Словообразование и родственные формы','Как работать со словарём и вариантами','Учебный маршрут начинающего','Лексика и выбор слова'];
  for(const title of titles)assert.ok(source.includes(title),title);
});
test('Wiki visual editor is editable and persists a Markdown representation', () => {
  const source=readFileSync(resolve('src/v47-wiki.js'),'utf8');
  assert.match(source,/contenteditable=/);
  assert.match(source,/function visualEditorToMarkdown\(\)/);
  assert.match(source,/draft\.content=draft\.editorMode==='preview'\?visualEditorToMarkdown\(\)/);
  assert.match(source,/wiki-content-preview'&&draft/);
  assert.match(source,/data-mode="preview">✎ Визуальный редактор/);
  assert.match(source,/data-mode="source">\{\} Markdown/);
});

test('The imported dictionary uses stable non-negative learner IDs and participates in SRS', () => {
  const app=readFileSync(resolve('src/legacy-app.js'),'utf8');
  const progress=readFileSync(resolve('src/lib/progress-state.js'),'utf8');
  assert.match(app,/id:BASE_WORDS\.length\+i,dbId:Number\(row\.sourceEntryId\|\|row\.id\|\|0\)/);
  assert.match(app,/wordCount:getDictionaryWords\(\)\.length/);
  assert.match(app,/function dueWords\(\)\{const now=Date\.now\(\);return getDictionaryWords\(\)\.filter/);
  assert.match(progress,/id >= 0 && id < wordCount/);
});
test('Wiki editor presents exactly two task options and selects visual editing by default', () => {
  const source=readFileSync(resolve('src/v47-wiki.js'),'utf8');
  const options=[...source.matchAll(/<option value="(agent|basic|compose|rewrite|proofread|expand|review|outline)"/g)].map(m=>m[1]);
  assert.deepEqual(options,['agent','basic']);
  assert.match(source,/task:'basic'/);
  assert.match(source,/editorMode:'preview'/);
  assert.match(source,/class="'\+\(!sourceMode\?'active':''\)\+'" data-wiki-action="editor-mode" data-mode="preview"/);
});
test('Learning themes contain no fixed week or calendar schedule', () => {
  const app=readFileSync(resolve('src/legacy-app.js'),'utf8');
  const lessons=app.slice(app.indexOf('const LESSONS='),app.indexOf('const START_DATE='));
  assert.doesNotMatch(lessons,/Неделя [0-9]|день [0-9]+ из 30|расписание/);
  assert.match(lessons,/Числа и время/);
  assert.match(app,/Итоговая цель курса/);
});
