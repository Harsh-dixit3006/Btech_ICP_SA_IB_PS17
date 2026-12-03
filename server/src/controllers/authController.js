import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { clearAuthCookie, setAuthCookie } from '../middleware/auth.js';
import { sendError, sendSuccess } from '../utils/response.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

function signToken(user) {
  const { jwtSecret } = getEnv();
  return jwt.sign({ sub: user._id.toString(), role: user.role }, jwtSecret, {
    expiresIn: '7d',
  });
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.validatedBody;
    const existing = await User.findOne({ email });
    if (existing) {
      return sendError(res, 'EMAIL_EXISTS', 'An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'USER',
      isActive: true,
      lastLoginAt: new Date(),
    });

    const token = signToken(user);
    setAuthCookie(req, res, token);

    return sendSuccess(
      res,
      { token, user: user.toSafeObject() },
      'Account created successfully',
      201
    );
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.validatedBody;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return sendError(res, 'INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    if (!user.isActive) {
      return sendError(res, 'ACCOUNT_DISABLED', 'This account has been deactivated', 403);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return sendError(res, 'INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    setAuthCookie(req, res, token);

    return sendSuccess(res, { token, user: user.toSafeObject() }, 'Signed in successfully');
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res) {
  clearAuthCookie(req, res);
  return sendSuccess(res, {}, 'Signed out successfully');
}

export async function me(req, res) {
  return sendSuccess(res, { user: req.user.toSafeObject() }, 'Authenticated user profile');
}

export async function adminBootstrapStatus(_req, res, next) {
  try {
    const { adminEmail } = getEnv();
    if (adminEmail) {
      return sendSuccess(res, { canClaimAdmin: false, configuredViaEnv: true });
    }
    const adminCount = await User.countDocuments({ role: 'ADMIN' });
    return sendSuccess(res, { canClaimAdmin: adminCount === 0, configuredViaEnv: false });
  } catch (err) {
    return next(err);
  }
}

let bootstrapQueue = Promise.resolve();

export async function bootstrapAdmin(req, res, next) {
  const runBootstrap = async () => {
    const { adminEmail } = getEnv();
    if (adminEmail) {
      return sendError(
        res,
        'BOOTSTRAP_LOCKED',
        'Admin credentials are already managed by environment configuration',
        403
      );
    }

    const existingAdmin = await User.countDocuments({ role: 'ADMIN' });
    if (existingAdmin > 0) {
      return sendError(
        res,
        'BOOTSTRAP_LOCKED',
        'An administrator account has already been claimed',
        403
      );
    }

    const { name, email, password } = req.validatedBody;
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return sendError(res, 'EMAIL_EXISTS', 'An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({
      name,
      email,
      passwordHash,
      role: 'ADMIN',
      isActive: true,
      lastLoginAt: new Date(),
    });

    const token = signToken(admin);
    setAuthCookie(req, res, token);

    return sendSuccess(
      res,
      { token, user: admin.toSafeObject() },
      'Administrator account initialized',
      201
    );
  };

  try {
    const current = bootstrapQueue.then(runBootstrap, runBootstrap);
    bootstrapQueue = current.catch(() => {});
    return await current;
  } catch (err) {
    return next(err);
  }
}
