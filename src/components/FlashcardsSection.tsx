import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Flashcard, FlashcardRating } from '../types/study';
import { formatFlashcardsText } from '../utils/formatExport';
import { CopyDownloadBar } from './CopyDownloadBar';

interface FlashcardsSectionProps {
  flashcards: Flashcard[];
  ratings: Record<string, FlashcardRating>;
  onRateCard: (cardId: string, rating: FlashcardRating) => void;
  onResetRatings: () => void;
}

export function FlashcardsSection({
  flashcards,
  ratings,
  onRateCard,
  onResetRatings,
}: FlashcardsSectionProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'again'>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const knewCount = useMemo(
    () => flashcards.filter((c) => ratings[c.id] === 'knew').length,
    [flashcards, ratings]
  );
  const againCount = useMemo(
    () => flashcards.filter((c) => ratings[c.id] === 'again').length,
    [flashcards, ratings]
  );

  const deck = useMemo(() => {
    if (filterMode === 'again') {
      const subset = flashcards.filter((c) => ratings[c.id] === 'again');
      return subset.length > 0 ? subset : flashcards;
    }
    return flashcards;
  }, [flashcards, filterMode, ratings]);

  const safeIndex = Math.min(currentIndex, Math.max(0, deck.length - 1));
  const currentCard = deck[safeIndex];

  function goToIndex(next: number) {
    setIsFlipped(false);
    setCurrentIndex(Math.max(0, Math.min(next, deck.length - 1)));
  }

  function handleRate(rating: FlashcardRating) {
    if (!currentCard) return;
    onRateCard(currentCard.id, rating);
    if (safeIndex < deck.length - 1) {
      window.setTimeout(() => {
        setIsFlipped(false);
        setCurrentIndex((prev) => Math.min(prev + 1, deck.length - 1));
      }, 150);
    }
  }

  if (!currentCard) return null;

  const currentRating = ratings[currentCard.id];

  return (
    <section
      id="section-flashcards"
      aria-labelledby="flashcards-heading"
      className="scroll-mt-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2
            id="flashcards-heading"
            className="text-xl font-bold text-slate-900 dark:text-slate-50"
          >
            03. Flashcards
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{knewCount}</span> knew it{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="tabular-nums">{againCount}</span> to review again{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="tabular-nums">{flashcards.length}</span> total
          </p>
        </div>
        <CopyDownloadBar
          label="flashcards"
          content={formatFlashcardsText(flashcards)}
          fileName="study-buddy-flashcards.txt"
        />
      </div>

      {/* Filter segmented bar + reset */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setFilterMode('all');
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            className={`min-h-[38px] px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              filterMode === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All cards (<span className="tabular-nums">{flashcards.length}</span>)
          </button>
          <button
            type="button"
            onClick={() => {
              setFilterMode('again');
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            disabled={againCount === 0}
            className={`min-h-[38px] px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 ${
              filterMode === 'again'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Review again (<span className="tabular-nums">{againCount}</span>)
          </button>
        </div>

        {(knewCount > 0 || againCount > 0) && (
          <button
            type="button"
            onClick={() => {
              onResetRatings();
              setFilterMode('all');
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
            className="text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center gap-1.5 min-h-[40px] px-2"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset progress</span>
          </button>
        )}
      </div>

      {/* 3D Flip Card */}
      <div className="mt-5 perspective-1000">
        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          aria-pressed={isFlipped}
          aria-label={`Flashcard ${safeIndex + 1} of ${deck.length}. ${
            isFlipped ? 'Showing answer. Click to show question.' : 'Showing question. Click to flip.'
          }`}
          className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 rounded-2xl block"
        >
          <div
            className={`relative w-full min-h-[240px] sm:min-h-[260px] transition-transform duration-300 preserve-3d ${
              isFlipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* Front Face */}
            <div className="absolute inset-0 backface-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-6 sm:p-8 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>
                  Question <span aria-hidden="true">·</span> {currentCard.topic}
                </span>
                <span className="tabular-nums">
                  {safeIndex + 1} / {deck.length}
                </span>
              </div>

              <div className="my-auto py-4 text-center">
                <p className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 leading-snug text-balance">
                  {currentCard.front}
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {currentRating === 'knew'
                    ? 'Marked: I knew it'
                    : currentRating === 'again'
                      ? 'Marked: Again'
                      : 'Not marked yet'}
                </span>
                <span className="font-medium text-indigo-600 dark:text-indigo-400">
                  Tap card to flip
                </span>
              </div>
            </div>

            {/* Back Face */}
            <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 p-6 sm:p-8 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                <span>
                  Answer <span aria-hidden="true">·</span> {currentCard.topic}
                </span>
                <span className="tabular-nums">
                  {safeIndex + 1} / {deck.length}
                </span>
              </div>

              <div className="my-auto py-4 text-center">
                <p className="text-lg sm:text-xl font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                  {currentCard.back}
                </p>
              </div>

              <div className="flex items-center justify-end text-xs font-medium text-indigo-700 dark:text-indigo-300">
                <span>Tap card to see question</span>
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Controls: Prev/Next + I knew it / Again */}
      <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between sm:justify-start gap-2">
          <button
            type="button"
            onClick={() => goToIndex(safeIndex - 1)}
            disabled={safeIndex === 0}
            aria-label="Previous flashcard"
            className="min-h-[44px] px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            onClick={() => goToIndex(safeIndex + 1)}
            disabled={safeIndex >= deck.length - 1}
            aria-label="Next flashcard"
            className="min-h-[44px] px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleRate('again')}
            className={`min-h-[46px] px-5 py-2.5 text-sm font-semibold rounded-xl border inline-flex items-center justify-center gap-2 transition-colors ${
              currentRating === 'again'
                ? 'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-600 dark:bg-amber-900/50 dark:text-amber-100'
                : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50'
            }`}
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Again</span>
          </button>

          <button
            type="button"
            onClick={() => handleRate('knew')}
            className={`min-h-[46px] px-5 py-2.5 text-sm font-semibold rounded-xl border inline-flex items-center justify-center gap-2 transition-colors ${
              currentRating === 'knew'
                ? 'border-emerald-500 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-600'
                : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
            }`}
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>I knew it</span>
          </button>
        </div>
      </div>
    </section>
  );
}
