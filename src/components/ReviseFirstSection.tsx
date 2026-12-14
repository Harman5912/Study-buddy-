import { AlertTriangle, BookmarkCheck } from 'lucide-react';
import type { RevisionConcept } from '../types/study';
import { formatRevisionText } from '../utils/formatExport';
import { CopyDownloadBar } from './CopyDownloadBar';

interface ReviseFirstSectionProps {
  concepts: RevisionConcept[];
  revisedFromQuiz?: boolean;
}

export function ReviseFirstSection({
  concepts,
  revisedFromQuiz,
}: ReviseFirstSectionProps) {
  return (
    <section
      id="section-revise"
      aria-labelledby="revise-heading"
      className="scroll-mt-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2
            id="revise-heading"
            className="text-xl font-bold text-slate-900 dark:text-slate-50"
          >
            05. 5 concepts to revise first
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {revisedFromQuiz
              ? 'Personalized from your quiz mistakes'
              : 'Top priorities to focus on first — updates automatically after you finish the quiz'}
          </p>
        </div>

        <CopyDownloadBar
          label="revision list"
          content={formatRevisionText(concepts)}
          fileName="study-buddy-revise-first.txt"
        />
      </div>

      <ol className="mt-5 space-y-3.5">
        {concepts.map((item, idx) => (
          <li
            key={`${idx}-${item.concept}`}
            className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                <span className="text-indigo-600 dark:text-indigo-400 mr-2 tabular-nums">
                  {idx + 1}.
                </span>{' '}
                {item.concept}
              </h3>

              {item.fromMistake ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>From quiz mistake</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Core concept</span>
                </span>
              )}
            </div>

            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {item.reason}
            </p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                How to revise:
              </strong>{' '}
              {item.actionTip}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
