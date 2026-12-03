import { Router } from 'express';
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
import { authLimiter } from '../middleware/security.js';
import { validateBody } from '../middleware/validateRequest.js';

const router = Router();

router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/me', protect, me);
router.get('/admin-bootstrap-status', adminBootstrapStatus);
router.post('/bootstrap-admin', authLimiter, validateBody(registerSchema), bootstrapAdmin);

export default router;
