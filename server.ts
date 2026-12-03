import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { initDatabase } from './server/db/database.ts';
import authRoutes from './server/routes/authRoutes.ts';
import masterRoutes from './server/routes/masterRoutes.ts';
import rosterRoutes from './server/routes/rosterRoutes.ts';
import academicRoutes from './server/routes/academicRoutes.ts';
import aiRoutes from './server/routes/aiRoutes.ts';

async function startServer() {
  initDatabase();

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'smart-academic-ai' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/master', masterRoutes);
  app.use('/api/roster', rosterRoutes);
  app.use('/api/academic', academicRoutes);
  app.use('/api/ai', aiRoutes);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Academic AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
