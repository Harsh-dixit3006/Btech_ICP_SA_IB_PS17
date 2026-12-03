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
