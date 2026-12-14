import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ProviderSavedProfile, SavedAISettings } from '../types/study';
import { fetchLiveModels, testAIConnection } from '../utils/aiClient';
import { resolveProviderBaseUrl } from '../utils/aiErrors';
import {
  PROVIDERS,
  getProfileForProvider,
  getProviderById,
} from '../utils/storage';
import { SearchableCombobox } from './SearchableCombobox';

interface ConnectAIModalProps {
  open: boolean;
  settings: SavedAISettings;
  geminiConfigured?: boolean | null;
  onSaveSettings: (next: SavedAISettings) => void;
  onClose: () => void;
}

export function ConnectAIModal({
  open,
  settings,
  geminiConfigured = null,
  onSaveSettings,
  onClose,
}: ConnectAIModalProps) {
  const [draft, setDraft] = useState<SavedAISettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [showUrlEditor, setShowUrlEditor] = useState(false);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<
    | { ok: true; latencyMs: number }
    | { ok: false; error: string }
    | null
  >(null);
  const [loadingModels, setLoadingModels] = useState(false);

  // Sync draft when modal opens
  useEffect(() => {
    if (open) {
      setDraft(settings);
      setTestResult(null);
      setPasteFeedback(null);
      setShowKey(false);
    }
  }, [open, settings]);

  const activeProvider = useMemo(
    () => getProviderById(draft.activeProviderId),
    [draft.activeProviderId]
  );

  const activeProfile = useMemo(
    () => getProfileForProvider(draft, activeProvider.id),
    [draft, activeProvider.id]
  );

  const providerOptions = useMemo(
    () =>
      PROVIDERS.map((p) => ({
        value: p.id,
        label: `${p.order}. ${p.name}`,
        subtitle: p.isLocal ? 'Runs on your computer' : undefined,
      })),
    []
  );

  const availableModels = useMemo(() => {
    const live = activeProfile.liveModels;
    const base =
      live && live.length > 0 ? live : activeProvider.fallbackModels;
    return base.slice(0, 50);
  }, [activeProfile.liveModels, activeProvider.fallbackModels]);

  const modelOptions = useMemo(
    () =>
      availableModels.map((m) => ({
        value: m,
        label: m,
      })),
    [availableModels]
  );

  function updateActiveProfile(patch: Partial<ProviderSavedProfile>) {
    setDraft((prev) => {
      const current = getProfileForProvider(prev, activeProvider.id);
      return {
        ...prev,
        profiles: {
          ...prev.profiles,
          [activeProvider.id]: {
            ...current,
            ...patch,
          },
        },
      };
    });
    setTestResult(null);
  }

  function updateExtraField(key: string, val: string) {
    setDraft((prev) => {
      const current = getProfileForProvider(prev, activeProvider.id);
      return {
        ...prev,
        profiles: {
          ...prev.profiles,
          [activeProvider.id]: {
            ...current,
            extraFields: {
              ...current.extraFields,
              [key]: val,
            },
          },
        },
      };
    });
    setTestResult(null);
  }

  function handleSelectProvider(providerId: string) {
    setDraft((prev) => {
      const profile = getProfileForProvider(prev, providerId);
      return {
        ...prev,
        activeProviderId: providerId,
        profiles: {
          ...prev.profiles,
          [providerId]: profile,
        },
      };
    });
    setTestResult(null);
    setPasteFeedback(null);
    setShowUrlEditor(false);
  }

  async function handlePasteKey() {
    setPasteFeedback(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setPasteFeedback('Your clipboard is empty.');
        return;
      }
      updateActiveProfile({ apiKey: text.trim() });
      setPasteFeedback('Pasted from clipboard.');
    } catch {
      setPasteFeedback('Click inside the key box and press Ctrl+V or Cmd+V to paste.');
    }
  }

  async function handleRefreshModels(targetSettings: SavedAISettings = draft) {
    const prov = getProviderById(targetSettings.activeProviderId);
    const prof = getProfileForProvider(targetSettings, prov.id);
    if (!prov.modelsEndpoint || (!prov.isLocal && !prov.serverManaged && !prof.apiKey.trim())) return;

    setLoadingModels(true);
    try {
      const models = await fetchLiveModels(prov, prof);
      setDraft((prev) => {
        const current = getProfileForProvider(prev, prov.id);
        const nextModel =
          current.selectedModel && models.includes(current.selectedModel)
            ? current.selectedModel
            : models[0] ?? current.selectedModel;
        return {
          ...prev,
          profiles: {
            ...prev.profiles,
            [prov.id]: {
              ...current,
              liveModels: models,
              selectedModel: nextModel,
            },
          },
        };
      });
    } finally {
      setLoadingModels(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    const res = await testAIConnection({
      provider: activeProvider,
      profile: activeProfile,
    });
    setTesting(false);
    if (res.ok) {
      setTestResult({ ok: true, latencyMs: res.latencyMs });
      // Also refresh live models in the background once verified
      handleRefreshModels(draft);
    } else {
      setTestResult({ ok: false, error: res.error });
    }
  }

  async function handleSaveAndContinue() {
    // Persist immediately so Study Buddy can use it right away
    onSaveSettings(draft);
    onClose();

    // Fetch live model list in background after saving key so next time Settings opens, live models are ready
    if (
      activeProvider.modelsEndpoint &&
      (activeProvider.isLocal || activeProvider.serverManaged || activeProfile.apiKey.trim())
    ) {
      const liveModels = await fetchLiveModels(activeProvider, activeProfile);
      if (liveModels.length > 0) {
        onSaveSettings({
          ...draft,
          profiles: {
            ...draft.profiles,
            [activeProvider.id]: {
              ...activeProfile,
              liveModels,
            },
          },
        });
      }
    }
  }

  if (!open) return null;

  const shouldShowBaseUrl =
    activeProvider.id === 'custom' ||
    Boolean(activeProvider.unverified) ||
    Boolean(activeProvider.editableBaseUrl) ||
    showUrlEditor;

  const resolvedPreviewUrl = resolveProviderBaseUrl(activeProvider, activeProfile);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-ai-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] my-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="connect-ai-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-50"
            >
              Connect your AI
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Pick an AI provider and paste your API key so Study Buddy can read your notes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Connect your AI"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form body */}
        <div className="px-6 py-5 space-y-5 flex-1 min-h-0 overflow-y-auto">
          {/* 1. Provider */}
          <div>
            <SearchableCombobox
              label="Provider"
              options={providerOptions}
              value={activeProvider.id}
              onChange={handleSelectProvider}
              searchPlaceholder="Search 51 providers (e.g. Gemini, OpenAI, Groq)..."
            />
            {activeProvider.notes && (
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                {activeProvider.notes}
              </p>
            )}
          </div>

          {/* Local server notice if Google Gemini is selected without GEMINI_API_KEY */}
          {activeProvider.serverManaged && geminiConfigured === false && !activeProfile.apiKey.trim() && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                No server Gemini key is configured yet. Paste your own Gemini key in the API key box below, switch to another provider (like OpenRouter, OpenAI, Groq, or Ollama (local)), or set <code className="font-mono text-xs">GEMINI_API_KEY</code> in your <code className="font-mono text-xs">.env</code> file and restart the server.
              </span>
            </div>
          )}

          {/* Unverified or custom Base URL */}
          {activeProvider.unverified && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                This endpoint could not be fully verified for browser access. You can review or edit its base URL below.
              </span>
            </div>
          )}

          {activeProvider.serverManaged ? null : shouldShowBaseUrl ? (
            <div>
              <label
                htmlFor="provider-base-url"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Base URL
              </label>
              <input
                id="provider-base-url"
                type="url"
                value={activeProfile.baseUrlOverride}
                onChange={(e) => updateActiveProfile({ baseUrlOverride: e.target.value })}
                placeholder={activeProvider.baseUrl || 'https://api.example.com/v1'}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {activeProvider.baseUrl && !activeProfile.baseUrlOverride && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Using default: <span className="font-mono">{resolvedPreviewUrl}</span>
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate font-mono mr-3">{resolvedPreviewUrl}</span>
              <button
                type="button"
                onClick={() => setShowUrlEditor(true)}
                className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium shrink-0"
              >
                Edit base URL
              </button>
            </div>
          )}

          {/* 2. Dynamic Extra Fields */}
          {activeProvider.extraFields.length > 0 && (
            <div className="space-y-4 pt-1">
              {activeProvider.extraFields.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`extra-${field.key}`}
                    className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    {field.label}
                    {field.required && <span className="text-rose-600 ml-1">*</span>}
                  </label>
                  <input
                    id={`extra-${field.key}`}
                    type="text"
                    value={activeProfile.extraFields[field.key] ?? field.defaultValue ?? ''}
                    onChange={(e) => updateExtraField(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {field.helpText && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {field.helpText}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 3. API Key (hidden for local providers; optional for server-managed Gemini) */}
          {!activeProvider.isLocal && (
            <div>
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <label
                  htmlFor="api-key-input"
                  className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  {activeProvider.serverManaged ? 'API key (optional)' : 'API key'}
                </label>
                {activeProvider.keyPageUrl && (
                  <a
                    href={activeProvider.keyPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Get a key</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="flex items-stretch gap-2">
                <div className="relative flex-1 flex items-center">
                  <input
                    id="api-key-input"
                    type={showKey ? 'text' : 'password'}
                    value={activeProfile.apiKey}
                    onChange={(e) => updateActiveProfile({ apiKey: e.target.value })}
                    placeholder={
                      activeProvider.serverManaged
                        ? 'Paste your own Gemini key here (optional)...'
                        : 'Paste your key here...'
                    }
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full min-h-[46px] pl-3.5 pr-11 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    {showKey ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handlePasteKey}
                  aria-label="Paste API key from clipboard"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-3.5 py-2 text-sm font-medium rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <ClipboardPaste className="w-4 h-4" aria-hidden="true" />
                  <span>Paste</span>
                </button>
              </div>

              {pasteFeedback && (
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                  {pasteFeedback}
                </p>
              )}

              {activeProvider.serverManaged && (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Leave this blank to keep using the shared server key. Paste your own Gemini key to use
                  it instead — it is saved only in this browser. Use the eye button to reveal the key
                  you entered.
                </p>
              )}
            </div>
          )}

          {/* 4. Model selection (Settings is the only place we use the word "model") */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Model
              </span>
              <div className="flex items-center gap-3">
                {activeProvider.modelsEndpoint && (
                  <button
                    type="button"
                    onClick={() => handleRefreshModels(draft)}
                    disabled={
                      loadingModels ||
                      (!activeProvider.isLocal &&
                        !activeProvider.serverManaged &&
                        !activeProfile.apiKey.trim())
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loadingModels ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{loadingModels ? 'Loading...' : 'Refresh list'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    updateActiveProfile({ useCustomModel: !activeProfile.useCustomModel })
                  }
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {activeProfile.useCustomModel
                    ? 'Choose from list'
                    : 'Type a custom model ID'}
                </button>
              </div>
            </div>

            {activeProfile.useCustomModel ? (
              <input
                id="custom-model-input"
                type="text"
                aria-label="Custom model ID"
                value={activeProfile.customModel}
                onChange={(e) => updateActiveProfile({ customModel: e.target.value })}
                placeholder={activeProvider.fallbackModels[0] || 'Enter model ID'}
                className="w-full min-h-[46px] px-3.5 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            ) : (
              <SearchableCombobox
                label="Model"
                hideLabel
                options={modelOptions}
                value={activeProfile.selectedModel}
                onChange={(val) => updateActiveProfile({ selectedModel: val })}
                searchPlaceholder="Search models..."
              />
            )}

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeProvider.serverManaged
                ? `Showing ${availableModels.length} active Gemini models from the server.`
                : activeProfile.liveModels && activeProfile.liveModels.length > 0
                  ? `Showing ${availableModels.length} live models from ${activeProvider.name}.`
                  : `Showing ${availableModels.length} popular ${activeProvider.name} models. Live models load automatically after you save your key.`}
            </p>
          </div>

          {/* 5. Test connection */}
          <div className="pt-1 space-y-3">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="w-full min-h-[46px] px-4 py-2.5 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {testing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Testing connection...</span>
                </>
              ) : (
                <span>Test connection</span>
              )}
            </button>

            {testResult?.ok && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-semibold">Connected!</span>{' '}
                  <span>{activeProvider.name} replied in {testResult.latencyMs}ms.</span>
                </div>
              </div>
            )}

            {testResult && !testResult.ok && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 text-sm">
                <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-semibold">Connection problem:</span>{' '}
                  <span>{testResult.error}</span>
                </div>
              </div>
            )}
          </div>

          {/* Privacy note */}
          <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" aria-hidden="true" />
            <span>
              {activeProvider.serverManaged
                ? activeProfile.apiKey.trim()
                  ? 'Your Gemini key stays only in this browser. It is sent to the Study Buddy server for each request instead of the shared server key.'
                  : 'Google Gemini uses the shared server key by default. Paste your own key above to use it instead; other providers keep their keys only in this browser.'
                : `Your keys stay only inside this browser and are sent directly to ${activeProvider.name}. Switching providers never erases your other saved keys.`}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveAndContinue}
            className="min-h-[44px] px-5 py-2 text-sm font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white focus-visible:outline-2 focus-visible:outline-indigo-600 transition-colors"
          >
            Save &amp; continue
          </button>
        </div>
      </div>
    </div>
  );
}
