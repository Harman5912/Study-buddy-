import { useEffect, useMemo, useState } from 'react';
import { ConnectAIModal } from './components/ConnectAIModal';
import { Header } from './components/Header';
import { NotesInputCard } from './components/NotesInputCard';
import { ProgressChecklist } from './components/ProgressChecklist';
import { StudyPackResults } from './components/StudyPackResults';
import { SAMPLE_NOTES_TEXT, SAMPLE_NOTES_TITLE } from './data/sampleNotes';
import type {
  FlashcardRating,
  SavedAISettings,
  SavedStudySession,
  StudyStepId,
  StudyStepState,
} from './types/study';
import { isProviderReady } from './utils/aiErrors';
import {
  getProfileForProvider,
  getProviderById,
  loadAISettings,
  loadStudySession,
  loadTheme,
  saveAISettings,
  saveStudySession,
  saveTheme,
} from './utils/storage';
import {
  generateRevisionFromQuizMistakes,
  generateStudyPack,
} from './utils/studyPipeline';

function createInitialSteps(): StudyStepState[] {
  return [
    {
      id: 'topics',
      label: 'Read your notes and find 5–10 key topics',
      status: 'pending',
    },
    {
      id: 'summary',
      label: 'Write a short summary (bullets + 100-word version)',
      status: 'pending',
    },
    {
      id: 'flashcards',
      label: 'Create 15 flashcards',
      status: 'pending',
    },
    {
      id: 'quiz',
      label: 'Build a 10-question practice quiz',
      status: 'pending',
    },
    {
      id: 'revise',
      label: 'Pick the 5 concepts to revise first',
      status: 'pending',
    },
  ];
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [aiSettings, setAiSettings] = useState<SavedAISettings>(() => loadAISettings());
  const [session, setSession] = useState<SavedStudySession>(() => loadStudySession());

  const [isConnectOpen, setIsConnectOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return false;
    }
    const init = loadAISettings();
    const prov = getProviderById(init.activeProviderId);
    const prof = getProfileForProvider(init, prov.id);
    return !isProviderReady(prov, prof);
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);
  const [steps, setSteps] = useState<StudyStepState[]>(() => createInitialSteps());
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [isUpdatingRevision, setIsUpdatingRevision] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [autoPromptedLocalSetup, setAutoPromptedLocalSetup] = useState(false);

  // Check whether server-side Gemini is configured (for local downloads without .env)
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || typeof data.geminiConfigured !== 'boolean') return;
        setGeminiConfigured(data.geminiConfigured);
      })
      .catch(() => {
        // Ignore transient health check failure
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist study session automatically in localStorage
  useEffect(() => {
    saveStudySession(session);
  }, [session]);

  const activeProvider = useMemo(
    () => getProviderById(aiSettings.activeProviderId),
    [aiSettings.activeProviderId]
  );

  const activeProfile = useMemo(
    () => getProfileForProvider(aiSettings, activeProvider.id),
    [aiSettings, activeProvider.id]
  );

  const aiConnected = useMemo(() => {
    if (activeProvider.serverManaged) {
      // A personal Gemini key works even when the server has no GEMINI_API_KEY on it.
      if (activeProfile.apiKey.trim()) {
        return isProviderReady(activeProvider, activeProfile);
      }
      return geminiConfigured !== false && isProviderReady(activeProvider, activeProfile);
    }
    return isProviderReady(activeProvider, activeProfile);
  }, [activeProvider, activeProfile, geminiConfigured]);

  // If running locally without GEMINI_API_KEY and user is on Google Gemini, open Connect your AI once (unless ?autostart=1)
  useEffect(() => {
    if (autoPromptedLocalSetup) return;
    if (geminiConfigured === false && activeProvider.serverManaged && !activeProfile.apiKey.trim()) {
      setAutoPromptedLocalSetup(true);
      const params =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      if (params?.get('autostart') !== '1') {
        setIsConnectOpen(true);
      }
    }
  }, [autoPromptedLocalSetup, geminiConfigured, activeProvider.serverManaged, activeProfile.apiKey]);

  function handleSaveAISettings(next: SavedAISettings) {
    saveAISettings(next);
    setAiSettings(next);
  }

  function handleChangeNotes(text: string, fileName?: string | null) {
    setSession((prev) => ({
      ...prev,
      notesText: text,
      sourceFileName: fileName !== undefined ? fileName : prev.sourceFileName,
    }));
  }

  function handleUseSampleNotes() {
    setSession((prev) => ({
      ...prev,
      notesText: SAMPLE_NOTES_TEXT,
      sourceFileName: `${SAMPLE_NOTES_TITLE}.txt`,
    }));
  }

  function updateStep(stepId: StudyStepId, status: StudyStepState['status'], detail?: string) {
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId ? { ...step, status, detail } : step
      )
    );
  }

  async function handleMakeStudyPack() {
    if (!aiConnected) {
      setIsConnectOpen(true);
      return;
    }

    const trimmed = session.notesText.trim();
    if (trimmed.length < 30) {
      setPipelineError('Please paste or upload a bit more study material first.');
      setShowChecklist(true);
      return;
    }

    setPipelineError(null);
    setShowChecklist(true);
    setSteps(createInitialSteps());
    setIsGenerating(true);

    const sourceTitle = session.sourceFileName
      ? session.sourceFileName.replace(/\.(txt|pdf|md)$/i, '')
      : trimmed.split('\n')[0].slice(0, 60) || 'My Study Pack';

    try {
      const pack = await generateStudyPack(trimmed, sourceTitle, {
        onStepChange: (stepId, status, detail) => {
          updateStep(stepId, status, detail);
        },
      });

      setSession((prev) => ({
        ...prev,
        pack,
        flashcardRatings: {},
        quizProgress: {
          answers: {},
          submitted: false,
          score: null,
        },
      }));
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Something went wrong while building your study pack.';
      setPipelineError(message);
      setSteps((prev) =>
        prev.map((s) => (s.status === 'running' ? { ...s, status: 'error' } : s))
      );
    } finally {
      setIsGenerating(false);
    }
  }

  function handleRateCard(cardId: string, rating: FlashcardRating) {
    setSession((prev) => ({
      ...prev,
      flashcardRatings: {
        ...prev.flashcardRatings,
        [cardId]: rating,
      },
    }));
  }

  function handleResetFlashcards() {
    setSession((prev) => ({
      ...prev,
      flashcardRatings: {},
    }));
  }

  function handleSelectQuizAnswer(questionId: string, optionIndex: number) {
    setSession((prev) => ({
      ...prev,
      quizProgress: {
        ...prev.quizProgress,
        answers: {
          ...prev.quizProgress.answers,
          [questionId]: optionIndex,
        },
      },
    }));
  }

  async function handleSubmitQuiz() {
    const pack = session.pack;
    if (!pack) return;

    const score = pack.quiz.reduce((acc, q) => {
      return acc + (session.quizProgress.answers[q.id] === q.correctIndex ? 1 : 0);
    }, 0);

    const nextProgress = {
      ...session.quizProgress,
      submitted: true,
      score,
    };

    setSession((prev) => ({
      ...prev,
      quizProgress: nextProgress,
    }));

    setIsUpdatingRevision(true);
    try {
      const updatedConcepts = await generateRevisionFromQuizMistakes(pack, nextProgress);
      setSession((prev) => {
        if (!prev.pack) return prev;
        return {
          ...prev,
          pack: {
            ...prev.pack,
            reviseFirst: updatedConcepts,
            revisedFromQuiz: true,
          },
        };
      });
    } finally {
      setIsUpdatingRevision(false);
    }
  }

  function handleResetQuiz() {
    setSession((prev) => ({
      ...prev,
      quizProgress: {
        answers: {},
        submitted: false,
        score: null,
      },
    }));
  }

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenSettings={() => setIsConnectOpen(true)}
        hasStudyPack={Boolean(session.pack)}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
        <NotesInputCard
          notesText={session.notesText}
          sourceFileName={session.sourceFileName}
          onChangeNotes={handleChangeNotes}
          onUseSampleNotes={handleUseSampleNotes}
          onMakeStudyPack={handleMakeStudyPack}
          onOpenConnect={() => setIsConnectOpen(true)}
          isAIConnected={aiConnected}
          aiBrainName={activeProvider.name}
          isGenerating={isGenerating}
        />

        {showChecklist && (
          <ProgressChecklist
            steps={steps}
            errorMessage={pipelineError}
            onOpenSettings={() => setIsConnectOpen(true)}
          />
        )}

        {session.pack && (
          <StudyPackResults
            pack={session.pack}
            flashcardRatings={session.flashcardRatings}
            quizProgress={session.quizProgress}
            isUpdatingRevision={isUpdatingRevision}
            onRateCard={handleRateCard}
            onResetFlashcards={handleResetFlashcards}
            onSelectQuizAnswer={handleSelectQuizAnswer}
            onSubmitQuiz={handleSubmitQuiz}
            onResetQuiz={handleResetQuiz}
          />
        )}
      </main>

      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>Study Buddy — Notes stay in your browser</span>
        <button
          type="button"
          onClick={() => setIsConnectOpen(true)}
          className="hover:text-slate-800 dark:hover:text-slate-200 underline underline-offset-2"
        >
          AI brain settings
        </button>
      </footer>

      <ConnectAIModal
        open={isConnectOpen}
        settings={aiSettings}
        geminiConfigured={geminiConfigured}
        onSaveSettings={handleSaveAISettings}
        onClose={() => setIsConnectOpen(false)}
      />
    </div>
  );
}
