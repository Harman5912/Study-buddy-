import type { ProviderConfig, ProviderSavedProfile } from '../types/study';
import {
  classifyAIError,
  isLoopbackUrl,
  resolveProviderBaseUrl,
  validateProviderBeforeCall,
} from './aiErrors';
import { extractJsonFromText } from './jsonParser';
import { getProfileForProvider, getProviderById, loadAISettings } from './storage';

async function fetchWithLocalFallback(url: string, init: RequestInit): Promise<Response> {
  const isLocalHostOrigin =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (isLocalHostOrigin && isLoopbackUrl(url)) {
    try {
      const proxyRes = await fetch('/api/local-engine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          method: init.method || 'GET',
          headers: init.headers ?? {},
          body: init.body,
        }),
      });
      if (proxyRes.status === 502) {
        const clone = proxyRes.clone();
        const errBody = await clone.json().catch(() => null);
        if (errBody?.code === 'LOCAL_ENGINE_OFFLINE') {
          throw new TypeError('Local AI engine is not reachable');
        }
      }
      if (proxyRes.status !== 404) {
        return proxyRes;
      }
    } catch (err) {
      if (err instanceof TypeError && err.message === 'Local AI engine is not reachable') {
        throw err;
      }
      // Fall through to direct browser fetch if local proxy route is unavailable
    }
  }

  return fetch(url, init);
}

