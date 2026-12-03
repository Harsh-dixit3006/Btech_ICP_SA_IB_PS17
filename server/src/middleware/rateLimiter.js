import rateLimit from 'express-rate-limit';

const make = (windowMin, max, message) =>
  rateLimit({
    windowMs: windowMin * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

export const authLimiter = make(15, 10, 'Too many login attempts, try later');
export const generateLimiter = make(10, 15, 'Generation limit reached, slow down');