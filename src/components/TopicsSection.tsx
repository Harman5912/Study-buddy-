import type { StudyTopic } from '../types/study';
import { formatTopicsText } from '../utils/formatExport';
import { CopyDownloadBar } from './CopyDownloadBar';

interface TopicsSectionProps {
  topics: StudyTopic[];
}

export function TopicsSection({ topics }: TopicsSectionProps) {
  return (
    <section
      id="section-topics"
      aria-labelledby="topics-heading"
      className="scroll-mt-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2
            id="topics-heading"
            className="text-xl font-bold text-slate-900 dark:text-slate-50"
          >
            01. Key topics
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{topics.length}</span> core ideas found in your material
          </p>
        </div>
        <CopyDownloadBar
          label="key topics"
          content={formatTopicsText(topics)}
          fileName="study-buddy-topics.txt"
        />
      </div>

      <ol className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        {topics.map((topic, idx) => (
          <li
            key={`${idx}-${topic.title}`}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50"
          >
            <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
              <span className="text-indigo-600 dark:text-indigo-400 mr-2 tabular-nums">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              {topic.title}
            </div>
            {topic.explanation && (
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {topic.explanation}
              </p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
