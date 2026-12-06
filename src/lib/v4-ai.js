export const SLOVO_AI_MODELS = Object.freeze({
  flash: 'nvidia/nemotron-3.5-lightning-30b-a3b',
  pro: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
  ultra: 'nvidia/nemotron-3-ultra-550b-a55b',
});
export const SLOVO_AI_DAILY_LIMIT = 10;
export const SLOVO_AI_MAX_MESSAGE_CHARS = 2000;
export const SLOVO_AI_MAX_HISTORY = 10;
export const SLOVO_AI_MAX_HISTORY_CHARS = 900;
export const SLOVO_AI_MAX_LESSON_CONTEXT_CHARS = 1800;
export const SLOVO_AI_MAX_STUDENT_CONTEXT_CHARS = 2200;

const allowedModes = new Set(['all', 'language', 'daily']);
const allowedTiers = new Set(['flash', 'pro', 'ultra']);

export function sanitizeSlovoText(value, maxLength) {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLength);
}

export function buildSlovoAiPayload({
  tier = 'flash',
  message,
  history = [],
  mode = 'all',
  lessonContext = '',
  studentContext = '',
} = {}) {
  const cleanMessage = sanitizeSlovoText(message, SLOVO_AI_MAX_MESSAGE_CHARS);
  if (!cleanMessage) throw new TypeError('Сообщение для Slovo не должно быть пустым.');

  const cleanHistory = Array.isArray(history)
    ? history.filter((item) =>
      item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string'
    )
      .slice(-SLOVO_AI_MAX_HISTORY)
      .map((item) => ({
        role: item.role,
        content: sanitizeSlovoText(item.content, SLOVO_AI_MAX_HISTORY_CHARS),
      }))
      .filter((item) => item.content.length > 0)
    : [];

  return {
    tier: allowedTiers.has(tier) ? tier : 'flash',
    message: cleanMessage,
    history: cleanHistory,
    mode: allowedModes.has(mode) ? mode : 'all',
    lessonContext: sanitizeSlovoText(lessonContext, SLOVO_AI_MAX_LESSON_CONTEXT_CHARS),
    studentContext: sanitizeSlovoText(studentContext, SLOVO_AI_MAX_STUDENT_CONTEXT_CHARS),
  };
}

export function getSlovoAiStatus({ enabled, signedIn, tier = 'flash', flashConfigured, proConfigured, ultraConfigured } = {}) {
  if (!signedIn) return { state: 'sign-in-required', label: 'Войди в аккаунт, чтобы подключить Slovo AI.' };
  const configured = tier === 'ultra' ? ultraConfigured === true : tier === 'pro' ? proConfigured === true : flashConfigured === true;
  const modelName = tier === 'ultra' ? 'V1 Ultra' : 'V1.5 ' + (tier === 'pro' ? 'Pro' : 'Flash');
  if (!configured) return { state: 'waiting-for-key', label: tier === 'ultra' ? 'Slovo V1 Ultra доступна только доверенным аккаунтам.' : tier === 'pro' ? 'Slovo V1 Pro ещё не настроен.' : 'Slovo V1 Flash ждёт серверный API-ключ.' };
  return enabled ? { state: 'enabled', label: 'Slovo AI ' + (tier === 'ultra' ? 'V1 Ultra' : 'V1.5 ' + modelName) + ' включён.' } : { state: 'offline', label: 'Slovo Offline · внешняя модель выключена.' };
}
