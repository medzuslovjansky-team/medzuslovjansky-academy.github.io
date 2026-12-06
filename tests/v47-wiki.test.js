import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WIKI_AI_MODES, buildWikiAiPayload, formatWikiQuota, parseWikiSourceLines, sanitizeWikiText, slugifyWikiTitle
} from '../src/lib/v47-wiki.js';

test('Wiki AI has three distinct tiers and human labels', () => {
  assert.equal(WIKI_AI_MODES.flash.label, 'V1.5 Flash');
  assert.equal(WIKI_AI_MODES.pro.label, 'V1.5 Pro');
  assert.equal(WIKI_AI_MODES.ultra.label, 'V1 Ultra');
});

test('article title slug is normalized and safe', () => {
  assert.equal(slugifyWikiTitle('Межславянский язык!'), 'mezhslavyanskij-yazyk');
  assert.match(slugifyWikiTitle('Život i jezyk'), /^[a-z0-9-]+$/);
});

test('text sanitization removes NULs and respects limits', () => {
  assert.equal(sanitizeWikiText('  a\u0000b  ', 8), 'ab');
  assert.equal(sanitizeWikiText('abcdefgh', 4), 'abcd');
});

test('source parsing keeps unique HTTP(S) URLs only', () => {
  const sources = parseWikiSourceLines('https://example.org/a\nftp://bad.example\nhttps://example.org/a\nhttps://example.net');
  assert.equal(sources.length, 2);
  assert.equal(sources[0].url, 'https://example.org/a');
});

test('AI payload rejects invalid tiers and requires idempotency identifiers', () => {
  assert.throws(() => buildWikiAiPayload({ tier:'unknown', requestId:'1', idempotencyKey:'2' }));
  assert.throws(() => buildWikiAiPayload({ tier:'flash' }));
  const basic = buildWikiAiPayload({ tier:'flash', task:'basic', requestId:'basic-id', idempotencyKey:'basic-key', content:'# Article', instruction:'Explain this section' });
  assert.equal(basic.task, 'basic');
  const payload = buildWikiAiPayload({ tier:'ultra', task:'review', requestId:'id', idempotencyKey:'key', content:'abc' });
  assert.equal(payload.tier, 'ultra');
  assert.equal(payload.task, 'review');
  assert.equal(payload.content, 'abc');
});


test('tool-agent payload carries full article and source context', () => {
  const payload = buildWikiAiPayload({
    tier:'flash', task:'agent', requestId:'id', idempotencyKey:'key',
    title:'Pronunciation', content:'# Vowels\\nText', sources:'https://example.org/source',
    instruction:'Fix duplicate examples'
  });
  assert.equal(payload.task, 'agent');
  assert.equal(payload.sources, 'https://example.org/source');
  assert.equal(payload.content, '# Vowels\\nText');
});


test('Wiki AI accepts a compressed image data URL only for Pro and Ultra', () => {
  const image = 'data:image/jpeg;base64,' + 'A'.repeat(64);
  const payload = buildWikiAiPayload({
    tier:'pro', task:'agent', requestId:'image-id', idempotencyKey:'image-key',
    content:'# Pronunciation', image
  });
  assert.equal(payload.image, image);
  assert.throws(() => buildWikiAiPayload({
    tier:'flash', task:'proofread', requestId:'x', idempotencyKey:'y', image
  }), /изображения/i);
  assert.throws(() => buildWikiAiPayload({
    tier:'pro', task:'proofread', requestId:'x', idempotencyKey:'y', image:'https://example.org/picture.jpg'
  }), /изображения/i);
});

test('quota labels are robust against invalid values', () => {
  assert.equal(formatWikiQuota(3, 10), '3 / 10');
  assert.equal(formatWikiQuota(3, 0), 'Недоступно');
  assert.equal(formatWikiQuota(123, -1), '123 / ∞');
  assert.equal(WIKI_AI_MODES.flash.id, 'nvidia/nemotron-3.5-lightning-30b-a3b');
  assert.equal(WIKI_AI_MODES.pro.id, 'nvidia/nemotron-3.5-super-vl-120b-a12b');
  assert.equal(WIKI_AI_MODES.ultra.id, 'nvidia/nemotron-3-ultra-550b-a55b');
});
