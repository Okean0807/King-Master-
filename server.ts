import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

const isProduction = process.env.NODE_ENV === 'production';

function resolvePort(): number {
  const portArgIdx = process.argv.indexOf('--port');
  if (portArgIdx !== -1 && process.argv[portArgIdx + 1]) {
    const parsed = Number(process.argv[portArgIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const envPort = Number(process.env.PORT);
  if (!isProduction) {
    if (Number.isFinite(envPort) && envPort > 0 && envPort !== 8080) {
      return envPort;
    }
    return 3000;
  }
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}

const PORT = resolvePort();

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/genie/session', async (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'Платный ключ GEMINI_API_KEY не настроен. Укажите его в Settings > Secrets для запуска мира Genie 4.',
      });
      return;
    }

    try {
      const { GoogleGenAI } = await import('@google/genai');
      const serverAi = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const interaction = await serverAi.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      });

      const tokenResp = await serverAi.interactions.authTokens.create(
        interaction.id,
        { api_version: 'v1beta' },
      );

      res.json({
        interactionId: interaction.id,
        authToken: tokenResp.auth_token,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Ошибка создания сессии Genie 4.';
      res.status(502).json({ error: message });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const viteMetaPath = path.resolve(process.cwd(), 'node_modules/.vite/deps/_metadata.json');
    const readLiveBrowserHash = (): string | null => {
      try {
        const raw = fs.readFileSync(viteMetaPath, 'utf-8');
        const parsed = JSON.parse(raw) as { browserHash?: unknown };
        return typeof parsed.browserHash === 'string' ? parsed.browserHash : null;
      } catch {
        return null;
      }
    };

    const vitePromise = import('vite').then(({ createServer }) =>
      createServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: disableHmr ? false : undefined,
          ws: disableHmr ? false : undefined,
          watch: disableHmr ? null : undefined,
        },
        appType: 'custom',
      }),
    );

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev server:', err);
      process.exit(1);
    });

    app.use(async (req, res, next) => {
      try {
        // Prevent Vite 504 Outdated Optimize Dep (which reverse proxies rewrite to HTML -> white screen)
        if (req.url.startsWith('/node_modules/.vite/deps/') && req.url.includes('?')) {
          const parsedUrl = new URL(req.url, 'http://localhost');
          const reqHash = parsedUrl.searchParams.get('v');
          if (reqHash) {
            const liveHash = readLiveBrowserHash();
            if (liveHash && reqHash !== liveHash) {
              parsedUrl.searchParams.set('v', liveHash);
              req.url = `${parsedUrl.pathname}${parsedUrl.search}`;
            } else if (!liveHash) {
              parsedUrl.searchParams.delete('v');
              req.url = `${parsedUrl.pathname}${parsedUrl.search}`;
            }
          }
          res.setHeader('Cache-Control', 'no-store');
        } else if (req.url.startsWith('/src/') || req.url === '/' || req.url.startsWith('/?')) {
          res.setHeader('Cache-Control', 'no-store');
        }
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });

    app.use(async (req, res, next) => {
      const hasFileExt = /\.[a-z0-9]+$/i.test(req.path);
      if (
        req.method !== 'GET' ||
        req.originalUrl.startsWith('/api/') ||
        req.originalUrl.startsWith('/src/') ||
        req.originalUrl.startsWith('/node_modules/') ||
        req.originalUrl.startsWith('/@') ||
        hasFileExt
      ) {
        next();
        return;
      }
      try {
        const vite = await vitePromise;
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({
          'Content-Type': 'text/html',
          'Cache-Control': 'no-store',
        }).end(html);
      } catch (err) {
        next(err);
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`King-Master server running on http://0.0.0.0:${PORT}`);
  });

  server.on('error', (err) => {
    console.error(`Failed to bind server on port ${PORT}:`, err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
