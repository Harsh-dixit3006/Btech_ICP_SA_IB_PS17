import { Router } from 'express';
import {
  adminCreateModuleSchema,
  adminUpdateModuleSchema,
  adminUpdateUserSchema,
  createModule,
  getAdminStats,
  listAllModules,
  listGenerations,
  listUsers,
  updateModule,
  updateUser,
} from '../controllers/adminController.js';
import { protect, requireAdmin } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validateRequest.js';

const router = Router();
const validateResourceId = validateObjectIdParam('id');

router.use(protect, requireAdmin);

router.get('/modules', listAllModules);
router.post('/modules', validateBody(adminCreateModuleSchema), createModule);
router.patch('/modules/:id', validateResourceId, validateBody(adminUpdateModuleSchema), updateModule);
router.get('/users', listUsers);
router.patch('/users/:id', validateResourceId, validateBody(adminUpdateUserSchema), updateUser);
router.get('/generations', listGenerations);
router.get('/stats', getAdminStats);

export default router;
