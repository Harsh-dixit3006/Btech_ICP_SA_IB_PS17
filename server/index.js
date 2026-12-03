import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { attachFallbackHandlers, createApp } from './src/app.js';
import { connectDB } from './src/config/db.js';
import { getEnv } from './src/config/env.js';
import { runSeeds } from './src/seeds/seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

async function startServer() {
  const { port, nodeEnv } = getEnv();

  await connectDB();
  await runSeeds();

  const app = createApp();

  if (nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: PROJECT_ROOT,
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(PROJECT_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  attachFallbackHandlers(app);

  app.listen(port, '0.0.0.0', () => {
    console.log(`ForgeCart server running on http://0.0.0.0:${port} (${nodeEnv})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ForgeCart server:', err);
  process.exit(1);
});
