import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { getOrCreateUser, getUserProfile } from './src/db/users.ts';
import { getAllMCQs, insertMCQ, recordVote, getUserBookmarks } from './src/db/mcqs.ts';
import {
  arrangeBulkLinksWithAI,
  type ArrangeOrderMode,
} from './src/services/clickArrangerServer.ts';

// Guard against process crashes
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception in server process:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection in server process:', reason);
});

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Instant health check response for Cloud Run container probes
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'healthy', database: 'Cloud SQL PostgreSQL (Developer Edition)' });
  });

  // Fetch all MCQs from Cloud SQL
  app.get('/api/mcqs', async (_req, res) => {
    try {
      const list = await getAllMCQs();
      res.json(list);
    } catch (error: any) {
      console.error('Failed to fetch MCQs:', error);
      res.status(500).json({ error: error.message || 'Failed to fetch MCQs' });
    }
  });

  // User synchronization with Cloud SQL upon sign-in
  app.post('/api/users/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { email, name, handle } = req.body;
      const user = await getOrCreateUser(req.user!.uid, email || req.user!.email || '', name, handle);
      res.json(user);
    } catch (error: any) {
      console.error('Failed to sync user with SQL:', error);
      res.status(500).json({ error: error.message || 'Failed to sync user' });
    }
  });

  // Create MCQ route protected with Firebase Auth
  app.post('/api/mcqs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const mcq = await insertMCQ({
        ...req.body,
        authorUid: req.user!.uid,
      });
      res.status(201).json(mcq);
    } catch (error: any) {
      console.error('Failed to insert MCQ into SQL:', error);
      res.status(500).json({ error: error.message || 'Failed to insert MCQ' });
    }
  });

  // AI-powered bulk link extractor & arranger for Click Business App
  app.post('/api/click/arrange', async (req, res) => {
    try {
      const { rawText, orderMode, allowDuplicates } = req.body ?? {};
      if (typeof rawText !== 'string' || !rawText.trim()) {
        res.status(400).json({ error: 'Please paste text containing one or more links.' });
        return;
      }
      if (rawText.length > 50000) {
        res.status(400).json({ error: 'Pasted text is too large (max 50,000 characters).' });
        return;
      }

      const safeMode: ArrangeOrderMode =
        orderMode === 'paste-order' || orderMode === 'workflow' ? orderMode : 'smart';

      const result = await arrangeBulkLinksWithAI(
        rawText,
        safeMode,
        Boolean(allowDuplicates)
      );
      res.json(result);
    } catch (error: any) {
      console.error('Failed to arrange links with Gemini:', error);
      const status = Number(error?.status) || 500;
      let message = error?.message || 'Could not arrange links right now.';
      if (status === 403 || status === 401 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
        message = 'Gemini API key is invalid or unauthorized. Please check Settings > Secrets.';
      } else if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
        message = 'AI rate limit reached. Please try again in a moment or check Settings > Secrets.';
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  // Static distribution serving for production vs dynamic Vite middleware for dev
  const httpServer = http.createServer(app);
  const distPath = path.resolve('dist');
  const indexHtmlPath = path.join(distPath, 'index.html');
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd && fs.existsSync(indexHtmlPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtmlPath);
    });
  } else {
    // Dynamic import of Vite in development; attach HMR to the same HTTP server on port 3000
    // so WebSocket connections work through the proxy instead of failing on port 24678.
    const { createServer: createViteServer } = await import('vite');
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isHmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    if (isHmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(
          `export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function updateStyle(id, content) {
  let style = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (style) style.remove();
}
export function injectQuery(url) { return url; }
`
        );
      });
    }
    app.use(vite.middlewares);
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
