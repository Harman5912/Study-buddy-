import { useState } from 'react';
import type {
  FlashcardRating,
  QuizProgress,
  StudyPack,
} from '../types/study';
import { formatFullStudyPack } from '../utils/formatExport';
import { CopyDownloadBar } from './CopyDownloadBar';
import { FlashcardsSection } from './FlashcardsSection';
import { QuizSection } from './QuizSection';
import { ReviseFirstSection } from './ReviseFirstSection';
import { SummarySection } from './SummarySection';
import { TopicsSection } from './TopicsSection';

interface StudyPackResultsProps {
  pack: StudyPack;
  flashcardRatings: Record<string, FlashcardRating>;
  quizProgress: QuizProgress;
  isUpdatingRevision: boolean;
  onRateCard: (cardId: string, rating: FlashcardRating) => void;
  onResetFlashcards: () => void;
  onSelectQuizAnswer: (questionId: string, optionIndex: number) => void;
  onSubmitQuiz: () => void;
  onResetQuiz: () => void;
}

type ViewTab = 'all' | 'topics' | 'summary' | 'flashcards' | 'quiz' | 'revise';

const TABS: Array<{ id: ViewTab; label: string }> = [
  { id: 'all', label: 'All parts' },
  { id: 'topics', label: 'Topics' },
  { id: 'summary', label: 'Summary' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'revise', label: 'Revise first' },
];

export function StudyPackResults({
  pack,
  flashcardRatings,
  quizProgress,
  isUpdatingRevision,
  onRateCard,
  onResetFlashcards,
  onSelectQuizAnswer,
  onSubmitQuiz,
  onResetQuiz,
}: StudyPackResultsProps) {
  const [activeTab, setActiveTab] = useState<ViewTab>('all');

  const show = (tab: ViewTab) => activeTab === 'all' || activeTab === tab;

  return (
    <div className="space-y-6">
      {/* Study Pack Overview Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 text-balance">
              {pack.sourceTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">{pack.topics.length}</span> topics{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="tabular-nums">{pack.flashcards.length}</span> flashcards{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="tabular-nums">{pack.quiz.length}</span> quiz questions{' '}
              <span aria-hidden="true">·</span> Saved in this browser
            </p>
          </div>

          <CopyDownloadBar
            label="entire study pack"
            content={formatFullStudyPack(pack)}
            fileName="study-buddy-pack.txt"
          />
        </div>

        {/* Section filter tabs */}
        <div
          role="tablist"
          aria-label="Filter study pack view"
          className="mt-5 flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-3.5 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {show('topics') && <TopicsSection topics={pack.topics} />}

      {show('summary') && <SummarySection summary={pack.summary} />}

      {show('flashcards') && (
        <FlashcardsSection
          flashcards={pack.flashcards}
          ratings={flashcardRatings}
          onRateCard={onRateCard}
          onResetRatings={onResetFlashcards}
        />
      )}

      {show('quiz') && (
        <QuizSection
          quiz={pack.quiz}
          progress={quizProgress}
          onSelectAnswer={onSelectQuizAnswer}
          onSubmitQuiz={onSubmitQuiz}
          onResetQuiz={onResetQuiz}
          isUpdatingRevision={isUpdatingRevision}
        />
      )}

      {show('revise') && (
        <ReviseFirstSection
          concepts={pack.reviseFirst}
          revisedFromQuiz={pack.revisedFromQuiz}
        />
      )}
    </div>
  );
}
