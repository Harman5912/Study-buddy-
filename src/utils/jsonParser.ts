import type {
  Flashcard,
  QuizQuestion,
  RevisionConcept,
  StudySummary,
  StudyTopic,
} from '../types/study';

export function extractJsonFromText<T = unknown>(raw: string): T {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const trimmed = withoutThink || raw.trim();
  if (!trimmed) {
    throw new Error('The AI brain returned an empty response.');
  }

  // Strip markdown code fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    // Locate outermost object or array
    const firstObj = candidate.indexOf('{');
    const firstArr = candidate.indexOf('[');
    let start = -1;
    let end = -1;

    if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
      start = firstObj;
      end = candidate.lastIndexOf('}');
    } else if (firstArr !== -1) {
      start = firstArr;
      end = candidate.lastIndexOf(']');
    }

    if (start !== -1 && end > start) {
      const sliced = candidate.slice(start, end + 1);
      return JSON.parse(sliced) as T;
    }

    throw new Error('Response was not valid JSON.');
  }
}

export function normalizeTopics(data: unknown): StudyTopic[] {
  const obj = data as { topics?: unknown[] } | unknown[];
  const rawList = Array.isArray(obj) ? obj : Array.isArray(obj?.topics) ? obj.topics : [];
  const cleaned = rawList
    .map((item) => {
      if (typeof item === 'string') {
        return { title: item.trim(), explanation: '' };
      }
      const record = item as Record<string, unknown>;
      const title = String(record?.title ?? record?.topic ?? record?.name ?? '').trim();
      const explanation = String(
        record?.explanation ?? record?.description ?? record?.summary ?? ''
      ).trim();
      return { title, explanation };
    })
    .filter((t) => t.title.length > 0);

  if (cleaned.length < 3) {
    throw new Error('Could not find enough key topics in the response.');
  }
  return cleaned.slice(0, 10);
}

export function normalizeSummary(data: unknown): StudySummary {
  const record = (data ?? {}) as Record<string, unknown>;
  const rawBullets = Array.isArray(record.bullets)
    ? record.bullets
    : Array.isArray(record.bulletPoints)
      ? record.bulletPoints
      : [];
  const bullets = rawBullets
    .map((b) => String(b ?? '').trim())
    .filter((b) => b.length > 0)
    .slice(0, 10);

  const hundredWordSummary = String(
    record.hundredWordSummary ??
      record.shortSummary ??
      record.paragraph ??
      record.summary ??
      ''
  ).trim();

  if (bullets.length === 0 && !hundredWordSummary) {
    throw new Error('Could not read the summary from the response.');
  }

  return {
    bullets: bullets.length > 0 ? bullets : [hundredWordSummary],
    hundredWordSummary: hundredWordSummary || bullets.join(' '),
  };
}

export function normalizeFlashcards(data: unknown): Flashcard[] {
  const obj = data as { flashcards?: unknown[]; cards?: unknown[] } | unknown[];
  const rawList = Array.isArray(obj)
    ? obj
    : Array.isArray(obj?.flashcards)
      ? obj.flashcards
      : Array.isArray(obj?.cards)
        ? obj.cards
        : [];

  const cards = rawList
    .map((item, idx) => {
      const record = (item ?? {}) as Record<string, unknown>;
      const front = String(
        record.front ?? record.question ?? record.term ?? record.prompt ?? ''
      ).trim();
      const back = String(
        record.back ?? record.answer ?? record.definition ?? ''
      ).trim();
      const topic = String(record.topic ?? record.category ?? 'General').trim();
      return {
        id: `card-${idx + 1}`,
        front,
        back,
        topic: topic || 'General',
      };
    })
    .filter((c) => c.front.length > 0 && c.back.length > 0);

  if (cards.length < 5) {
    throw new Error('Could not create enough flashcards from the response.');
  }

  return cards.slice(0, 15);
}

export function normalizeQuiz(data: unknown): QuizQuestion[] {
  const obj = data as { questions?: unknown[]; quiz?: unknown[] } | unknown[];
  const rawList = Array.isArray(obj)
    ? obj
    : Array.isArray(obj?.questions)
      ? obj.questions
      : Array.isArray(obj?.quiz)
        ? obj.quiz
        : [];

  const questions: QuizQuestion[] = [];

  for (let i = 0; i < rawList.length; i++) {
    const record = (rawList[i] ?? {}) as Record<string, unknown>;
    const question = String(record.question ?? record.prompt ?? '').trim();
    const rawOptions = Array.isArray(record.options)
      ? record.options
      : Array.isArray(record.choices)
        ? record.choices
        : [];
    const optionsList = rawOptions
      .map((opt) => String(opt ?? '').trim())
      .filter((opt) => opt.length > 0);

    if (!question || optionsList.length < 4) continue;

    const rawAnswer = record.correctIndex ?? record.answerIndex ?? record.correctAnswer ?? 0;
    let correctIndex = Number(rawAnswer);
    if (typeof rawAnswer === 'string') {
      const cleaned = rawAnswer.trim().toUpperCase();
      const letterIdx = ['A', 'B', 'C', 'D'].indexOf(cleaned);
      if (letterIdx !== -1) {
        correctIndex = letterIdx;
      } else {
        const optionIdx = optionsList.findIndex(
          (opt) => opt.trim().toLowerCase() === rawAnswer.trim().toLowerCase()
        );
        if (optionIdx !== -1) {
          correctIndex = optionIdx;
        }
      }
    }
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      correctIndex = 0;
    }

    const explanation = String(
      record.explanation ?? record.reason ?? 'Reviewed from your study notes.'
    ).trim();
    const topic = String(record.topic ?? 'Key Concept').trim();

    questions.push({
      id: `q-${questions.length + 1}`,
      question,
      options: [optionsList[0], optionsList[1], optionsList[2], optionsList[3]],
      correctIndex,
      explanation,
      topic: topic || 'Key Concept',
    });
  }

  if (questions.length < 4) {
    throw new Error('Could not create enough quiz questions from the response.');
  }

  return questions.slice(0, 10);
}

export function normalizeRevisionConcepts(
  data: unknown,
  fromMistake: boolean = false
): RevisionConcept[] {
  const obj = data as { concepts?: unknown[]; reviseFirst?: unknown[] } | unknown[];
  const rawList = Array.isArray(obj)
    ? obj
    : Array.isArray(obj?.concepts)
      ? obj.concepts
      : Array.isArray(obj?.reviseFirst)
        ? obj.reviseFirst
        : [];

  const list = rawList
    .map((item) => {
      const record = (item ?? {}) as Record<string, unknown>;
      const concept = String(record.concept ?? record.title ?? record.topic ?? '').trim();
      const reason = String(record.reason ?? record.why ?? '').trim();
      const actionTip = String(
        record.actionTip ?? record.tip ?? record.howToStudy ?? 'Review this section in your notes and test yourself again.'
      ).trim();
      return {
        concept,
        reason: reason || 'Foundational idea from your notes.',
        actionTip,
        fromMistake,
      };
    })
    .filter((c) => c.concept.length > 0);

  if (list.length === 0) {
    throw new Error('Could not build the revision list from the response.');
  }

  return list.slice(0, 5);
}
