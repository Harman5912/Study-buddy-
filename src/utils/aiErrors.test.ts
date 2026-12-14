import test from 'node:test';
import assert from 'node:assert/strict';
import providersRaw from '../data/providers.json';
import type { ProviderConfig } from '../types/study';
import {
  classifyAIError,
  isLoopbackUrl,
  resolveProviderBaseUrl,
  validateProviderBeforeCall,
} from './aiErrors';

const providers = providersRaw as ProviderConfig[];
const getProvider = (id: string) => providers.find((p) => p.id === id)!;

test('isLoopbackUrl matches localhost and loopback IPs only', () => {
  assert.equal(isLoopbackUrl('http://localhost:11434/v1/chat/completions'), true);
  assert.equal(isLoopbackUrl('http://127.0.0.1:1234/v1/models'), true);
  assert.equal(isLoopbackUrl('http://[::1]:11434/v1'), true);
  assert.equal(isLoopbackUrl('https://api.openai.com/v1'), false);
  assert.equal(isLoopbackUrl('not-a-url'), false);
});

test('resolveProviderBaseUrl substitutes template extraFields and respects override', () => {
  const azure = getProvider('azure-openai');
  const url = resolveProviderBaseUrl(azure, {
    extraFields: { resource: 'my-uni', deployment: 'gpt-4o-mini' },
  });
  assert.equal(url, 'https://my-uni.openai.azure.com/openai/deployments/gpt-4o-mini');

  const override = resolveProviderBaseUrl(azure, {
    baseUrlOverride: 'https://proxy.example.com/v1/',
  });
  assert.equal(override, 'https://proxy.example.com/v1');
});

test('validateProviderBeforeCall skips browser key for serverManaged and local providers', () => {
  const gemini = getProvider('google-gemini');
  assert.equal(
    validateProviderBeforeCall(gemini, { apiKey: '', selectedModel: 'gemini-4-hydrogen' }),
    null
  );

  const openai = getProvider('openai');
  assert.match(
    validateProviderBeforeCall(openai, { apiKey: '', selectedModel: 'gpt-4o-mini' }) ?? '',
    /key/i
  );
  assert.equal(
    validateProviderBeforeCall(openai, { apiKey: 'sk-abc', selectedModel: 'gpt-4o-mini' }),
    null
  );

  const ollama = getProvider('ollama');
  assert.equal(
    validateProviderBeforeCall(ollama, { apiKey: '', selectedModel: 'llama3.2' }),
    null
  );
});

test('classifyAIError gives plain-English guidance for bad key, credit, model, offline, and CORS', () => {
  const openai = getProvider('openai');
  assert.match(classifyAIError({ provider: openai, status: 401 }), /key didn't work/i);
  assert.match(classifyAIError({ provider: openai, status: 402 }), /no credit/i);
  assert.match(classifyAIError({ provider: openai, status: 404 }), /model wasn't found/i);
  assert.match(classifyAIError({ provider: openai, isOffline: true }), /offline/i);
  assert.match(
    classifyAIError({ provider: openai, isNetworkOrCors: true }),
    /Google Gemini or OpenRouter/i
  );
});
