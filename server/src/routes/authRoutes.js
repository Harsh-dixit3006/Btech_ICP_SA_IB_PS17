import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  adminBootstrapStatus,
  bootstrapAdmin,
  login,
  loginSchema,
  logout,
  me,
  register,
  registerSchema,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validateRequest.js';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please try again shortly.',
    },
  },
});

const router = Router();

router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/me', protect, me);
router.get('/admin-bootstrap-status', adminBootstrapStatus);
router.post('/bootstrap-admin', authLimiter, validateBody(registerSchema), bootstrapAdmin);

export default router;
