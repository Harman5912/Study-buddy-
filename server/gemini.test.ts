import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GEMINI_MODEL,
  hasConfiguredGeminiKey,
  isDeprecatedGeminiModel,
  normalizeGeminiModelId,
  toGeminiError,
} from './gemini.ts';

test('isDeprecatedGeminiModel blocks prohibited 1.5, 2.0, and gemini-pro models', () => {
  assert.equal(isDeprecatedGeminiModel('gemini-1.5-flash'), true);
  assert.equal(isDeprecatedGeminiModel('gemini-1.5-pro'), true);
  assert.equal(isDeprecatedGeminiModel('gemini-2.0-flash'), true);
  assert.equal(isDeprecatedGeminiModel('gemini-pro'), true);
  assert.equal(isDeprecatedGeminiModel('gemini-4-hydrogen'), false);
  assert.equal(isDeprecatedGeminiModel('gemini-3.1-flash-lite'), false);
});

test('normalizeGeminiModelId defaults empty or deprecated IDs to gemini-4-hydrogen', () => {
  assert.equal(normalizeGeminiModelId(''), DEFAULT_GEMINI_MODEL);
  assert.equal(normalizeGeminiModelId('gemini-1.5-flash'), DEFAULT_GEMINI_MODEL);
  assert.equal(normalizeGeminiModelId('models/gemini-4-hydrogen'), 'gemini-4-hydrogen');
});

test('hasConfiguredGeminiKey ignores missing or placeholder keys', () => {
  const prev = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    assert.equal(hasConfiguredGeminiKey(), false);
    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    assert.equal(hasConfiguredGeminiKey(), false);
    process.env.GEMINI_API_KEY = 'AIzaSyRealLookingTestKey';
    assert.equal(hasConfiguredGeminiKey(), true);
  } finally {
    if (prev === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prev;
  }
});

test('toGeminiError maps API key, quota, and model-not-found errors to HTTP statuses', () => {
  assert.equal(toGeminiError({ status: 403, message: 'PERMISSION_DENIED' }).status, 403);
  assert.equal(toGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }).status, 429);
  assert.equal(toGeminiError({ status: 404, message: 'NOT_FOUND' }).status, 404);
});
