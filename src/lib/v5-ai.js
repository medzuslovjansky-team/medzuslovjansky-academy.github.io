export const V5_AI_PROVIDER = 'nvidia-nemotron';
export const V5_AI_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
export const V5_AI_DAILY_LIMIT = 10;
export const V5_AI_MAX_MESSAGE_CHARS = 2000;
export const V5_AI_MAX_HISTORY = 6;
export const V5_AI_MAX_HISTORY_CHARS = 1200;

const allowedModes = new Set(['all', 'language', 'daily']);

export function sanitizeTutorText(value, maxLength) {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLength);
}

export function buildNvidiaTutorPayload({ message, history = [], mode = 'all', lessonContext = '' } = {}) {
  const cleanMessage = sanitizeTutorText(message, V5_AI_MAX_MESSAGE_CHARS);
  if (!cleanMessage) throw new TypeError('Сообщение для наставника не должно быть пустым.');
  const cleanHistory = Array.isArray(history)
    ? history.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string')
      .slice(-V5_AI_MAX_HISTORY)
      .map((item) => ({
        role: item.role,
        content: sanitizeTutorText(item.content, V5_AI_MAX_HISTORY_CHARS)
      }))
      .filter((item) => item.content.length > 0)
    : [];
  return {
    message: cleanMessage,
    history: cleanHistory,
    mode: allowedModes.has(mode) ? mode : 'all',
    lessonContext: sanitizeTutorText(lessonContext, 1000)
  };
}

export function getNvidiaTutorStatus({ enabled, signedIn, configured }) {
  if (!signedIn) return { state: 'sign-in-required', label: 'Нужен вход в аккаунт' };
  if (!configured) return { state: 'not-configured', label: 'Beta ещё не настроена' };
  return enabled
    ? { state: 'enabled', label: 'NVIDIA Beta включена' }
    : { state: 'local', label: 'Локальный Slovo' };
}
