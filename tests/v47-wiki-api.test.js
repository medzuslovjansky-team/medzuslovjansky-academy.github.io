import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const api = fs.readFileSync('supabase/functions/medzu-wiki-api/index.ts', 'utf8');

test('Wiki API preserves table-returning RPC results as arrays', () => {
  const rpcStart = api.indexOf('async function rpc(');
  const rpcEnd = api.indexOf('\nasync function isAdmin', rpcStart);
  assert.ok(rpcStart >= 0 && rpcEnd > rpcStart, 'RPC helper exists');
  const rpc = api.slice(rpcStart, rpcEnd);
  assert.match(rpc, /return data;/);
  assert.doesNotMatch(rpc, /Array\.isArray\(data\)\s*\?\s*data\[0\]/);
});

test('Published Wiki listing feeds the complete RPC result into page filtering', () => {
  assert.match(api, /rpc\(url,secret,'wiki_search_published'/);
  assert.match(api, /Array\.isArray\(result\)\?result:\[\]/);
  assert.match(api, /return json\(200,\{pages\},cors\)/);
});

test('AI limits accept the output ceilings supported by selected models', () => {
  assert.ok(api.includes("maxOutput>(tier==='pro'?131072:32768)"));
  assert.ok(api.includes("const daily=Number(body?.dailyLimit),monthly=Number(body?.monthlyLimit),maxInput=Number(body?.maxInputChars),maxOutput=Number(body?.maxOutputTokens)"));
});
