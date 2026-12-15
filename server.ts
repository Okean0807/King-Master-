import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const isProduction = process.env.NODE_ENV === 'production';

function resolvePort(): number {
  for (let i = 0; i < process.argv.length; i += 1) {
    const arg = process.argv[i];
    if (arg === '--port' && process.argv[i + 1]) {
      const parsed = Number(process.argv[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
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

function resolveHost(): string {
  for (let i = 0; i < process.argv.length; i += 1) {
    const arg = process.argv[i];
    if (arg === '--host' && process.argv[i + 1]) return process.argv[i + 1];
    if (arg.startsWith('--host=')) return arg.slice('--host='.length);
  }
  return '0.0.0.0';
}

const PORT = resolvePort();
const HOST = resolveHost();

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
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

  let closeVite: (() => Promise<void>) | null = null;

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (
        (req.method !== 'GET' && req.method !== 'HEAD') ||
        req.originalUrl.startsWith('/api/')
      ) {
        next();
        return;
      }
      if (req.method === 'HEAD') {
        res.status(200).set({ 'Content-Type': 'text/html' }).end();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const disableHmr = process.env.DISABLE_HMR === 'true';

    const vitePromise = import('vite').then(({ createServer }) =>
      createServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: disableHmr ? false : { server: httpServer },
          ws: disableHmr ? false : undefined,
          watch: disableHmr ? null : undefined,
        },
        appType: 'custom',
      }),
    );

    vitePromise
      .then((vite) => {
        closeVite = () => vite.close();
      })
      .catch((err) => {
        console.error('Failed to initialize Vite dev server:', err);
        process.exit(1);
      });

    app.use((req, res, next) => {
      if (
        req.method === 'HEAD' &&
        (req.path === '/' || req.path === '/index.html')
      ) {
        res
          .status(200)
          .set({ 'Content-Type': 'text/html', 'Cache-Control': 'no-store' })
          .end();
        return;
      }
      next();
    });

    app.use(async (req, res, next) => {
      try {
        // Prevent Vite 504 Outdated Optimize Dep (which breaks React mount on reload when HMR is disabled)
        if (req.url.startsWith('/node_modules/.vite/deps/')) {
          const parsedUrl = new URL(req.url, 'http://localhost');
          if (parsedUrl.searchParams.has('v')) {
            parsedUrl.searchParams.delete('v');
            req.url = `${parsedUrl.pathname}${parsedUrl.search}`;
          }
          const origSetHeader = res.setHeader.bind(res);
          res.setHeader = ((name: string, value: number | string | readonly string[]) => {
            if (name.toLowerCase() === 'cache-control') {
              return origSetHeader(name, 'no-store');
            }
            return origSetHeader(name, value);
          }) as typeof res.setHeader;
          origSetHeader('Cache-Control', 'no-store');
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
        (req.method !== 'GET' && req.method !== 'HEAD') ||
        req.originalUrl.startsWith('/api/') ||
        req.originalUrl.startsWith('/src/') ||
        req.originalUrl.startsWith('/node_modules/') ||
        req.originalUrl.startsWith('/@') ||
        hasFileExt
      ) {
        next();
        return;
      }
      if (req.method === 'HEAD') {
        res
          .status(200)
          .set({ 'Content-Type': 'text/html', 'Cache-Control': 'no-store' })
          .end();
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

  httpServer.listen(PORT, HOST, () => {
    console.log(`King-Master server running on http://${HOST}:${PORT}`);
  });

  httpServer.on('error', (err) => {
    console.error(`Failed to bind server on ${HOST}:${PORT}:`, err);
    process.exit(1);
  });

  let shuttingDown = false;
  const shutdown = (): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceTimer = setTimeout(() => process.exit(0), 1500);
    forceTimer.unref();
    httpServer.close(() => {
      if (closeVite) {
        void closeVite().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
    httpServer.closeAllConnections?.();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
