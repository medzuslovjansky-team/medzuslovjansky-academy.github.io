import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProgressState } from '../src/lib/progress-state.js';

const options = { wordCount: 334, startDate: '2026-12-05' };

test('progress normalizer discards injected markup and clamps untrusted numeric fields', () => {
  const normalized = normalizeProgressState({
    xp: '<img src=x onerror=alert(1)>',
    completed: [1, 2, 2, 31, '3', -1],
    settings: { script: '<svg onload=alert(1)>', pace: 'balanced', voice: 'javascript:alert(1)' },
    wordStats: { '0': { level: 99, seen: -1, correct: 80, due: 9999999999999999 }, '999': { level: 6 } },
    chat: [{ role: 'user', text: '<img src=x onerror=alert(1)>' }, { role: '<svg>', text: 'bad' }],
    tutorMode: '<script>',
  }, options);
  assert.equal(normalized.xp, 0);
  assert.deepEqual(normalized.completed, [1, 2]);
  assert.equal(normalized.settings.script, 'both');
  assert.equal(normalized.settings.voice, 'ru-RU');
  assert.deepEqual(normalized.wordStats['0'], { level: 6, seen: 0, correct: 0, due: 0 });
  assert.equal(normalized.wordStats['999'], undefined);
  assert.deepEqual(normalized.chat, [{ role: 'user', provider: 'local', text: '<img src=x onerror=alert(1)>' }]);
  assert.equal(normalized.tutorMode, 'all');
});

test('progress normalizer keeps valid learner progress and drops unknown properties', () => {
  const normalized = normalizeProgressState({
    startDate: '2026-12-01', xp: 125, completed: [1, 3], activeDay: 4,
    wordStats: { '2': { level: 3, seen: 5, correct: 4, due: 1800000000000, arbitrary: '<script>' } },
    studyDays: ['2026-12-01', '2026-02-31', '../bad'],
    settings: { script: 'both', pace: 'balanced', goal: 'all', voice: 'ru-RU', admin: true },
    ignored: '<script>',
  }, options);
  assert.equal(normalized.xp, 125);
  assert.deepEqual(normalized.completed, [1, 3]);
  assert.equal(normalized.activeDay, 4);
  assert.deepEqual(normalized.wordStats['2'], { level: 3, seen: 5, correct: 4, due: 1800000000000 });
  assert.deepEqual(normalized.studyDays, ['2026-12-01']);
  assert.equal('ignored' in normalized, false);
});

test('progress normalizer rejects a non-object backup', () => {
  assert.throws(() => normalizeProgressState('<script>', options), /Некорректная структура/);
});


test('V4.5 completion and scores survive validation with strict bounds', () => {
  const normalized = normalizeProgressState({
    v45: {
      completed: ['v45-writing-1', 'v45-writing-1', 'not-an-id', 42],
      scores: { 'v45-writing-1': 125, 'v45-bad': -10, 'v45-dialogue-2': 78.5 }
    }
  }, { wordCount: 334 });
  assert.deepEqual(normalized.v45.completed, ['v45-writing-1']);
  assert.deepEqual({ ...normalized.v45.scores }, { 'v45-writing-1': 100 });
});


test('V4.5 maps legacy NVIDIA chat history to Slovo Pro and allowlists provider labels', () => {
  const normalized = normalizeProgressState({ chat: [
    { role: 'bot', provider: 'nvidia', text: 'Tutor reply' },
    { role: 'bot', provider: 'remote-secret', text: 'Imported text' }
  ] }, options);
  assert.deepEqual(normalized.chat, [
    { role: 'bot', provider: 'pro', text: 'Tutor reply' },
    { role: 'bot', provider: 'local', text: 'Imported text' }
  ]);
});
