import providersRaw from '../data/providers.json';
import type {
  ProviderConfig,
  ProviderSavedProfile,
  SavedAISettings,
  SavedStudySession,
} from '../types/study';

export const PROVIDERS: ProviderConfig[] = providersRaw as ProviderConfig[];
export const DEFAULT_PROVIDER_ID = 'google-gemini';

const AI_SETTINGS_KEY = 'studyBuddy.aiSettings.v1';
const STUDY_SESSION_KEY = 'studyBuddy.studySession.v1';
const THEME_KEY = 'studyBuddy.theme.v1';

export function getProviderById(id: string): ProviderConfig {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
}

export function createDefaultProfile(provider: ProviderConfig): ProviderSavedProfile {
  const extraFields: Record<string, string> = {};
  for (const field of provider.extraFields ?? []) {
    extraFields[field.key] = field.defaultValue ?? '';
  }
  return {
    apiKey: '',
    selectedModel: provider.fallbackModels[0] ?? '',
    customModel: '',
    useCustomModel: false,
    baseUrlOverride: '',
    extraFields,
  };
}

export function loadAISettings(): SavedAISettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY);
    if (!raw) {
      return {
        activeProviderId: DEFAULT_PROVIDER_ID,
        profiles: {
          [DEFAULT_PROVIDER_ID]: createDefaultProfile(getProviderById(DEFAULT_PROVIDER_ID)),
        },
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavedAISettings>;
    const activeProviderId =
      parsed.activeProviderId && PROVIDERS.some((p) => p.id === parsed.activeProviderId)
        ? parsed.activeProviderId
        : DEFAULT_PROVIDER_ID;
    return {
      activeProviderId,
      profiles: parsed.profiles ?? {},
    };
  } catch {
    return {
      activeProviderId: DEFAULT_PROVIDER_ID,
      profiles: {},
    };
  }
}

export function getProfileForProvider(
  settings: SavedAISettings,
  providerId: string
): ProviderSavedProfile {
  const provider = getProviderById(providerId);
  const existing = settings.profiles[providerId];
  const base = createDefaultProfile(provider);
  if (!existing) return base;

  const isDeprecatedGemini =
    provider.apiStyle === 'gemini' &&
    /^(gemini-1\.5-|gemini-2\.0-|gemini-pro$)/i.test(existing.selectedModel ?? '');

  return {
    ...base,
    ...existing,
    selectedModel: isDeprecatedGemini ? base.selectedModel : existing.selectedModel || base.selectedModel,
    extraFields: {
      ...base.extraFields,
      ...(existing.extraFields ?? {}),
    },
  };
}

export function saveAISettings(settings: SavedAISettings): void {
  try {
    localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues silently
  }
}

export function loadStudySession(): SavedStudySession {
  const empty: SavedStudySession = {
    notesText: '',
    sourceFileName: null,
    pack: null,
    flashcardRatings: {},
    quizProgress: {
      answers: {},
      submitted: false,
      score: null,
    },
  };
  try {
    const raw = localStorage.getItem(STUDY_SESSION_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<SavedStudySession>;
    return {
      notesText: typeof parsed.notesText === 'string' ? parsed.notesText : '',
      sourceFileName: parsed.sourceFileName ?? null,
      pack: parsed.pack ?? null,
      flashcardRatings: parsed.flashcardRatings ?? {},
      quizProgress: parsed.quizProgress ?? empty.quizProgress,
    };
  } catch {
    return empty;
  }
}

export function saveStudySession(session: SavedStudySession): void {
  try {
    localStorage.setItem(STUDY_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota issues silently
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
