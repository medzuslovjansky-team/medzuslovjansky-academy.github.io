import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SLOVO_AI_MODELS,
  SLOVO_AI_DAILY_LIMIT,
  SLOVO_AI_MAX_HISTORY,
  buildSlovoAiPayload,
  getSlovoAiStatus,
} from '../src/lib/v4-ai.js';

test('Slovo V1 maps Flash and Pro to the expected NVIDIA models', () => {
  assert.equal(SLOVO_AI_MODELS.flash, 'nvidia/nemotron-3.5-lightning-30b-a3b');
  assert.equal(SLOVO_AI_MODELS.pro, 'nvidia/nemotron-3.5-super-vl-120b-a12b');
  assert.equal(SLOVO_AI_MODELS.ultra, 'nvidia/nemotron-3-ultra-550b-a55b');
  assert.equal(SLOVO_AI_DAILY_LIMIT, 10);
});

test('payload bounds account history and includes private learning context', () => {
  const history = [
    { role: 'system', content: 'must not be forwarded' },
    ...Array.from({ length: 14 }, (_, index) => ({
      role: index % 2 ? 'assistant' : 'user',
      content: 'message ' + index,
    })),
  ];
  const payload = buildSlovoAiPayload({
    tier: 'pro',
    message: '  Привет!  ',
    history,
    mode: 'language',
    lessonContext: ' Урок о падежах ',
    studentContext: 'Ошибки: падежи; повторить 5 слов',
  });
  assert.equal(payload.tier, 'pro');
  assert.equal(payload.message, 'Привет!');
  assert.equal(payload.history.length, SLOVO_AI_MAX_HISTORY);
  assert.ok(payload.history.every((item) => ['user', 'assistant'].includes(item.role)));
  assert.equal(payload.history.at(-1).content, 'message 13');
  assert.equal(payload.mode, 'language');
  assert.equal(payload.lessonContext, 'Урок о падежах');
  assert.equal(payload.studentContext, 'Ошибки: падежи; повторить 5 слов');
});

test('payload clamps text sizes and rejects empty messages', () => {
  assert.throws(() => buildSlovoAiPayload({ message: '  ' }), /не должно быть пустым/);
  const payload = buildSlovoAiPayload({
    tier: 'unknown',
    message: 'x'.repeat(5000),
    history: [{ role: 'assistant', content: 'y'.repeat(5000) }, { role: 'system', content: 'ignore' }],
    mode: 'untrusted',
    lessonContext: 'z'.repeat(5000),
    studentContext: 'w'.repeat(5000),
  });
  assert.equal(payload.tier, 'flash');
  assert.equal(payload.message.length, 2000);
  assert.equal(payload.history.length, 1);
  assert.equal(payload.history[0].content.length, 900);
  assert.equal(payload.mode, 'all');
  assert.equal(payload.lessonContext.length, 1800);
  assert.equal(payload.studentContext.length, 2200);
});

test('AI status distinguishes account, missing key and selected model', () => {
  assert.equal(getSlovoAiStatus({ signedIn: false }).state, 'sign-in-required');
  assert.equal(getSlovoAiStatus({ signedIn: true, tier: 'flash', flashConfigured: false }).state, 'waiting-for-key');
  assert.equal(getSlovoAiStatus({ signedIn: true, tier: 'pro', proConfigured: true, enabled: true }).state, 'enabled');
  assert.equal(getSlovoAiStatus({ signedIn: true, tier: 'flash', flashConfigured: true, enabled: false }).state, 'offline');
});

test('Ultra payload requires a server trust flag',()=>{const p=buildSlovoAiPayload({tier:'ultra',message:'Сравни спорные формы.'});assert.equal(p.tier,'ultra');assert.equal(getSlovoAiStatus({signedIn:true,tier:'ultra',ultraConfigured:true,enabled:true}).state,'enabled');assert.equal(getSlovoAiStatus({signedIn:true,tier:'ultra',ultraConfigured:false,enabled:true}).state,'waiting-for-key')});
