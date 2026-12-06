import { V45_UNITS } from './v45-learning.js';

const ALLOWED_VOICES = ['ru-RU', 'pl-PL', 'cs-CZ', 'sr-RS', 'hr-HR', 'sk-SK'];
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isDateKey = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T12:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
};

/** Validate progress loaded from localStorage, imported backups and Supabase. */
export function normalizeProgressState(input, { wordCount, startDate = '2026-12-05' } = {}) {
  if (!isRecord(input)) throw new Error('Некорректная структура резервной копии.');
  if (!Number.isInteger(wordCount) || wordCount < 1) throw new TypeError('wordCount must be a positive integer.');
  const settings = isRecord(input.settings) ? input.settings : {};
  const wordStats = Object.create(null);
  if (isRecord(input.wordStats)) {
    for (const [key, value] of Object.entries(input.wordStats).slice(0, wordCount)) {
      const id = Number(key);
      if (!Number.isInteger(id) || id < 0 || id >= wordCount || !isRecord(value)) continue;
      const seen = Number.isSafeInteger(value.seen) ? Math.min(100000, Math.max(0, value.seen)) : 0;
      const correct = Number.isSafeInteger(value.correct) ? Math.min(seen, Math.max(0, value.correct)) : 0;
      const level = Number.isSafeInteger(value.level) ? Math.min(6, Math.max(0, value.level)) : 0;
      const due = Number.isSafeInteger(value.due) ? Math.min(Date.now() + 365 * 86400000, Math.max(0, value.due)) : 0;
      wordStats[id] = { level, seen, correct, due };
    }
  }
  const completed = [...new Set((Array.isArray(input.completed) ? input.completed : [])
    .filter((day) => Number.isSafeInteger(day) && day >= 1 && day <= 30))].sort((a, b) => a - b);
  const mistakes = (Array.isArray(input.mistakes) ? input.mistakes : []).slice(-100)
    .filter((item) => isRecord(item) && Number.isInteger(item.id) && item.id >= 0 && item.id < wordCount)
    .map((item) => ({ id: item.id, at: Number.isSafeInteger(item.at) ? Math.min(Date.now() + 86400000, Math.max(0, item.at)) : Date.now() }));
  const studyDays = [...new Set((Array.isArray(input.studyDays) ? input.studyDays : []).filter(isDateKey))].slice(-3650);
  const chat = (Array.isArray(input.chat) ? input.chat : []).slice(-40)
    .filter((message) => isRecord(message) && ['user', 'bot'].includes(message.role) && typeof message.text === 'string')
    .map((message) => ({ role: message.role, provider: ['nvidia','pro'].includes(message.provider) ? 'pro' : ['flash','local'].includes(message.provider) ? message.provider : 'local', text: message.text.slice(0, 4000) }));
  const v45Input = isRecord(input.v45) ? input.v45 : {};
  const validV45Ids = new Set(V45_UNITS.map((unit) => unit.id));
  const validV45Id = (id) => typeof id === 'string' && validV45Ids.has(id);
  const v45Completed = [...new Set((Array.isArray(v45Input.completed) ? v45Input.completed : [])
    .filter(validV45Id))].slice(-54);
  const v45Scores = Object.create(null);
  if (isRecord(v45Input.scores)) {
    for (const [id, score] of Object.entries(v45Input.scores).slice(0, 54)) {
      if (validV45Id(id) && Number.isSafeInteger(score)) v45Scores[id] = Math.min(100, Math.max(0, score));
    }
  }
  return {
    startDate: isDateKey(input.startDate) ? input.startDate : startDate,
    xp: Number.isSafeInteger(input.xp) ? Math.min(10000000, Math.max(0, input.xp)) : 0,
    completed, wordStats, mistakes,
    activeDay: Number.isSafeInteger(input.activeDay) ? Math.min(30, Math.max(1, input.activeDay)) : 1,
    studyDays, lastStudy: isDateKey(input.lastStudy) ? input.lastStudy : null,
    settings: {
      script: ['both', 'lat', 'cyr'].includes(settings.script) ? settings.script : 'both',
      pace: ['light', 'balanced', 'intense'].includes(settings.pace) ? settings.pace : 'balanced',
      goal: ['all', 'speak', 'read'].includes(settings.goal) ? settings.goal : 'all',
      voice: ALLOWED_VOICES.includes(settings.voice) ? settings.voice : 'ru-RU',
    },
    chat,
    chatOwnerId: typeof input.chatOwnerId === 'string' && (input.chatOwnerId === 'local' || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.chatOwnerId)) ? input.chatOwnerId : (chat.length ? 'local' : null),
    translatorMode: ['ru-isv', 'isv-ru'].includes(input.translatorMode) ? input.translatorMode : 'ru-isv',
    tutorMode: ['all', 'language', 'daily'].includes(input.tutorMode) ? input.tutorMode : 'all',
    v45: { completed: v45Completed, scores: v45Scores },
    aiEnabled: false,
  };
}
