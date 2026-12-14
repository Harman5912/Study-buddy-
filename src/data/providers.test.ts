import test from 'node:test';
import assert from 'node:assert/strict';
import providersRaw from './providers.json';
import type { ProviderConfig } from '../types/study';

const EXPECTED_NAMES = [
  'Google Gemini',
  'OpenAI',
  'Anthropic',
  'OpenRouter',
  'Groq',
  'Together AI',
  'Fireworks AI',
  'Mistral AI',
  'DeepSeek',
  'xAI',
  'Cohere',
  'Perplexity',
  'Hugging Face',
  'DeepInfra',
  'Cerebras',
  'SambaNova',
  'NVIDIA NIM',
  'Azure OpenAI',
  'Amazon Bedrock',
  'Google Vertex AI',
  'Cloudflare Workers AI',
  'Replicate',
  'Novita AI',
  'Hyperbolic',
  'Nebius AI Studio',
  'Moonshot (Kimi)',
  'Alibaba Qwen (DashScope)',
  'Zhipu / Z.ai (GLM)',
  'MiniMax',
  'Baidu Qianfan',
  'Tencent Hunyuan',
  'Volcengine (Doubao)',
  'SiliconFlow',
  'AI21 Labs',
  'Reka',
  'GitHub Models',
  'Vercel AI Gateway',
  'Portkey',
  'Helicone',
  'Featherless AI',
  'Parasail',
  'Chutes',
  'Scaleway',
  'OVHcloud AI Endpoints',
  'IBM watsonx',
  'Oracle OCI Generative AI',
  'Databricks',
  'Snowflake Cortex',
  'Ollama (local)',
  'LM Studio (local)',
  'Custom OpenAI-compatible endpoint',
];

test('providers.json contains all 50 named providers plus 51st custom endpoint in exact order', () => {
  const providers = providersRaw as ProviderConfig[];
  assert.equal(providers.length, 51);
  assert.equal(providers[0].id, 'google-gemini');

  providers.forEach((p, idx) => {
    assert.equal(p.order, idx + 1);
    assert.equal(p.name, EXPECTED_NAMES[idx]);
    assert.ok(['gemini', 'openai-compatible', 'anthropic', 'other'].includes(p.apiStyle));
    assert.ok(Array.isArray(p.fallbackModels));
    assert.ok(p.fallbackModels.length > 0 && p.fallbackModels.length <= 50);
    assert.ok(Array.isArray(p.extraFields));
  });
});
