import test from 'node:test';
import assert from 'node:assert/strict';
import {
  V45_PATHS, V45_UNITS, V45_UNIT_INDEX,
  searchAcademyWords, buildReviewQueue, summarizeV45Progress
} from '../src/lib/v45-learning.js';

test('V4.5 curriculum is complete, unique and internally linked', () => {
  const ids = V45_UNITS.map((unit) => unit.id);
  assert.equal(V45_UNITS.length, 18);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => /^v45-[a-z0-9-]+$/.test(id)));
  for (const path of V45_PATHS) {
    assert.equal(path.units.length, 3);
    for (const id of path.units) assert.equal(V45_UNIT_INDEX[id].path, path.id);
  }
  for (const unit of V45_UNITS) {
    assert.ok(unit.exercises.length >= 2);
    for (const exercise of unit.exercises) {
      assert.ok(exercise.options.includes(exercise.answer));
      assert.ok(exercise.explain.length > 10);
    }
  }
});

test('dictionary search matches both scripts, Russian meaning and part of speech', () => {
  const words = [
    { id: 1, lat: 'člověk', cy: 'чловек', ru: 'человек', pos: 'существительное' },
    { id: 2, lat: 'govoriti', cy: 'говорити', ru: 'говорить', pos: 'глагол' }
  ];
  assert.equal(searchAcademyWords(words, 'clovek')[0].id, 1);
  assert.equal(searchAcademyWords(words, 'говорить')[0].id, 2);
  assert.equal(searchAcademyWords(words, 'говор', 'глагол').length, 1);
  assert.equal(searchAcademyWords(words, 'говор', 'существительное').length, 0);
});

test('review queue prioritizes due words and then weakest learned words', () => {
  const words = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
  const stats = {
    0: { seen: 3, due: 50, level: 2 },
    1: { seen: 3, due: 500, level: 5 },
    2: { seen: 1, due: 900, level: 1 },
    3: { seen: 0, due: 0, level: 0 }
  };
  const queue = buildReviewQueue(words, stats, 100, 3);
  assert.deepEqual(queue.map((word) => word.id), [0, 2, 1]);
  assert.deepEqual(buildReviewQueue(words, {}, 100, 2).map((word) => word.id), [0, 1]);
});

test('progress summary ignores unknown and malformed saved lesson ids', () => {
  assert.deepEqual(summarizeV45Progress({ v45: { completed: ['v45-writing-1', 'unknown'], scores: { a: 90, b: 80, c: 'x' } } }), {
    completed: 1, total: 18, averageScore: 85
  });
});
