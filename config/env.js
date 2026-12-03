import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export function getEnv() {
  const rawMongo = process.env.MONGO_URI?.trim();
  const mongoUri = rawMongo && rawMongo !== 'MY_MONGO_URI' ? rawMongo : '';

  const rawJwt = process.env.JWT_SECRET?.trim();
  const jwtSecret = rawJwt && rawJwt !== 'MY_JWT_SECRET' ? rawJwt : ephemeralJwtSecret;

  const rawAppUrl = process.env.APP_URL?.trim();
  const appUrl = rawAppUrl && rawAppUrl !== 'MY_APP_URL' ? rawAppUrl : '';

  return {
    port: Number(process.env.PORT) || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    mongoUri,
    jwtSecret,
    clientUrl: process.env.CLIENT_URL?.trim() || appUrl || '',
    adminEmail: process.env.ADMIN_EMAIL?.trim() || '',
    adminPassword: process.env.ADMIN_PASSWORD?.trim() || '',
  };
}
