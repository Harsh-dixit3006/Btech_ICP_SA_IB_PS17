import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getEnv } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter, sanitizeRequest } from './middleware/security.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import buildRoutes from './routes/buildRoutes.js';
import generateRoutes from './routes/generateRoutes.js';
import moduleRoutes from './routes/moduleRoutes.js';
import { sendSuccess } from './utils/response.js';

export function createApp() {
  const app = express();
  const { clientUrl } = getEnv();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
      referrerPolicy: { policy: 'no-referrer' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (clientUrl && origin === clientUrl) return callback(null, true);
        if (
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:') ||
          origin.endsWith('.run.app')
        ) {
          return callback(null, true);
        }
        const corsErr = new Error('Origin not allowed by CORS');
        corsErr.statusCode = 403;
        corsErr.code = 'CORS_FORBIDDEN';
        return callback(corsErr);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use('/api/v1', apiLimiter, sanitizeRequest);

  app.get('/api/v1/health', (_req, res) => {
    return sendSuccess(res, { status: 'ok' }, 'ForgeCart API is running');
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/modules', moduleRoutes);
  app.use('/api/v1/builds', buildRoutes);
  app.use('/api/v1', generateRoutes);
  app.use('/api/v1/admin', adminRoutes);

  return app;
}

export function attachFallbackHandlers(app) {
  app.use('/api', notFoundHandler);
  app.use(errorHandler);
}
