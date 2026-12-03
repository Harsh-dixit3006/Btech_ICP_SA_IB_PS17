import { Router } from 'express';
import {
  adminCreateModuleSchema,
  adminUpdateModuleSchema,
  createModule,
  getAdminStats,
  listAllModules,
  listGenerations,
  listUsers,
  updateModule,
} from '../controllers/adminController.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validateRequest.js';

const router = Router();

router.use(protect, requireAdmin);

router.get('/modules', listAllModules);
router.post('/modules', validateBody(adminCreateModuleSchema), createModule);
router.patch('/modules/:id', validateBody(adminUpdateModuleSchema), updateModule);
router.get('/users', listUsers);
router.get('/generations', listGenerations);
router.get('/stats', getAdminStats);

export default router;
