import type {
  Flashcard,
  QuizProgress,
  QuizQuestion,
  RevisionConcept,
  StudyPack,
  StudySummary,
  StudyTopic,
} from '../types/study';

export function formatTopicsText(topics: StudyTopic[]): string {
  const lines = ['KEY TOPICS', '==========', ''];
  topics.forEach((t, idx) => {
    lines.push(`${idx + 1}. ${t.title}`);
    if (t.explanation) lines.push(`   ${t.explanation}`);
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function formatSummaryText(summary: StudySummary): string {
  const lines = [
    'QUICK SUMMARY',
    '=============',
    '',
    'Key Takeaways:',
    ...summary.bullets.map((b) => `- ${b}`),
    '',
    '100-Word Version:',
    summary.hundredWordSummary,
  ];
  return lines.join('\n').trim();
}

export function formatFlashcardsText(flashcards: Flashcard[]): string {
  const lines = ['FLASHCARDS', '==========', ''];
  flashcards.forEach((card, idx) => {
    lines.push(`Card ${idx + 1} (${card.topic})`);
    lines.push(`Q: ${card.front}`);
    lines.push(`A: ${card.back}`);
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function formatQuizText(quiz: QuizQuestion[]): string {
  const letters = ['A', 'B', 'C', 'D'];
  const lines = ['PRACTICE QUIZ', '=============', ''];
  quiz.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q.question}`);
    q.options.forEach((opt, optIdx) => {
      lines.push(`   ${letters[optIdx]}. ${opt}`);
    });
    lines.push(`   Answer: ${letters[q.correctIndex]}. ${q.options[q.correctIndex]}`);
    lines.push(`   Why: ${q.explanation}`);
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function formatRevisionText(concepts: RevisionConcept[]): string {
  const lines = ['5 CONCEPTS TO REVISE FIRST', '==========================', ''];
  concepts.forEach((c, idx) => {
    lines.push(`${idx + 1}. ${c.concept}`);
    lines.push(`   Why: ${c.reason}`);
    lines.push(`   How to revise: ${c.actionTip}`);
    lines.push('');
  });
  return lines.join('\n').trim();
}

export function formatFullStudyPack(pack: StudyPack): string {
  return [
    `STUDY BUDDY PACK: ${pack.sourceTitle}`,
    `Created: ${new Date(pack.createdAt).toLocaleString()}`,
    '',
    formatTopicsText(pack.topics),
    '',
    formatSummaryText(pack.summary),
    '',
    formatFlashcardsText(pack.flashcards),
    '',
    formatQuizText(pack.quiz),
    '',
    formatRevisionText(pack.reviseFirst),
  ].join('\n');
}

export function buildMistakeFallbackRevision(
  quiz: QuizQuestion[],
  progress: QuizProgress,
  topics: StudyTopic[]
): RevisionConcept[] {
  const missed = quiz.filter((q) => {
    const chosen = progress.answers[q.id];
    return chosen !== undefined && chosen !== q.correctIndex;
  });

  const result: RevisionConcept[] = [];
  const seen = new Set<string>();

  for (const q of missed) {
    const key = q.topic.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      concept: q.topic || q.question,
      reason: `You missed this quiz question: "${q.question}"`,
      actionTip: q.explanation,
      fromMistake: true,
    });
    if (result.length >= 5) break;
  }

  // Pad up to 5 with remaining key topics if fewer than 5 unique mistakes
  for (const t of topics) {
    if (result.length >= 5) break;
    const key = t.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      concept: t.title,
      reason:
        missed.length === 0
          ? 'You aced the quiz! Keep this core topic fresh with a quick review.'
          : 'Core topic from your notes to reinforce alongside your missed questions.',
      actionTip: t.explanation || 'Summarize this idea in your own words without looking.',
      fromMistake: false,
    });
  }

  return result.slice(0, 5);
}
