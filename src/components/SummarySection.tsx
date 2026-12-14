import type { StudySummary } from '../types/study';
import { countWords } from '../utils/chunker';
import { formatSummaryText } from '../utils/formatExport';
import { CopyDownloadBar } from './CopyDownloadBar';

interface SummarySectionProps {
  summary: StudySummary;
}

export function SummarySection({ summary }: SummarySectionProps) {
  const shortWordCount = countWords(summary.hundredWordSummary);

  return (
    <section
      id="section-summary"
      aria-labelledby="summary-heading"
      className="scroll-mt-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2
            id="summary-heading"
            className="text-xl font-bold text-slate-900 dark:text-slate-50"
          >
            02. Short summary
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Bullet takeaways <span aria-hidden="true">·</span>{' '}
            <span className="tabular-nums">{shortWordCount}</span>-word overview
          </p>
        </div>
        <CopyDownloadBar
          label="summary"
          content={formatSummaryText(summary)}
          fileName="study-buddy-summary.txt"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-3">
            Main takeaways
          </h3>
          <ul className="space-y-3">
            {summary.bullets.map((bullet, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 text-base leading-relaxed text-slate-800 dark:text-slate-200"
              >
                <span
                  aria-hidden="true"
                  className="mt-2.5 w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0"
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 self-start">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              100-word quick read
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {shortWordCount} words
            </span>
          </div>
          <p className="text-base leading-relaxed text-slate-800 dark:text-slate-200">
            {summary.hundredWordSummary}
          </p>
        </div>
      </div>
    </section>
  );
}
