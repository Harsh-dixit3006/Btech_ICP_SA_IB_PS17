import { AppError, sendError } from '../utils/response.js';

export function notFoundHandler(req, res) {
  return sendError(res, 'NOT_FOUND', `Route not found: ${req.originalUrl}`, 404);
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.code, err.message, err.statusCode, err.details);
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return sendError(res, 'DUPLICATE_KEY', `A record with this ${field} already exists`, 409);
  }

  if (err?.name === 'ValidationError') {
    return sendError(res, 'VALIDATION_ERROR', err.message, 400);
  }

  if (err?.name === 'CastError') {
    return sendError(res, 'INVALID_ID', 'Invalid resource identifier', 400);
  }

  const statusCode = err.statusCode || 500;
  const message =
    process.env.NODE_ENV === 'production' && statusCode === 500
      ? 'Internal server error'
      : err.message || 'Internal server error';

  return sendError(res, err.code || 'INTERNAL_ERROR', message, statusCode);
}
