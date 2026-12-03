import mongoose from 'mongoose';
import { sendError } from '../utils/response.js';

export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return sendError(
        res,
        'VALIDATION_ERROR',
        issues[0]?.message || 'Invalid request payload',
        400,
        issues
      );
    }
    req.validatedBody = parsed.data;
    return next();
  };
}

export function validateQuery(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return sendError(
        res,
        'VALIDATION_ERROR',
        issues[0]?.message || 'Invalid query parameters',
        400,
        issues
      );
    }
    req.validatedQuery = parsed.data;
    return next();
  };
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, res, next) => {
    const value = req.params?.[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      return sendError(res, 'INVALID_ID', 'Invalid resource identifier', 400);
    }
    return next();
  };
}