async function fetchWithTransientRetry(
  url: string,
  init: RequestInit,
  attempts = 4
): Promise<Response> {
  let lastResponse: Response | undefined;
  for (let attempt = 0; attempt < attempts; attempt++) {
    lastResponse = await fetch(url, init);
    if (lastResponse.status !== 503 || attempt === attempts - 1) {
      return lastResponse;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  return lastResponse as Response;
}

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CallAIOptions<T = string> {
  system?: string;
  messages: AIMessage[];
  json?: boolean;
  overrideConfig?: {
    provider: ProviderConfig;
    profile: ProviderSavedProfile;
  };
  parse?: (parsed: unknown) => T;
}

function getEffectiveConfig(overrideConfig?: {
  provider: ProviderConfig;
  profile: ProviderSavedProfile;
}) {
  if (overrideConfig) return overrideConfig;
  const settings = loadAISettings();
  const provider = getProviderById(settings.activeProviderId);
  const profile = getProfileForProvider(settings, provider.id);
  return { provider, profile };
}

function getActiveModelId(profile: ProviderSavedProfile, provider: ProviderConfig): string {
  if (profile.useCustomModel && profile.customModel.trim()) {
    return profile.customModel.trim();
  }
  return (profile.selectedModel || provider.fallbackModels[0] || '').trim();
}

async function performSingleRequest(params: {
  provider: ProviderConfig;
  profile: ProviderSavedProfile;
  system?: string;
  messages: AIMessage[];
  json?: boolean;
  allowJsonModeFlag?: boolean;
}): Promise<string> {
  const { provider, profile, system, messages, json, allowJsonModeFlag = true } = params;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      classifyAIError({ provider, isOffline: true })
    );
  }

  const validationError = validateProviderBeforeCall(provider, profile);
  if (validationError) {
    throw new Error(validationError);
  }

  const baseUrl = resolveProviderBaseUrl(provider, profile);
  const modelId = getActiveModelId(profile, provider);
  const apiKey = profile.apiKey.trim();

  try {
    if (provider.apiStyle === 'gemini') {
      const cleanModel = modelId.replace(/^models\//, '');
      const res = await fetchWithTransientRetry('/api/gemini/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({
          model: cleanModel,
          system,
          messages,
          json: Boolean(json),
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = payload?.error || res.statusText;
        throw new Error(classifyAIError({ provider, status: res.status, rawMessage: msg }));
      }

      const text = String(payload?.text ?? '');
      if (!text.trim()) {
        throw new Error(`${provider.name} returned an empty answer. Try again.`);
      }
      return text;
    }

    if (provider.apiStyle === 'anthropic') {
      const url = `${baseUrl}/messages`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 4096,
          system: system || undefined,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = payload?.error?.message || res.statusText;
        throw new Error(classifyAIError({ provider, status: res.status, rawMessage: msg }));
      }

      const text =
        payload?.content
          ?.filter((b: { type?: string }) => b.type === 'text')
          .map((b: { text?: string }) => b.text ?? '')
          .join('') ?? '';
      if (!text.trim()) {
        throw new Error(`${provider.name} returned an empty answer. Try again.`);
      }
      return text;
    }

    if (provider.apiStyle === 'other' && provider.id === 'replicate') {
      const promptText = [
        system ? `System: ${system}` : '',
        ...messages.map((m) => `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${m.content}`),
      ]
        .filter(Boolean)
        .join('\n\n');

      const url = `${baseUrl}/models/${modelId}/predictions`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          Prefer: 'wait=60',
        },
        body: JSON.stringify({
          input: {
            prompt: promptText,
            max_tokens: 2048,
          },
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = payload?.detail || payload?.error || res.statusText;
        throw new Error(classifyAIError({ provider, status: res.status, rawMessage: msg }));
      }

      const output = Array.isArray(payload?.output)
        ? payload.output.join('')
        : String(payload?.output ?? '');
      if (!output.trim()) {
        throw new Error(`${provider.name} returned an empty answer or timed out.`);
      }
      return output;
    }

    // Default: OpenAI-compatible chat completions
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    let endpointUrl = `${baseUrl}/chat/completions`;
    if (provider.id === 'azure-openai') {
      const apiVersion = (profile.extraFields?.apiVersion || '2024-10-21').trim();
      endpointUrl = `${baseUrl}/chat/completions?api-version=${encodeURIComponent(apiVersion)}`;
      headers['api-key'] = apiKey;
    } else if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    if (provider.id === 'openrouter') {
      headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://studybuddy.app';
      headers['X-Title'] = 'Study Buddy';
    }

    if (provider.id === 'portkey') {
      headers['x-portkey-api-key'] = apiKey;
      if (profile.extraFields?.virtualKey?.trim()) {
        headers['x-portkey-virtual-key'] = profile.extraFields.virtualKey.trim();
      }
    }

    const openAiMessages = [
      ...(system ? [{ role: 'system', content: system }] : []),
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    const body: Record<string, unknown> = {
      model: modelId,
      messages: openAiMessages,
      temperature: json ? 0.2 : 0.3,
    };

    if (json && allowJsonModeFlag) {
      body.response_format = { type: 'json_object' };
    }

    if (provider.id === 'ibm-watsonx' && profile.extraFields?.projectId?.trim()) {
      body.project_id = profile.extraFields.projectId.trim();
    }

    const res = await fetchWithLocalFallback(endpointUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const rawMsg =
        payload?.error?.message ||
        payload?.message ||
        payload?.detail ||
        res.statusText ||
        '';

      // Some OpenAI-compatible & local engines reject response_format: json_object — retry once without it
      if (
        json &&
        allowJsonModeFlag &&
        (res.status === 400 ||
          res.status === 422 ||
          /response_format|json_object|json_schema/i.test(rawMsg))
      ) {
        return performSingleRequest({
          ...params,
          allowJsonModeFlag: false,
        });
      }

      throw new Error(classifyAIError({ provider, status: res.status, rawMessage: rawMsg }));
    }

    const text = payload?.choices?.[0]?.message?.content ?? '';
    if (!text.trim()) {
      throw new Error(`${provider.name} returned an empty answer. Try again.`);
    }
    return text;
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error(
        classifyAIError({
          provider,
          isOffline: typeof navigator !== 'undefined' && navigator.onLine === false,
          isNetworkOrCors: true,
        })
      );
    }
    throw err;
  }
}

/**
 * Single AI entrypoint for the entire Study Buddy application.
 * Reads the saved provider/key/model from localStorage (unless overrideConfig is given for connection testing).
 * Retries once with a "return valid JSON only" nudge if json: true and parsing fails.
 */
