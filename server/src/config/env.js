import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
let warnedEphemeralJwt = false;

function parsePort(rawPort) {
  if (rawPort === undefined || rawPort === null || String(rawPort).trim() === '') {
    return 3000;
  }
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT value "${rawPort}". Expected an integer between 1 and 65535.`);
  }
  return port;
}

export function getEnv() {
  const nodeEnv = process.env.NODE_ENV?.trim() || 'development';
  const isProduction = nodeEnv === 'production';

  const rawMongo = process.env.MONGO_URI?.trim();
  const mongoUri = rawMongo && rawMongo !== 'MY_MONGO_URI' ? rawMongo : '';

  const rawJwt = process.env.JWT_SECRET?.trim();
  const hasJwtSecret = Boolean(rawJwt && rawJwt !== 'MY_JWT_SECRET');

  if (isProduction && !hasJwtSecret) {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }

  if (isProduction && rawJwt.length < 32) {
    console.warn('Warning: JWT_SECRET in production should be at least 32 characters long.');
  }

  if (!hasJwtSecret && !warnedEphemeralJwt && nodeEnv !== 'test') {
    warnedEphemeralJwt = true;
    console.warn(
      'JWT_SECRET is not set. Using an ephemeral in-memory signing key (sessions will reset on server restart).'
    );
  }

  const jwtSecret = hasJwtSecret ? rawJwt : ephemeralJwtSecret;

  const rawAppUrl = process.env.APP_URL?.trim();
  const appUrl = rawAppUrl && rawAppUrl !== 'MY_APP_URL' ? rawAppUrl : '';

  return {
    port: parsePort(process.env.PORT),
    nodeEnv,
    mongoUri,
    jwtSecret,
    clientUrl: process.env.CLIENT_URL?.trim() || appUrl || '',
    adminEmail: process.env.ADMIN_EMAIL?.trim() || '',
    adminPassword: process.env.ADMIN_PASSWORD?.trim() || '',
    allowMemoryDb: process.env.ALLOW_MEMORY_DB?.trim().toLowerCase() === 'true',
  };
}
