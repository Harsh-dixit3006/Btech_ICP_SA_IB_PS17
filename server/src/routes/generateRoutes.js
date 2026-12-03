import { Router } from 'express';
import {
  downloadGeneratedZip,
  generateProject,
  listMyGenerations,
} from '../controllers/generateController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.post('/generate', protect, generateProject);
router.get('/download/:token', protect, downloadGeneratedZip);
router.get('/generations/mine', protect, listMyGenerations);

export default router;
