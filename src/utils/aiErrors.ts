import type { ProviderConfig, ProviderSavedProfile } from '../types/study';

export function resolveProviderBaseUrl(
  provider: ProviderConfig,
  profile: Partial<ProviderSavedProfile>
): string {
  const override = (profile.baseUrlOverride ?? '').trim();
  let url = override || provider.baseUrl || '';

  if (provider.extraFields && provider.extraFields.length > 0) {
    const fieldValues = profile.extraFields ?? {};
    for (const field of provider.extraFields) {
      const value = (fieldValues[field.key] ?? field.defaultValue ?? '').trim();
      url = url.replace(`{${field.key}}`, value);
    }
  }

  // Strip any accidental trailing slash for consistent path joining
  return url.replace(/\/+$/, '');
}

export function validateProviderBeforeCall(
  provider: ProviderConfig,
  profile: Partial<ProviderSavedProfile>
): string | null {
  if (!provider.isLocal && !provider.serverManaged && !(profile.apiKey ?? '').trim()) {
    return `Please add your ${provider.name} key in Settings first.`;
  }

  const baseUrl = resolveProviderBaseUrl(provider, profile);
  if (!baseUrl) {
    return `Please enter the endpoint URL for ${provider.name}.`;
  }

  if (provider.extraFields) {
    const fieldValues = profile.extraFields ?? {};
    for (const field of provider.extraFields) {
      if (field.required) {
        const val = (fieldValues[field.key] ?? field.defaultValue ?? '').trim();
        if (!val) {
          return `Please fill in "${field.label}" for ${provider.name}.`;
        }
      }
    }
  }

  const modelId = profile.useCustomModel
    ? (profile.customModel ?? '').trim()
    : (profile.selectedModel ?? '').trim();

  if (!modelId) {
    return `Please pick or type a model for ${provider.name}.`;
  }

  return null;
}

export function isProviderReady(
  provider: ProviderConfig | undefined,
  profile: Partial<ProviderSavedProfile> | undefined
): boolean {
  if (!provider || !profile) return false;
  return validateProviderBeforeCall(provider, profile) === null;
}

export function isLoopbackUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

export function classifyAIError(params: {
  provider: ProviderConfig;
  status?: number;
  rawMessage?: string;
  isOffline?: boolean;
  isNetworkOrCors?: boolean;
}): string {
  const { provider, status, rawMessage = '', isOffline, isNetworkOrCors } = params;
  const lower = rawMessage.toLowerCase();

  if (isOffline) {
    return 'You seem to be offline right now. Check your internet connection and try again.';
  }

  if (isNetworkOrCors) {
    if (provider.isLocal) {
      return `Couldn't reach ${provider.name} on your computer. Make sure the local server is running (e.g. Ollama or LM Studio) and try Test connection again.`;
    }
    if (provider.serverManaged) {
      return `Could not reach the Study Buddy server right now. Make sure the app server is running and try again.`;
    }
    return `${provider.name} blocked direct browser requests (CORS) or could not be reached. Try switching to Google Gemini or OpenRouter in Settings — both work straight from your browser.`;
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('invalid api key') ||
    lower.includes('incorrect api key') ||
    lower.includes('unauthorized') ||
    lower.includes('authentication')
  ) {
    if (provider.serverManaged) {
      return `The ${provider.name} key wasn't accepted. If you pasted your own key in Settings, check that it is complete; otherwise check GEMINI_API_KEY on the server.`;
    }
    return `That ${provider.name} key didn't work. Double-check that you copied the full key with no extra spaces.`;
  }

  if (
    status === 402 ||
    lower.includes('insufficient_quota') ||
    lower.includes('credit') ||
    lower.includes('billing') ||
    lower.includes('exceeded your current quota') ||
    lower.includes('payment')
  ) {
    if (provider.serverManaged) {
      return `The server's ${provider.name} account hit its quota or needs billing enabled in Settings > Secrets.`;
    }
    return `Your ${provider.name} account appears to have no credit left or needs billing enabled.`;
  }

  if (status === 429 || lower.includes('rate limit') || lower.includes('too many requests')) {
    return `${provider.name} says you're sending requests too quickly (rate limit). Wait a few seconds and try again.`;
  }

  // Our own server returns 503 with a setup message when Gemini has no server key
  // and the browser did not send a personal key. Keep that message instead of
  // reporting it as a Google outage.
  if (
    status === 503 &&
    rawMessage.trim() &&
    (lower.includes('not configured') ||
      lower.includes('gemini_api_key') ||
      lower.includes('api key'))
  ) {
    return rawMessage.trim();
  }

  if (
    status === 404 ||
    lower.includes('model_not_found') ||
    lower.includes('model not found') ||
    lower.includes('not found for api version') ||
    lower.includes('does not exist')
  ) {
    return `That model wasn't found on ${provider.name}. Open Settings and pick a different model from the list.`;
  }

  if (status && status >= 500) {
    return `${provider.name} is having a temporary server hiccup (error ${status}). Try again in a moment.`;
  }

  if (rawMessage.trim()) {
    return `${provider.name} returned an error: ${rawMessage.trim().slice(0, 220)}`;
  }

  return `Something went wrong while talking to ${provider.name}. Please check your settings and try again.`;
}
