import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractJsonFromText,
  normalizeFlashcards,
  normalizeQuiz,
  normalizeRevisionConcepts,
  normalizeSummary,
  normalizeTopics,
} from './jsonParser';

test('extractJsonFromText parses raw JSON, fenced JSON, and strips <think> blocks', () => {
  assert.deepEqual(extractJsonFromText('{"ok":true}'), { ok: true });
  assert.deepEqual(
    extractJsonFromText('Here is your result:\n```json\n{"count": 5}\n```\nHope this helps!'),
    { count: 5 }
  );
  assert.deepEqual(
    extractJsonFromText('<think>Thinking about {braces} first...</think>\n{"topics":["A"]}'),
    { topics: ['A'] }
  );
  assert.deepEqual(
    extractJsonFromText('Sure! [{"title":"A"}]'),
    [{ title: 'A' }]
  );
});

test('extractJsonFromText throws on broken or empty text', () => {
  assert.throws(() => extractJsonFromText(''));
  assert.throws(() => extractJsonFromText('Not JSON at all, just prose.'));
});

test('normalizeTopics enforces 3-10 topics with titles', () => {
  const topics = normalizeTopics({
    topics: [
      { title: 'Topic 1', explanation: 'Exp 1' },
      { title: 'Topic 2', explanation: 'Exp 2' },
      { title: 'Topic 3', explanation: 'Exp 3' },
      { title: 'Topic 4', explanation: 'Exp 4' },
      { title: 'Topic 5', explanation: 'Exp 5' },
    ],
  });
  assert.equal(topics.length, 5);
  assert.equal(topics[0].title, 'Topic 1');
});

test('normalizeSummary builds bullets and 100-word summary', () => {
  const summary = normalizeSummary({
    bullets: ['Point A', 'Point B'],
    hundredWordSummary: 'A clear summary paragraph.',
  });
  assert.deepEqual(summary.bullets, ['Point A', 'Point B']);
  assert.equal(summary.hundredWordSummary, 'A clear summary paragraph.');
});

test('normalizeFlashcards normalizes up to 15 cards', () => {
  const rawCards = Array.from({ length: 18 }, (_, i) => ({
    front: `Q${i + 1}`,
    back: `A${i + 1}`,
    topic: 'Memory',
  }));
  const cards = normalizeFlashcards({ flashcards: rawCards });
  assert.equal(cards.length, 15);
  assert.equal(cards[0].id, 'card-1');
});

test('normalizeQuiz handles invalid, letter, and text answers with 4 options', () => {
  const rawQuestions = Array.from({ length: 6 }, (_, i) => ({
    question: `Question ${i + 1}?`,
    options: ['First', 'Second', 'Third', 'Fourth'],
    correctIndex: i === 0 ? 99 : i === 2 ? 'C' : i === 3 ? 'Fourth' : 1,
    explanation: 'Because.',
    topic: 'Topic',
  }));
  const quiz = normalizeQuiz({ questions: rawQuestions });
  assert.equal(quiz.length, 6);
  assert.equal(quiz[0].correctIndex, 0);
  assert.equal(quiz[1].correctIndex, 1);
  assert.equal(quiz[2].correctIndex, 2);
  assert.equal(quiz[3].correctIndex, 3);
});

test('normalizeRevisionConcepts caps at 5 concepts', () => {
  const list = normalizeRevisionConcepts(
    {
      concepts: Array.from({ length: 7 }, (_, i) => ({
        concept: `C${i + 1}`,
        reason: 'Important',
        actionTip: 'Review',
      })),
    },
    true
  );
  assert.equal(list.length, 5);
  assert.equal(list[0].fromMistake, true);
});
