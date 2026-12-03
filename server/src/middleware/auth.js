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

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractTokenWithSource(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies.fc_token) {
    return { token: cookies.fc_token, source: 'cookie' };
  }
  return { token: null, source: null };
}

export function extractToken(req) {
  return extractTokenWithSource(req).token;
}

export async function protect(req, res, next) {
  try {
    const { token, source } = extractTokenWithSource(req);
    if (!token) {
      return sendError(res, 'UNAUTHORIZED', 'Authentication required', 401);
    }

    if (source === 'cookie' && STATE_CHANGING_METHODS.has(req.method)) {
      const requestedWith = req.headers['x-requested-with'];
      if (!requestedWith) {
        return sendError(
          res,
          'CSRF_REQUIRED',
          'Missing X-Requested-With header for cookie-authenticated request',
          403
        );
      }
    }

    const { jwtSecret } = getEnv();
    const decoded = jwt.verify(token, jwtSecret);
    if (!decoded?.sub) {
      return sendError(res, 'UNAUTHORIZED', 'Invalid authentication token payload', 401);
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return sendError(res, 'UNAUTHORIZED', 'Account is inactive or not found', 401);
    }

    req.user = user;
    req.authSource = source;
    return next();
  } catch {
    return sendError(res, 'UNAUTHORIZED', 'Invalid or expired authentication token', 401);
  }
}

export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'UNAUTHORIZED', 'Authentication required', 401);
    }
    if (!allowedRoles.includes(req.user.role)) {
      const message =
        allowedRoles.length === 1 && allowedRoles[0] === 'ADMIN'
          ? 'Administrator privileges required'
          : 'Insufficient permissions for this resource';
      return sendError(res, 'FORBIDDEN', message, 403);
    }
    return next();
  };
}

export const requireAdmin = requireRoles('ADMIN');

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
