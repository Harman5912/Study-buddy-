import type {
  Flashcard,
  QuizProgress,
  QuizQuestion,
  RevisionConcept,
  StudyPack,
  StudyStepId,
  StudySummary,
  StudyTopic,
} from '../types/study';
import { callAI } from './aiClient';
import { chunkStudyText } from './chunker';
import { buildMistakeFallbackRevision } from './formatExport';
import {
  normalizeFlashcards,
  normalizeQuiz,
  normalizeRevisionConcepts,
  normalizeSummary,
  normalizeTopics,
} from './jsonParser';

const STRICT_GROUNDING_RULE =
  'Use ONLY the facts and ideas present in the supplied study material. Never invent outside facts, dates, or definitions.';

async function condenseChunksIfNeeded(
  rawText: string,
  onProgress?: (detail: string) => void
): Promise<{ condensedText: string; wordCount: number; chunkCount: number }> {
  const { chunks, wordCount } = chunkStudyText(rawText);
  if (chunks.length <= 1) {
    return {
      condensedText: chunks[0] ?? rawText.trim(),
      wordCount,
      chunkCount: chunks.length,
    };
  }

  // Cap chunk passes to keep browser runs fast and predictable
  const maxChunksToProcess = Math.min(chunks.length, 8);
  const summaries: string[] = [];

  for (let i = 0; i < maxChunksToProcess; i++) {
    onProgress?.(`Reading section ${i + 1} of ${maxChunksToProcess}...`);
    const digest = await callAI<string>({
      system: `You are a careful study note organizer. ${STRICT_GROUNDING_RULE}`,
      messages: [
        {
          role: 'user',
          content: `Extract all key facts, definitions, processes, and examples from this section (Part ${i + 1} of ${maxChunksToProcess}) as clear, concise notes. Do not omit important details.\n\nMATERIAL:\n${chunks[i]}`,
        },
      ],
      json: false,
    });
    summaries.push(`--- Section ${i + 1} ---\n${digest.trim()}`);
  }

  return {
    condensedText: summaries.join('\n\n'),
    wordCount,
    chunkCount: maxChunksToProcess,
  };
}

export interface PipelineCallbacks {
  onStepChange: (stepId: StudyStepId, status: 'running' | 'done' | 'error', detail?: string) => void;
}

