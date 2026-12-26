import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  executeCode,
  getAvailableRuntimes,
  MAX_CODE_BYTES,
  MAX_STDIN_BYTES,
  MAX_TEST_CASES,
  SUPPORTED_LANGUAGES,
} from './server/executor.ts';
import { bundleReactPreview } from './server/bundler.ts';
import type { LanguageId, TestCase } from './src/shared/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple in-memory concurrency guard and per-IP rate limiter
let activeExecutions = 0;
const MAX_CONCURRENT_EXECUTIONS = 4;

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

// Periodically prune expired rate limit entries
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateBuckets.entries()) {
    if (now >= entry.resetAt) {
      rateBuckets.delete(key);
    }
  }
}, RATE_WINDOW_MS).unref();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '256kb' }));

  app.get('/privacy', (_req, res) => {
    res.redirect(302, '/privacy.html');
  });

  app.get('/api/runtimes', async (_req, res) => {
    try {
      const runtimes = await getAvailableRuntimes();
      res.json({ runtimes });
    } catch {
      res.status(500).json({ error: 'Unable to inspect installed language runtimes.' });
    }
  });

  app.post('/api/bundle-preview', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many preview compile requests. Please wait a moment.' });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object' || typeof body.code !== 'string') {
      res.status(400).json({ error: 'Invalid preview bundle payload.' });
      return;
    }

    if (Buffer.byteLength(body.code, 'utf8') > MAX_CODE_BYTES) {
      res.status(400).json({ error: 'Code exceeds the 64 KB size limit.' });
      return;
    }

    const loader = body.language === 'jsx' ? 'jsx' : 'tsx';

    try {
      const result = await bundleReactPreview(body.code, loader);
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to compile preview bundle.' });
    }
  });

  app.post('/api/execute', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many execution requests. Please wait a few seconds.' });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request payload.' });
      return;
    }

    const language = body.language;
    const code = body.code;
    const stdin = body.stdin;
    const rawTestCases = body.testCases;

    if (typeof language !== 'string' || !SUPPORTED_LANGUAGES.has(language as LanguageId)) {
      res.status(400).json({ error: 'Unsupported language requested.' });
      return;
    }

    if (typeof code !== 'string') {
      res.status(400).json({ error: 'Code must be a string.' });
      return;
    }

    if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
      res.status(400).json({ error: 'Code exceeds the 64 KB size limit.' });
      return;
    }

    if (stdin !== undefined && typeof stdin !== 'string') {
      res.status(400).json({ error: 'Standard input must be a string.' });
      return;
    }

    if (typeof stdin === 'string' && Buffer.byteLength(stdin, 'utf8') > MAX_STDIN_BYTES) {
      res.status(400).json({ error: 'Standard input exceeds the 32 KB size limit.' });
      return;
    }

    let validatedTestCases: TestCase[] | undefined;
    if (rawTestCases !== undefined) {
      if (!Array.isArray(rawTestCases)) {
        res.status(400).json({ error: 'Test cases must be an array.' });
        return;
      }
      if (rawTestCases.length > MAX_TEST_CASES) {
        res.status(400).json({ error: `A maximum of ${MAX_TEST_CASES} test cases can run at once.` });
        return;
      }
      validatedTestCases = [];
      for (let i = 0; i < rawTestCases.length; i += 1) {
        const item = rawTestCases[i] as Record<string, unknown> | null;
        if (
          !item ||
          typeof item !== 'object' ||
          typeof item.id !== 'string' ||
          typeof item.name !== 'string' ||
          typeof item.stdin !== 'string' ||
          typeof item.expectedOutput !== 'string'
        ) {
          res.status(400).json({ error: `Test case #${i + 1} has invalid fields.` });
          return;
        }
        if (
          Buffer.byteLength(item.stdin, 'utf8') > MAX_STDIN_BYTES ||
          Buffer.byteLength(item.expectedOutput, 'utf8') > MAX_STDIN_BYTES
        ) {
          res.status(400).json({ error: `Test case #${i + 1} input or expected output exceeds 32 KB.` });
          return;
        }
        validatedTestCases.push({
          id: item.id.slice(0, 64),
          name: item.name.slice(0, 120),
          stdin: item.stdin,
          expectedOutput: item.expectedOutput,
        });
      }
    }

    if (activeExecutions >= MAX_CONCURRENT_EXECUTIONS) {
      res.status(503).json({ error: 'Runner is busy with other executions. Try again shortly.' });
      return;
    }

    activeExecutions += 1;
    try {
      const result = await executeCode({
        language: language as LanguageId,
        code,
        stdin: typeof stdin === 'string' ? stdin : '',
        testCases: validatedTestCases,
      });
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Code execution failed unexpectedly on the runner.' });
    } finally {
      activeExecutions = Math.max(0, activeExecutions - 1);
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript; charset=utf-8').send(`
const sheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PocketCode listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
