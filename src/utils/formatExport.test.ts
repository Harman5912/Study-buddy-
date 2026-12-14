import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMistakeFallbackRevision,
  formatFlashcardsText,
  formatQuizText,
  formatSummaryText,
  formatTopicsText,
} from './formatExport';
import type { QuizQuestion, StudyTopic } from '../types/study';

test('export formatters render readable plain text for copy/download', () => {
  const topics: StudyTopic[] = [{ title: 'Memory', explanation: 'Encoding and retrieval' }];
  assert.match(formatTopicsText(topics), /1\. Memory/);

  const summaryText = formatSummaryText({
    bullets: ['First bullet'],
    hundredWordSummary: 'Short paragraph.',
  });
  assert.match(summaryText, /- First bullet/);
  assert.match(summaryText, /Short paragraph\./);

  const cardsText = formatFlashcardsText([
    { id: 'c1', front: 'What is encoding?', back: 'Converting input.', topic: 'Memory' },
  ]);
  assert.match(cardsText, /Q: What is encoding\?/);

  const quizText = formatQuizText([
    {
      id: 'q1',
      question: 'Which stage comes first?',
      options: ['Encoding', 'Retrieval', 'Sleep', 'Forgetting'],
      correctIndex: 0,
      explanation: 'Encoding turns info into memory.',
      topic: 'Stages',
    },
  ]);
  assert.match(quizText, /Answer: A\. Encoding/);
});

test('buildMistakeFallbackRevision prioritizes missed quiz topics first', () => {
  const quiz: QuizQuestion[] = [
    {
      id: 'q1',
      question: 'Q1',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      explanation: 'Exp1',
      topic: 'Interference',
    },
    {
      id: 'q2',
      question: 'Q2',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 1,
      explanation: 'Exp2',
      topic: 'Consolidation',
    },
  ];
  const topics: StudyTopic[] = [
    { title: 'Encoding', explanation: 'E1' },
    { title: 'Storage', explanation: 'E2' },
    { title: 'Retrieval', explanation: 'E3' },
    { title: 'Chunking', explanation: 'E4' },
  ];

  const concepts = buildMistakeFallbackRevision(
    quiz,
    { answers: { q1: 2, q2: 1 }, submitted: true, score: 1 },
    topics
  );

  assert.equal(concepts.length, 5);
  assert.equal(concepts[0].concept, 'Interference');
  assert.equal(concepts[0].fromMistake, true);
  assert.equal(concepts[1].fromMistake, false);
});
