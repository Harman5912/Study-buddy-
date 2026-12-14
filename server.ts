import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateWithGemini,
  hasConfiguredGeminiKey,
  listGeminiModels,
  streamWithGemini,
  toGeminiError,
  type ServerAIMessage,
} from './server/gemini.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const distDir = path.resolve(__dirname, 'dist');
const distIndex = path.join(distDir, 'index.html');

function isLoopbackTarget(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function getRequestGeminiKey(req: express.Request): string | undefined {
  const headerKey = req.header('x-gemini-api-key')?.trim();
  if (headerKey) return headerKey;
  const bodyKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
  return bodyKey || undefined;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: hasConfiguredGeminiKey(),
    });
  });

  app.get('/api/gemini/models', async (req, res) => {
    const models = await listGeminiModels(getRequestGeminiKey(req));
    res.json({ models });
  });

  app.post('/api/gemini/test', async (req, res) => {
    const started = Date.now();
    try {
      const model = typeof req.body?.model === 'string' ? req.body.model : undefined;
      const reply = await generateWithGemini({
        model,
        system: 'You are checking an API connection.',
        messages: [{ role: 'user', content: 'Reply with two words: Connection ready' }],
        json: false,
        quickTest: true,
        apiKey: getRequestGeminiKey(req),
      });
      res.json({
        ok: true,
        latencyMs: Date.now() - started,
        reply: reply.trim().slice(0, 60),
      });
    } catch (err) {
      const geminiErr = toGeminiError(err);
      res.status(geminiErr.status).json({ error: geminiErr.message });
    }
  });

  app.post('/api/gemini/generate', async (req, res) => {
    try {
      const model = typeof req.body?.model === 'string' ? req.body.model : undefined;
      const system = typeof req.body?.system === 'string' ? req.body.system : undefined;
      const json = Boolean(req.body?.json);
      const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];

      const messages: ServerAIMessage[] = rawMessages
        .filter(
          (m: unknown): m is ServerAIMessage =>
            Boolean(m) &&
            typeof (m as ServerAIMessage).content === 'string' &&
            ((m as ServerAIMessage).role === 'user' ||
              (m as ServerAIMessage).role === 'assistant')
        );

      if (messages.length === 0) {
        res.status(400).json({ error: 'Messages array is required.' });
        return;
      }

      const text = await generateWithGemini({
        model,
        system,
        messages,
        json,
        apiKey: getRequestGeminiKey(req),
      });
      res.json({ text });
    } catch (err) {
      const geminiErr = toGeminiError(err);
      res.status(geminiErr.status).json({ error: geminiErr.message });
    }
  });

  app.post('/api/gemini/stream', async (req, res) => {
    try {
      const model = typeof req.body?.model === 'string' ? req.body.model : undefined;
      const system = typeof req.body?.system === 'string' ? req.body.system : undefined;
      const json = Boolean(req.body?.json);
      const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];

      const messages: ServerAIMessage[] = rawMessages
        .filter(
          (m: unknown): m is ServerAIMessage =>
            Boolean(m) &&
            typeof (m as ServerAIMessage).content === 'string' &&
            ((m as ServerAIMessage).role === 'user' ||
              (m as ServerAIMessage).role === 'assistant')
        );

      if (messages.length === 0) {
        res.status(400).json({ error: 'Messages array is required.' });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const stream = await streamWithGemini({
        model,
        system,
        messages,
        json,
        apiKey: getRequestGeminiKey(req),
      });
      for await (const chunk of stream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }
      res.write('data: [DONE]\n\n');
      res.end();
    } catch (err) {
      const geminiErr = toGeminiError(err);
      if (!res.headersSent) {
        res.status(geminiErr.status).json({ error: geminiErr.message });
      } else {
        res.write(`data: ${JSON.stringify({ error: geminiErr.message })}\n\n`);
        res.end();
      }
    }
  });

  // Loopback-only bridge so local engines (Ollama, LM Studio, llama.cpp) work locally without manual CORS config
  app.post('/api/local-engine', async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const targetUrl = isLoopbackTarget(rawUrl);
    if (!targetUrl) {
      res.status(400).json({
        error: 'Only local loopback endpoints (localhost / 127.0.0.1) are supported here.',
      });
      return;
    }

    const method = req.body?.method === 'GET' ? 'GET' : 'POST';
    const incomingHeaders =
      req.body?.headers && typeof req.body.headers === 'object'
        ? (req.body.headers as Record<string, unknown>)
        : {};
    const forwardHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(incomingHeaders)) {
      if (typeof v === 'string') {
        forwardHeaders[k] = v;
      }
    }

    try {
      const upstream = await fetch(targetUrl.toString(), {
        method,
        headers: forwardHeaders,
        body:
          method === 'POST' && req.body?.body !== undefined
            ? typeof req.body.body === 'string'
              ? req.body.body
              : JSON.stringify(req.body.body)
            : undefined,
      });

      const contentType = upstream.headers.get('content-type') || 'application/json';
      const rawText = await upstream.text();
      res.status(upstream.status).setHeader('Content-Type', contentType).send(rawText);
    } catch {
      res.status(502).json({
        code: 'LOCAL_ENGINE_OFFLINE',
        error: 'Could not reach the local AI engine on this computer.',
      });
    }
  });

  const preferStaticProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' && fs.existsSync(distIndex));

  let viteMiddlewareAttached = false;
  if (!preferStaticProd) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      viteMiddlewareAttached = true;
    } catch (err) {
      if (!fs.existsSync(distIndex)) {
        throw err;
      }
    }
  }

  if (!viteMiddlewareAttached) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Study Buddy server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
