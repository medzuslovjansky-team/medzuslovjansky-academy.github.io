export const WIKI_AI_MODES = Object.freeze({
  flash: { label: 'Стандартный', model: 'Slovo AI V1 Flash', description: 'Быстрые правки, структура и небольшие фрагменты' },
  pro: { label: 'Продвинутый', model: 'Slovo AI V1 Pro', description: 'Полные статьи, сложная редактура и проверка' },
  ultra: { label: 'Глубокое Мышление', model: 'Slovo AI V1 Ultra', description: 'Исследовательская проверка сложных материалов' },
});

export function sanitizeWikiText(value, maxLength = 100000) {
  return String(value ?? '').replace(/\u0000/g, '').trim().slice(0, maxLength);
}

export function slugifyWikiTitle(value) {
  const map = { а:'a', б:'b', в:'v', г:'g', д:'d', е:'e', ё:'yo', ж:'zh', з:'z', и:'i', й:'j', к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r', с:'s', т:'t', у:'u', ф:'f', х:'h', ц:'c', ч:'ch', ш:'sh', щ:'shch', ъ:'', ы:'y', ь:'', э:'e', ю:'yu', я:'ya' };
  const slug = sanitizeWikiText(value, 180).toLocaleLowerCase()
    .replace(/[а-яё]/g, (char) => map[char] ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);
  return slug || 'article';
}

export function parseWikiSourceLines(value) {
  const seen = new Set();
  return String(value ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    .map((url) => {
      try {
        const parsed = new URL(url);
        if (!['http:', 'https:'].includes(parsed.protocol)) return null;
        const normalized = parsed.href;
        if (seen.has(normalized)) return null;
        seen.add(normalized);
        return { title: normalized, url: normalized };
      } catch {
        return null;
      }
    }).filter(Boolean).slice(0, 15);
}

export function buildWikiAiPayload({ tier = 'flash', task = 'compose', title = '', summary = '', content = '', sources = '', selection = '', instruction = '', category = '', image = '', requestId, idempotencyKey, turnstileToken = '' } = {}) {
  if (!['flash', 'pro', 'ultra'].includes(tier)) throw new TypeError('Неизвестный режим Slovo Wiki AI.');
  if (!['outline', 'compose', 'rewrite', 'proofread', 'expand', 'review', 'agent'].includes(task)) throw new TypeError('Неизвестная задача редактора.');
  if (!requestId || !idempotencyKey) throw new TypeError('Для AI-операции необходим idempotency key.');
  const safeImage = String(image ?? '').trim();
  if (safeImage && (tier === 'flash' || safeImage.length > 5200000 || !/^data:image\\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(safeImage))) {
    throw new TypeError('Для изображения выбери Pro/Ultra и приложи JPEG, PNG или WebP до 1024 px.');
  }
  const payload = {
    tier, task, title: sanitizeWikiText(title, 180), summary: sanitizeWikiText(summary, 600),
    content: sanitizeWikiText(content, 30000), sources: sanitizeWikiText(sources, 4000), selection: sanitizeWikiText(selection, 12000),
    instruction: sanitizeWikiText(instruction, 3000), category: sanitizeWikiText(category, 120),
    requestId, idempotencyKey,
  };
  if (safeImage) payload.image = safeImage;
  if (turnstileToken) payload.turnstileToken = sanitizeWikiText(turnstileToken, 4096);
  return payload;
}

export function formatWikiQuota(used, limit) {
  const safeUsed = Math.max(0, Number(used) || 0);
  const safeLimit = Math.max(0, Number(limit) || 0);
  if (!safeLimit) return 'Недоступно';
  return String(Math.min(safeUsed, safeLimit)) + ' / ' + String(safeLimit);
}