export async function callAI<T = string>(options: CallAIOptions<T>): Promise<T> {
  const { system, messages, json = false, overrideConfig, parse } = options;
  const { provider, profile } = getEffectiveConfig(overrideConfig);

  const rawText = await performSingleRequest({
    provider,
    profile,
    system,
    messages,
    json,
  });

  if (!json) {
    return rawText as unknown as T;
  }

  try {
    const parsed = extractJsonFromText(rawText);
    return parse ? parse(parsed) : (parsed as T);
  } catch {
    // Retry once with an explicit JSON-only nudge
    const retryMessages: AIMessage[] = [
      ...messages,
      { role: 'assistant', content: rawText },
      {
        role: 'user',
        content:
          'Your previous reply was not valid JSON. Return valid JSON only with no markdown fences, no commentary, and no extra text.',
      },
    ];

    const retriedRaw = await performSingleRequest({
      provider,
      profile,
      system,
      messages: retryMessages,
      json: true,
    });

    const reparsed = extractJsonFromText(retriedRaw);
    return parse ? parse(reparsed) : (reparsed as T);
  }
}

export async function testAIConnection(overrideConfig?: {
  provider: ProviderConfig;
  profile: ProviderSavedProfile;
}): Promise<{ ok: true; latencyMs: number; reply: string } | { ok: false; error: string }> {
  const started = performance.now();
  try {
    const reply = await callAI<string>({
      system: 'You are checking an API connection.',
      messages: [{ role: 'user', content: 'Reply with two words: Connection ready' }],
      json: false,
      overrideConfig,
    });
    const latencyMs = Math.round(performance.now() - started);
    return { ok: true, latencyMs, reply: reply.trim().slice(0, 60) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Connection test failed.',
    };
  }
}

export async function fetchLiveModels(
  provider: ProviderConfig,
  profile: ProviderSavedProfile
): Promise<string[]> {
  if (provider.apiStyle === 'gemini' || provider.serverManaged) {
    const apiKey = profile.apiKey.trim();
    try {
      const res = await fetch('/api/gemini/models', {
        method: 'GET',
        headers: apiKey ? { 'x-gemini-api-key': apiKey } : undefined,
      });
      if (!res.ok) return provider.fallbackModels;
      const data = await res.json();
      if (Array.isArray(data?.models) && data.models.length > 0) {
        return data.models.slice(0, 50);
      }
      return provider.fallbackModels;
    } catch {
      return provider.fallbackModels;
    }
  }

  if (!provider.modelsEndpoint) {
    return provider.fallbackModels;
  }
  const baseUrl = resolveProviderBaseUrl(provider, profile);
  const apiKey = profile.apiKey.trim();
  if (!baseUrl || (!provider.isLocal && !apiKey)) {
    return provider.fallbackModels;
  }

  try {
    const url = `${baseUrl}${provider.modelsEndpoint}`;
    const headers: Record<string, string> = {};

    if (provider.apiStyle === 'anthropic') {
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
      headers['anthropic-dangerous-direct-browser-access'] = 'true';
    } else if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const res = await fetchWithLocalFallback(url, { method: 'GET', headers });
    if (!res.ok) {
      return provider.fallbackModels;
    }

    const data = await res.json();
    let ids: string[] = [];

    if (Array.isArray(data?.data)) {
      ids = data.data
        .map((m: { id?: string }) => String(m.id ?? '').trim())
        .filter(Boolean);
    } else if (Array.isArray(data?.models)) {
      ids = data.models
        .map((m: { id?: string; name?: string }) => String(m.id ?? m.name ?? '').trim())
        .filter(Boolean);
    } else if (Array.isArray(data?.results)) {
      ids = data.results
        .map((m: { owner?: string; name?: string }) =>
          m.owner && m.name ? `${m.owner}/${m.name}` : ''
        )
        .filter(Boolean);
    }

    const unique = Array.from(new Set(ids)).slice(0, 50);
    return unique.length > 0 ? unique : provider.fallbackModels;
  } catch {
    return provider.fallbackModels;
  }
}
