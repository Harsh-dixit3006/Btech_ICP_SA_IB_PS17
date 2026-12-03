import { Router } from 'express';
import { listActiveModules } from '../controllers/moduleController.js';

const router = Router();
router.get('/', listActiveModules);

export default router;
