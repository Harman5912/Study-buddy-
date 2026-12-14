import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkStudyText, countWords } from './chunker';

test('countWords handles empty, whitespace, and multi-word strings', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t '), 0);
  assert.equal(countWords('one two   three\nfour'), 4);
});

test('chunkStudyText keeps short text in a single chunk', () => {
  const res = chunkStudyText('Short notes about photosynthesis.');
  assert.equal(res.chunks.length, 1);
  assert.equal(res.wasTruncated, false);
  assert.equal(res.wordCount, 4);
});

test('chunkStudyText splits long text cleanly at paragraph or sentence boundaries', () => {
  const para1 = 'First paragraph sentence. '.repeat(25).trim();
  const para2 = 'Second paragraph sentence. '.repeat(25).trim();
  const text = `${para1}\n\n${para2}`;

  const res = chunkStudyText(text, 700, 10000);
  assert.ok(res.chunks.length >= 2);
  assert.equal(res.wasTruncated, false);
  for (const chunk of res.chunks) {
    assert.ok(chunk.length <= 700);
    assert.ok(chunk.length > 0);
  }
});

test('chunkStudyText truncates gracefully when exceeding maxTotalChars', () => {
  const huge = 'word '.repeat(500);
  const res = chunkStudyText(huge, 400, 1000);
  assert.equal(res.wasTruncated, true);
  assert.ok(res.chunks.join(' ').length <= 1050);
});
