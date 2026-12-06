import test from 'node:test';
import assert from 'node:assert/strict';
import { runWikiAgent } from '../supabase/functions/medzu-wiki-ai/agent-tools.ts';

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
  assert.match(result.summary,/Инструменты внесли изменения/);
  assert.match(result.reviewNotes.join(' '),/итогового комментария/);
});

test('Wiki agent does not mistake reasoning_content for a final answer', async () => {
  await assert.rejects(
    runWikiAgent({
      messages:[{role:'system',content:'Editor policy.'},{role:'user',content:'Inspect.'}],
      document:{title:'Test',summary:'',content:'# Test',sources:[]},
      tier:'pro',maxTokens:500,
      callModel:async()=>new Response(JSON.stringify({
        choices:[{message:{role:'assistant',content:'',reasoning_content:'Private reasoning is not the final answer.'},finish_reason:'stop'}]
      }),{status:200,headers:{'Content-Type':'application/json'}})
    }),
    /пустой финальный текст/
  );
});
