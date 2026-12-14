import { CheckCircle2, Loader2, RotateCcw, XCircle } from 'lucide-react';
import type { QuizProgress, QuizQuestion } from '../types/study';
import { formatQuizText } from '../utils/formatExport';
import { CopyDownloadBar } from './CopyDownloadBar';

interface QuizSectionProps {
  quiz: QuizQuestion[];
  progress: QuizProgress;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onSubmitQuiz: () => void;
  onResetQuiz: () => void;
  isUpdatingRevision: boolean;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function QuizSection({
  quiz,
  progress,
  onSelectAnswer,
  onSubmitQuiz,
  onResetQuiz,
  isUpdatingRevision,
}: QuizSectionProps) {
  const answeredCount = quiz.filter((q) => progress.answers[q.id] !== undefined).length;
  const allAnswered = answeredCount === quiz.length;

  return (
    <section
      id="section-quiz"
      aria-labelledby="quiz-heading"
      className="scroll-mt-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2
            id="quiz-heading"
            className="text-xl font-bold text-slate-900 dark:text-slate-50"
          >
            04. Practice quiz
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {progress.submitted && progress.score !== null ? (
              <>
                Final score:{' '}
                <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                  {progress.score} / {quiz.length}
                </strong>
              </>
            ) : (
              <>
                <span className="tabular-nums">{answeredCount}</span> of{' '}
                <span className="tabular-nums">{quiz.length}</span> answered
              </>
            )}
          </p>
        </div>

        <CopyDownloadBar
          label="quiz"
          content={formatQuizText(quiz)}
          fileName="study-buddy-quiz.txt"
        />
      </div>

      {/* Questions */}
      <ol className="mt-6 space-y-6">
        {quiz.map((q, qIdx) => {
          const picked = progress.answers[q.id];
          const isCorrect = progress.submitted && picked === q.correctIndex;
          const isWrong = progress.submitted && picked !== undefined && picked !== q.correctIndex;

          return (
            <li
              key={q.id}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>
                  Question <span className="tabular-nums">{qIdx + 1}</span>{' '}
                  <span aria-hidden="true">·</span> {q.topic}
                </span>
                {progress.submitted && (
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isCorrect
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Correct</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Incorrect</span>
                      </>
                    )}
                  </span>
                )}
              </div>

              <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug mb-4">
                {q.question}
              </p>

              <div className="space-y-2.5">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isRightOption = q.correctIndex === optIdx;

                  let buttonStyle =
                    'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700';

                  if (progress.submitted) {
                    if (isRightOption) {
                      buttonStyle =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 font-medium';
                    } else if (isPicked && !isRightOption) {
                      buttonStyle =
                        'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100';
                    } else {
                      buttonStyle =
                        'border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400';
                    }
                  } else if (isPicked) {
                    buttonStyle =
                      'border-indigo-600 dark:border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-950 dark:text-indigo-100 font-semibold';
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={progress.submitted}
                      onClick={() => onSelectAnswer(q.id, optIdx)}
                      aria-pressed={isPicked}
                      className={`w-full min-h-[46px] px-4 py-3 text-left text-base rounded-xl border flex items-start gap-3 transition-colors ${buttonStyle}`}
                    >
                      <span className="font-semibold text-sm mt-0.5 shrink-0 tabular-nums">
                        {OPTION_LETTERS[optIdx]}.
                      </span>
                      <span className="flex-1">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {progress.submitted && (
                <p
                  className={`mt-3.5 text-sm leading-relaxed ${
                    isWrong
                      ? 'text-rose-800 dark:text-rose-200'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <strong className="font-semibold">Answer:</strong> {q.explanation}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {/* Score & Action bar */}
      <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {progress.submitted && progress.score !== null ? (
          <>
            <div className="text-base text-slate-800 dark:text-slate-200">
              <span className="font-bold text-lg tabular-nums">
                You scored {progress.score} out of {quiz.length}
              </span>
              {isUpdatingRevision ? (
                <span className="ml-3 inline-flex items-center gap-1.5 text-sm text-indigo-600 dark:text-indigo-400">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Updating your revision list...</span>
                </span>
              ) : (
                <span className="block text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  Check "05. Concepts to revise first" below — it updated based on your answers.
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onResetQuiz}
              className="min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Retake quiz</span>
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {allAnswered
                ? 'All questions answered. Ready to see your score!'
                : 'Pick an answer for every question to get your score and update your revision list.'}
            </p>
            <button
              type="button"
              onClick={onSubmitQuiz}
              disabled={!allAnswered}
              className="min-h-[48px] px-6 py-3 text-base font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              Finish &amp; score quiz
            </button>
          </>
        )}
      </div>
    </section>
  );
}
