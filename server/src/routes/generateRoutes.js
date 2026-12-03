import { Router } from 'express';
import {
  downloadGeneratedZip,
  generateProject,
  getGenerationById,
  listMyGenerations,
} from '../controllers/generateController.js';
import { generateRequestSchema } from '../generator/validate.js';
import { protect } from '../middleware/auth.js';
import { generateLimiter } from '../middleware/security.js';
import { validateBody, validateObjectIdParam } from '../middleware/validateRequest.js';

const router = Router();

router.post(
  '/generate',
  protect,
  generateLimiter,
  validateBody(generateRequestSchema),
  generateProject
);
router.get('/download/:token', protect, downloadGeneratedZip);
router.get('/generations/mine', protect, listMyGenerations);
router.get('/generations/:id', protect, validateObjectIdParam('id'), getGenerationById);

export default router;
