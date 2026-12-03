import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { sendError } from '../utils/response.js';

function parseCookieHeader(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies.fc_token) {
    return cookies.fc_token;
  }
  return null;
}

export async function protect(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return sendError(res, 'UNAUTHORIZED', 'Authentication required', 401);
    }

    const { jwtSecret } = getEnv();
    const decoded = jwt.verify(token, jwtSecret);
    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user || !user.isActive) {
      return sendError(res, 'UNAUTHORIZED', 'Account is inactive or not found', 401);
    }

    req.user = user;
    return next();
  } catch {
    return sendError(res, 'UNAUTHORIZED', 'Invalid or expired authentication token', 401);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return sendError(res, 'UNAUTHORIZED', 'Authentication required', 401);
  }
  if (req.user.role !== 'ADMIN') {
    return sendError(res, 'FORBIDDEN', 'Administrator privileges required', 403);
  }
  return next();
}

export function setAuthCookie(req, res, token) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAgeSec = 7 * 24 * 60 * 60;
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `fc_token=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `fc_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`
    );
  }
}

export function clearAuthCookie(req, res) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      'fc_token=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0'
    );
  } else {
    res.setHeader('Set-Cookie', 'fc_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  }
}
