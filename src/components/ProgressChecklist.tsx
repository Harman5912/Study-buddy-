import { AlertCircle, CheckCircle2, ChevronDown, Circle, Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { StudyStepState } from '../types/study';

interface ProgressChecklistProps {
  steps: StudyStepState[];
  errorMessage: string | null;
  onOpenSettings?: () => void;
}

export function ProgressChecklist({
  steps,
  errorMessage,
  onOpenSettings,
}: ProgressChecklistProps) {
  const [expandedWhenDone, setExpandedWhenDone] = useState(false);
  const allDone = !errorMessage && steps.every((s) => s.status === 'done');

  if (allDone && !expandedWhenDone) {
    return (
      <section
        aria-label="Study pack progress"
        className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 px-5 py-3.5 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
          <CheckCircle2
            className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <span>Study pack ready — all 5 steps completed</span>
        </div>

        <button
          type="button"
          onClick={() => setExpandedWhenDone(true)}
          className="min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>Show steps</span>
          <ChevronDown className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Study pack progress"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
          {allDone ? 'Study pack steps completed' : 'Building your study pack'}
        </h2>
        {allDone && (
          <button
            type="button"
            onClick={() => setExpandedWhenDone(false)}
            className="min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Hide steps
          </button>
        )}
      </div>

      <ol className="space-y-3">
        {steps.map((step, idx) => (
          <li
            key={step.id}
            className={`flex items-start gap-3.5 p-3.5 rounded-xl border transition-colors ${
              step.status === 'running'
                ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30'
                : step.status === 'done'
                  ? 'border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : step.status === 'error'
                    ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {step.status === 'done' && (
                <CheckCircle2
                  className="w-5 h-5 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              )}
              {step.status === 'running' && (
                <Loader2
                  className="w-5 h-5 text-indigo-600 dark:text-indigo-400 animate-spin"
                  aria-hidden="true"
                />
              )}
              {step.status === 'error' && (
                <AlertCircle
                  className="w-5 h-5 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
              )}
              {step.status === 'pending' && (
                <Circle
                  className="w-5 h-5 text-slate-300 dark:text-slate-600"
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {idx + 1}. {step.label}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {step.status === 'done' && 'Done'}
                  {step.status === 'running' && 'Working...'}
                  {step.status === 'error' && 'Stopped'}
                  {step.status === 'pending' && 'Waiting'}
                </span>
              </div>
              {step.detail && (
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                  {step.detail}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[40px] px-4 py-2 text-sm font-semibold rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 whitespace-nowrap shrink-0"
            >
              Check AI settings
            </button>
          )}
        </div>
      )}
    </section>
  );
}
