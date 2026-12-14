import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

export const CURATED_GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-carbon',
  'gemini-4-argon',
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.1-pro-preview',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-pro-latest',
];

const DEPRECATED_MODEL_PATTERNS = [
  /^gemini-1\.5-/i,
  /^gemini-2\.0-/i,
  /^gemini-pro$/i,
];

export interface ServerAIMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ServerGenerateParams {
  model?: string;
  system?: string;
  messages: ServerAIMessage[];
  json?: boolean;
  quickTest?: boolean;
  apiKey?: string;
}

export function isDeprecatedGeminiModel(modelId: string): boolean {
  const clean = modelId.replace(/^models\//, '').trim();
  return DEPRECATED_MODEL_PATTERNS.some((re) => re.test(clean));
}

export function normalizeGeminiModelId(modelId?: string): string {
  const clean = (modelId ?? '').replace(/^models\//, '').trim();
  if (!clean || isDeprecatedGeminiModel(clean)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return clean;
}

export function hasConfiguredGeminiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function resolveGeminiApiKey(override?: string): string | undefined {
  const personalKey = override?.trim();
  if (personalKey) return personalKey;

  const serverKey = process.env.GEMINI_API_KEY?.trim();
  if (!serverKey || serverKey === 'MY_GEMINI_API_KEY') return undefined;
  return serverKey;
}

export function getGeminiClient(apiKeyOverride?: string): GoogleGenAI {
  const apiKey = resolveGeminiApiKey(apiKeyOverride);
  if (!apiKey) {
    throw new ServerGeminiError(
      503,
      'Google Gemini is not configured on this server yet. Add GEMINI_API_KEY to your .env file (or Settings > Secrets on AI Studio), or open Settings in Study Buddy and paste your own Gemini API key.'
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class ServerGeminiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function toGeminiError(err: unknown): ServerGeminiError {
  if (err instanceof ServerGeminiError) {
    return err;
  }

  const record = (err ?? {}) as { status?: number; message?: string };
  const rawMessage = String(record.message ?? (err instanceof Error ? err.message : 'Gemini request failed'));
  const lower = rawMessage.toLowerCase();
  const status = typeof record.status === 'number' ? record.status : 500;

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return new ServerGeminiError(
      403,
      'The Gemini API key was not accepted. Check the key you pasted in Settings, or GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return new ServerGeminiError(
      429,
      'The server Gemini API key hit its quota or rate limit. Check your usage or billing in Settings > Secrets.'
    );
  }

  if (status === 404 || lower.includes('not_found') || lower.includes('is not found')) {
    return new ServerGeminiError(
      404,
      'That Gemini model was not found. Pick another Gemini model such as gemini-4-hydrogen in Settings.'
    );
  }

  return new ServerGeminiError(status >= 400 && status < 600 ? status : 500, rawMessage);
}

function buildGeminiContents(messages: ServerAIMessage[]) {
  return messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
}

export async function generateWithGemini(params: ServerGenerateParams): Promise<string> {
  const ai = getGeminiClient(params.apiKey);
  const model = normalizeGeminiModelId(params.model);
  const contents = buildGeminiContents(params.messages);

  const config: Record<string, unknown> = {};
  if (params.system) {
    config.systemInstruction = params.system;
  }
  if (params.json) {
    config.responseMimeType = 'application/json';
  }
  if (params.quickTest && model === 'gemini-4-hydrogen') {
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config,
    });
    const text = response.text ?? '';
    if (!text.trim()) {
      throw new ServerGeminiError(502, 'Gemini returned an empty answer. Try again.');
    }
    return text;
  } catch (err) {
    throw toGeminiError(err);
  }
}

export async function streamWithGemini(params: ServerGenerateParams) {
  const ai = getGeminiClient(params.apiKey);
  const model = normalizeGeminiModelId(params.model);
  const contents = buildGeminiContents(params.messages);

  const config: Record<string, unknown> = {};
  if (params.system) {
    config.systemInstruction = params.system;
  }
  if (params.json) {
    config.responseMimeType = 'application/json';
  }

  try {
    return await ai.models.generateContentStream({
      model,
      contents,
      config,
    });
  } catch (err) {
    throw toGeminiError(err);
  }
}

export async function listGeminiModels(apiKeyOverride?: string): Promise<string[]> {
  try {
    const ai = getGeminiClient(apiKeyOverride);
    const pager = await ai.models.list();
    const found: string[] = [];

    for await (const m of pager) {
      const name = String(m.name ?? '').replace(/^models\//, '').trim();
      if (!name || isDeprecatedGeminiModel(name)) continue;
      if (
        !m.supportedActions ||
        m.supportedActions.includes('generateContent')
      ) {
        found.push(name);
      }
      if (found.length >= 50) break;
    }

    if (found.length > 0) {
      // Put default model first if available
      const ordered = found.includes(DEFAULT_GEMINI_MODEL)
        ? [DEFAULT_GEMINI_MODEL, ...found.filter((id) => id !== DEFAULT_GEMINI_MODEL)]
        : found;
      return ordered.slice(0, 50);
    }
    return CURATED_GEMINI_MODELS;
  } catch {
    return CURATED_GEMINI_MODELS;
  }
}
