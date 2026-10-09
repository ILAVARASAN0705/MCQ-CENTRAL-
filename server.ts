import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { getOrCreateUser, getUserProfile } from './src/db/users.ts';
import { getAllMCQs, insertMCQ, recordVote, getUserBookmarks } from './src/db/mcqs.ts';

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

  // Static distribution serving for production vs dynamic Vite middleware for dev
  const distPath = path.resolve('dist');
  const indexHtmlPath = path.join(distPath, 'index.html');
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(indexHtmlPath);

  if (isProd && fs.existsSync(indexHtmlPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtmlPath);
    });
  } else {
    // Dynamic import of Vite only in development to keep production bundle ultralight
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
