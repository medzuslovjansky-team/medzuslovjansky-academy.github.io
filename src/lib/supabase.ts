import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config';
import { readAuthSession, writeAuthSession } from './auth-session.js';

type SupabaseUser = { id: string; email?: string; [key: string]: unknown };
type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  expires_in?: number;
  token_type?: string;
  user: SupabaseUser;
};
type ProgressRow = { state: Record<string, unknown>; updated_at: string };

const SESSION_KEY = 'medzu_supabase_session_v1';
const configured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

function readSession(): SupabaseSession | null {
  return readAuthSession<SupabaseSession>({persistentStorage:localStorage,tabStorage:sessionStorage,storageKey:SESSION_KEY});
}
function writeSession(session: SupabaseSession | null): void {
  writeAuthSession(session,{persistentStorage:localStorage,tabStorage:sessionStorage,storageKey:SESSION_KEY});
}
async function parseResponse<T>(response: Response): Promise<T> {
  const body = await response.text();
  let data: any = {};
  try { data = body ? JSON.parse(body) : {}; } catch { data = { message: body }; }
  if (!response.ok) {
    const message = data.msg || data.message || data.error_description || data.error || `HTTP ${response.status}`;
    throw new Error(String(message));
  }
  return data as T;
}
function ensureConfigured(): void {
  if (!configured) throw new Error('Supabase ещё не настроен.');
}
async function authRequest<T>(path: string, body?: unknown, token?: string): Promise<T> {
  ensureConfigured();
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return parseResponse<T>(response);
}
async function validSession(): Promise<SupabaseSession> {
  ensureConfigured();
  let session = readSession();
  if (!session) throw new Error('Сначала войди в аккаунт.');
  if ((session.expires_at ?? 0) > Date.now() / 1000 + 60) return session;
  const refreshed = await authRequest<SupabaseSession>('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
  session = refreshed;
  writeSession(session);
  return session;
}
async function dataRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = await validSession();
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  return parseResponse<T>(response);
}



async function slovoAiRequest<T>(payload: Record<string, unknown>): Promise<T> {
  const session = await validSession();
  const response = await fetch(`${SUPABASE_URL}/functions/v1/medzu-nvidia-tutor`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45000),
  });
  return parseResponse<T>(response);
}

async function dictionaryAdminRequest<T>(payload: Record<string, unknown>): Promise<T> {
  const session = await validSession();
  const response = await fetch(`${SUPABASE_URL}/functions/v1/medzu-dictionary-admin`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45000),
  });
  return parseResponse<T>(response);
}


async function wikiRequest<T>(payload: Record<string, unknown>, endpoint: 'medzu-wiki-api' | 'medzu-wiki-ai' | 'medzu-wiki-research' = 'medzu-wiki-api'): Promise<T> {
  const session = readSession();
  let token = '';
  if (session) {
    try { token = (await validSession()).access_token; }
    catch { token = ''; writeSession(null); }
  }
  const response = await fetch(SUPABASE_URL + '/functions/v1/' + endpoint, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(endpoint === 'medzu-wiki-ai' ? 110000 : endpoint === 'medzu-wiki-research' ? 145000 : 45000),
  });
  return parseResponse<T>(response);
}

async function loadApprovedDictionary(): Promise<{ entries: any[]; overrides: any[] }> {
  if (!configured) return { entries: [], overrides: [] };
  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY };
  const [entriesResponse, overridesResponse] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/dictionary_entries?select=id,latin,cyrillic,russian,part_of_speech,example_isv,example_ru,source_status,illustration_url,illustration_prompt&source_status=in.(reviewed,verified)&order=latin.asc`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/v5_dictionary_overrides?select=target_latin,latin,cyrillic,russian,part_of_speech,example_isv,example_ru&order=target_latin.asc`, { headers }),
  ]);
  const [entries, overrides] = await Promise.all([
    parseResponse<any[]>(entriesResponse),
    parseResponse<any[]>(overridesResponse),
  ]);
  return { entries, overrides };
}