export async function generateStudyPack(
  rawText: string,
  sourceTitle: string,
  callbacks: PipelineCallbacks
): Promise<StudyPack> {
  // Step 1: Read & list 5-10 key topics
  callbacks.onStepChange('topics', 'running', 'Reading your notes...');
  const { condensedText, wordCount, chunkCount } = await condenseChunksIfNeeded(
    rawText,
    (detail) => callbacks.onStepChange('topics', 'running', detail)
  );

  if (chunkCount > 1) {
    callbacks.onStepChange('topics', 'running', 'Listing the 5-10 key topics...');
  }

  const topics = await callAI<StudyTopic[]>({
    system: `You are a friendly tutor helping a student understand their notes. ${STRICT_GROUNDING_RULE} Return valid JSON only.`,
    messages: [
      {
        role: 'user',
        content: `Read the material below and list 5 to 10 key topics covered in it. Use plain, student-friendly English.
Return JSON in this exact shape:
{
  "topics": [
    { "title": "Short topic name", "explanation": "1-2 plain-English sentences explaining this topic based only on the material." }
  ]
}

MATERIAL:
${condensedText}`,
      },
    ],
    json: true,
    parse: normalizeTopics,
  });
  callbacks.onStepChange('topics', 'done', `${topics.length} key topics found`);

  // Step 2: Short summary (bullets + 100-word version)
  callbacks.onStepChange('summary', 'running', 'Writing bullets and a 100-word summary...');
  const summary = await callAI<StudySummary>({
    system: `You are a friendly tutor. ${STRICT_GROUNDING_RULE} Return valid JSON only.`,
    messages: [
      {
        role: 'user',
        content: `Create two summaries of the material below:
1. "bullets": 5 to 7 crisp bullet-point takeaways in plain English.
2. "hundredWordSummary": A single clear paragraph of about 100 words (90 to 115 words) that captures the whole material.

Return JSON in this exact shape:
{
  "bullets": ["...", "..."],
  "hundredWordSummary": "..."
}

MATERIAL:
${condensedText}`,
      },
    ],
    json: true,
    parse: normalizeSummary,
  });
  callbacks.onStepChange('summary', 'done', 'Summary ready');

  // Step 3: 15 flashcards
  callbacks.onStepChange('flashcards', 'running', 'Creating 15 flashcards...');
  const flashcards = await callAI<Flashcard[]>({
    system: `You are a friendly tutor making study flashcards. ${STRICT_GROUNDING_RULE} Return valid JSON only.`,
    messages: [
      {
        role: 'user',
        content: `Create exactly 15 flashcards covering the most important terms, ideas, and cause-and-effect relationships from the material below. Keep each front short like a clear question or prompt, and each back clear and direct (1-3 sentences).

Return JSON in this exact shape:
{
  "flashcards": [
    { "front": "Question or prompt", "back": "Clear answer from the material", "topic": "Related topic name" }
  ]
}

MATERIAL:
${condensedText}`,
      },
    ],
    json: true,
    parse: normalizeFlashcards,
  });
  callbacks.onStepChange('flashcards', 'done', `${flashcards.length} flashcards created`);

  // Step 4: 10-question multiple-choice quiz
  callbacks.onStepChange('quiz', 'running', 'Building a 10-question quiz...');
  const quiz = await callAI<QuizQuestion[]>({
    system: `You are a friendly tutor writing a practice quiz. ${STRICT_GROUNDING_RULE} Return valid JSON only.`,
    messages: [
      {
        role: 'user',
        content: `Create exactly 10 multiple-choice quiz questions based strictly on the material below. Each question must have 4 plausible options, a 0-based "correctIndex" (0, 1, 2, or 3), a one-line "explanation" telling the student why the answer is right, and a short "topic" name.

Return JSON in this exact shape:
{
  "questions": [
    {
      "question": "...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "One-line explanation grounded in the material.",
      "topic": "Short topic name"
    }
  ]
}

MATERIAL:
${condensedText}`,
      },
    ],
    json: true,
    parse: normalizeQuiz,
  });
  callbacks.onStepChange('quiz', 'done', `${quiz.length}-question quiz ready`);

  // Step 5: Initial 5 concepts to revise first (refined dynamically once the student finishes the quiz)
  callbacks.onStepChange('revise', 'running', 'Picking the 5 concepts to revise first...');
  const reviseFirst = await callAI<RevisionConcept[]>({
    system: `You are a supportive tutor helping a student prioritize what to study first. ${STRICT_GROUNDING_RULE} Return valid JSON only.`,
    messages: [
      {
        role: 'user',
        content: `Before the student takes the quiz, pick the 5 trickiest or most foundational concepts from the material that students should revise first. Once they finish the quiz, this list will also update from their mistakes.

Return JSON in this exact shape:
{
  "concepts": [
    {
      "concept": "Concept name",
      "reason": "Why this matters or is easy to mix up",
      "actionTip": "One simple tip for reviewing it"
    }
  ]
}

MATERIAL:
${condensedText}`,
      },
    ],
    json: true,
    parse: (parsed) => normalizeRevisionConcepts(parsed, false),
  });
  callbacks.onStepChange('revise', 'done', 'Revision plan ready');

  return {
    id: `pack-${Date.now()}`,
    createdAt: new Date().toISOString(),
    sourceTitle: sourceTitle.trim() || 'My Study Notes',
    wordCount,
    topics,
    summary,
    flashcards,
    quiz,
    reviseFirst,
    revisedFromQuiz: false,
  };
}

export async function generateRevisionFromQuizMistakes(
  pack: StudyPack,
  quizProgress: QuizProgress
): Promise<RevisionConcept[]> {
  const missed = pack.quiz.filter((q) => {
    const picked = quizProgress.answers[q.id];
    return picked !== undefined && picked !== q.correctIndex;
  });

  if (missed.length === 0) {
    return buildMistakeFallbackRevision(pack.quiz, quizProgress, pack.topics);
  }

  try {
    const mistakeSummary = missed
      .map((q) => {
        const pickedIdx = quizProgress.answers[q.id];
        return `- Topic: ${q.topic}\n  Question: ${q.question}\n  Student picked: ${q.options[pickedIdx]}\n  Right answer: ${q.options[q.correctIndex]}\n  Explanation: ${q.explanation}`;
      })
      .join('\n\n');

    const updated = await callAI<RevisionConcept[]>({
      system: `You are an encouraging tutor. ${STRICT_GROUNDING_RULE} Return valid JSON only.`,
      messages: [
        {
          role: 'user',
          content: `A student just finished their practice quiz and missed ${missed.length} question(s). Create a list of 5 concepts they should revise first, putting their quiz mistakes at the top, and filling remaining slots (if fewer than 5 mistakes) with foundational topics from their study pack.

QUIZ MISTAKES:
${mistakeSummary}

KEY TOPICS IN PACK:
${pack.topics.map((t) => `- ${t.title}: ${t.explanation}`).join('\n')}

Return JSON in this exact shape:
{
  "concepts": [
    {
      "concept": "Concept name",
      "reason": "Why to revise this first (mention the quiz question if missed)",
      "actionTip": "One practical study tip"
    }
  ]
}`,
        },
      ],
      json: true,
      parse: (parsed) => normalizeRevisionConcepts(parsed, true),
    });

    return updated;
  } catch {
    // Seamless deterministic fallback so quiz scoring never fails
    return buildMistakeFallbackRevision(pack.quiz, quizProgress, pack.topics);
  }
}
