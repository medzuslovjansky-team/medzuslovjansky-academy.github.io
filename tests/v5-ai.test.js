import test from 'node:test';
import assert from 'node:assert/strict';
import {
  V5_AI_MODEL, V5_AI_DAILY_LIMIT, V5_AI_MAX_HISTORY,
  buildNvidiaTutorPayload, getNvidiaTutorStatus
} from '../src/lib/v5-ai.js';

test('V5 request builder accepts bounded user and assistant history only', () => {
  const history = [
    { role: 'system', content: 'do not pass system messages' },
    ...Array.from({ length: 10 }, (_, index) => ({ role: index % 2 ? 'assistant' : 'user', content: 'message ' + index }))
  ];
  const payload = buildNvidiaTutorPayload({
    message: '  Привет!  ',
    history,
    mode: 'language',
    lessonContext: ' Урок о падежах '
  });
  assert.equal(payload.message, 'Привет!');
  assert.equal(payload.history.length, V5_AI_MAX_HISTORY);
  assert.ok(payload.history.every((item) => item.role === 'user' || item.role === 'assistant'));
  assert.equal(payload.history.at(-1).content, 'message 9');
  assert.equal(payload.mode, 'language');
  assert.equal(payload.lessonContext, 'Урок о падежах');
});

test('V5 request builder rejects empty messages and clamps every user-controlled field', () => {
  assert.throws(() => buildNvidiaTutorPayload({ message: '   ' }), /не должно быть пустым/);
  const payload = buildNvidiaTutorPayload({
    message: 'x'.repeat(5000),
    history: [{ role: 'assistant', content: 'y'.repeat(5000) }, { role: 'system', content: 'ignore' }],
    mode: 'untrusted-mode',
    lessonContext: 'z'.repeat(5000)
  });
  assert.equal(payload.message.length, 2000);
  assert.equal(payload.history.length, 1);
  assert.equal(payload.history[0].content.length, 1200);
  assert.equal(payload.mode, 'all');
  assert.equal(payload.lessonContext.length, 1000);
});

test('V5 selects the 120B Nemotron endpoint and conservative daily quota', () => {
  assert.equal(V5_AI_MODEL, 'nvidia/nemotron-3.5-super-vl-120b-a12b');
  assert.equal(V5_AI_DAILY_LIMIT, 10);
});

test('NVIDIA tutor status reflects authentication, configuration and local default', () => {
  assert.equal(getNvidiaTutorStatus({ enabled: false, signedIn: false, configured: false }).state, 'sign-in-required');
  assert.equal(getNvidiaTutorStatus({ enabled: false, signedIn: true, configured: false }).state, 'not-configured');
  assert.equal(getNvidiaTutorStatus({ enabled: false, signedIn: true, configured: true }).state, 'local');
  assert.equal(getNvidiaTutorStatus({ enabled: true, signedIn: true, configured: true }).state, 'enabled');
});