export const cloudSync = {
  isConfigured: () => configured,
  getSession: () => readSession(),
  async signUp(email: string, password: string): Promise<SupabaseSession> {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Введи корректный email.');
    if (password.length < 8) throw new Error('Пароль должен содержать минимум 8 символов.');
    const redirectTo = window.location.origin + window.location.pathname;
    const result = await authRequest<SupabaseSession>(`signup?redirect_to=${encodeURIComponent(redirectTo)}`, { email, password });
    if (result.access_token) writeSession(result);
    return result;
  },
  async signIn(email: string, password: string): Promise<SupabaseSession> {
    if (!email || !password) throw new Error('Заполни email и пароль.');
    const result = await authRequest<SupabaseSession>('token?grant_type=password', { email, password });
    writeSession(result);
    return result;
  },
  async signOut(): Promise<void> {
    const session = readSession();
    if (session) {
      try { await authRequest('logout', {}, session.access_token); }
      finally { writeSession(null); }
    }
  },
  async saveProgress(state: Record<string, unknown>): Promise<void> {
    const session = await validSession();
    await dataRequest<ProgressRow[]>('user_progress?on_conflict=user_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({ user_id: session.user.id, state, updated_at: new Date().toISOString() }),
    });
  },
  async getSlovoAiStatus(): Promise<{ accessAllowed: boolean; adminUnlimited: boolean; flashConfigured: boolean; proConfigured: boolean; ultraConfigured: boolean; dailyLimit: number; knowledgeConfigured?: boolean; knowledgeSyncAllowed?: boolean }> {
    return slovoAiRequest<{ accessAllowed: boolean; adminUnlimited: boolean; flashConfigured: boolean; proConfigured: boolean; ultraConfigured: boolean; dailyLimit: number; knowledgeConfigured?: boolean; knowledgeSyncAllowed?: boolean }>({ action: 'status' });
  },
  async syncSlovoKnowledge(onProgress?: (progress: {
    indexed: number; synced: number; provider: string;
    dictionaryTotal: number; dictionaryProcessed: number; dictionaryRemaining: number;
    dictionarySynced: number; wikiSynced: number; trainingSynced: number;
    wikiIndexed: number; trainingIndexed: number; dictionaryVectorized: number;
    semanticAvailable: boolean; complete: boolean;
  }) => void): Promise<{
    indexed: number; synced: number; provider: string;
    dictionaryTotal: number; dictionaryProcessed: number; dictionaryRemaining: number;
    dictionarySynced: number; wikiSynced: number; trainingSynced: number;
    wikiIndexed: number; trainingIndexed: number; dictionaryVectorized: number;
    semanticAvailable: boolean; complete: boolean;
  }> {
    let latest: {
      indexed: number; synced: number; provider: string;
      dictionaryTotal: number; dictionaryProcessed: number; dictionaryRemaining: number;
      dictionarySynced: number; wikiSynced: number; trainingSynced: number;
      wikiIndexed: number; trainingIndexed: number; dictionaryVectorized: number;
      semanticAvailable: boolean; complete: boolean;
    } = {
      indexed: 0, synced: 0, provider: 'PostgreSQL full-text only',
      dictionaryTotal: 0, dictionaryProcessed: 0, dictionaryRemaining: 0,
      dictionarySynced: 0, wikiSynced: 0, trainingSynced: 0,
      wikiIndexed: 0, trainingIndexed: 0, dictionaryVectorized: 0,
      semanticAvailable: false, complete: true
    };
    for (const source of ['wiki', 'training', 'dictionary'] as const) {
      while (true) {
        latest = await slovoAiRequest<typeof latest>({ action: 'knowledge-sync', source });
        onProgress?.(latest);
        if (source !== 'dictionary' || latest.complete || !latest.semanticAvailable || latest.dictionaryRemaining <= 0) break;
        if (latest.dictionarySynced === 0) {
          throw new Error('Индексация словаря остановилась без прогресса. Проверьте диагностику индекса; повторный запуск безопасен.');
        }
      }
    }
    return latest;
  },
  async askSlovoAi(payload: { tier: 'flash' | 'pro' | 'ultra'; message: string; history?: Array<{ role: 'user' | 'assistant'; content: string }>; mode?: 'all' | 'language' | 'daily'; lessonContext?: string; studentContext?: string }): Promise<{ answer: string; tier: 'flash' | 'pro' | 'ultra'; used: number; limit: number; unlimited?: boolean; resetAt?: string | null; model: string; trainingExamplesUsed: number }> {
    return slovoAiRequest<{ answer: string; tier: 'flash' | 'pro' | 'ultra'; used: number; limit: number; unlimited?: boolean; resetAt?: string | null; model: string; trainingExamplesUsed: number }>({ ...payload, action: 'ask' });
  },
  async loadApprovedDictionary(): Promise<{ entries: any[]; overrides: any[] }> {
    return loadApprovedDictionary();
  },
  async loadDictionaryIllustrations(): Promise<{ illustrations: any[] }> {
    ensureConfigured();
    const response = await fetch(`${SUPABASE_URL}/rest/v1/dictionary_word_illustrations?select=word_key,word_latin,word_cyrillic,russian,illustration_url,illustration_prompt&order=word_latin.asc`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    });
    const illustrations = await parseResponse<any[]>(response);
    return { illustrations: Array.isArray(illustrations) ? illustrations : [] };
  },
  async getDictionaryAdminStatus(): Promise<{ isAdmin: boolean }> {
    return dictionaryAdminRequest<{ isAdmin: boolean }>({ action: 'status' });
  },
  async listDictionaryAdminChanges(): Promise<{ proposals: any[]; audit: any[]; trainingExamples: any[] }> {
    return dictionaryAdminRequest<{ proposals: any[]; audit: any[]; trainingExamples: any[] }>({ action: 'list' });
  },
  async createSlovoTrainingExample(payload: Record<string, unknown>): Promise<any> {
    return dictionaryAdminRequest<any>({ ...payload, action: 'training-propose' });
  },
  async reviewSlovoTrainingExample(exampleId: string, decision: 'approve' | 'reject'): Promise<any> {
    return dictionaryAdminRequest<any>({ exampleId, decision, action: 'training-review' });
  },
  async exportSlovoTrainingExamples(): Promise<{ examples: any[] }> {
    return dictionaryAdminRequest<{ examples: any[] }>({ action: 'training-export' });
  },
  async createDictionaryProposal(payload: Record<string, unknown>): Promise<{ proposal: any }> {
    return dictionaryAdminRequest<{ proposal: any }>({ ...payload, action: 'propose' });
  },
  async reviewDictionaryProposal(proposalId: string, decision: 'approve' | 'reject'): Promise<any> {
    return dictionaryAdminRequest<any>({ action: 'review', proposalId, decision });
  },
  async rollbackDictionaryChange(auditId: string): Promise<any> {
    return dictionaryAdminRequest<any>({ action: 'rollback', auditId });
  },
  async loadProgress(): Promise<ProgressRow | null> {
    const session = await validSession();
    const rows = await dataRequest<ProgressRow[]>(`user_progress?select=state,updated_at&user_id=eq.${encodeURIComponent(session.user.id)}&limit=1`);
    return rows[0] ?? null;
  },
  async wikiApi(payload: Record<string, unknown>): Promise<any> {
    return wikiRequest<any>(payload, 'medzu-wiki-api');
  },
  async wikiAiStatus(): Promise<any> {
    return wikiRequest<any>({ action: 'status', tier: 'flash' }, 'medzu-wiki-ai');
  },
  async wikiAiGenerate(payload: Record<string, unknown>): Promise<any> {
    return wikiRequest<any>({ ...payload, action: 'generate' }, 'medzu-wiki-ai');
  },
  async wikiAiGenerateImage(payload: Record<string, unknown>): Promise<any> {
    return wikiRequest<any>({ ...payload, action: 'generate-image' }, 'medzu-wiki-ai');
  },
  async wikiResearch(payload: Record<string, unknown>): Promise<any> {
    return wikiRequest<any>(payload, 'medzu-wiki-research');
  },
};
