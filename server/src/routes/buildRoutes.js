import { Router } from 'express';
import {
  createBuild,
  createBuildMiddlewareSchema,
  deleteBuild,
  duplicateBuild,
  getBuildById,
  listMyBuilds,
  resolvePreview,
  resolvePreviewMiddlewareSchema,
  resolveSavedBuild,
  resolveSavedBuildMiddlewareSchema,
  updateBuild,
  updateBuildMiddlewareSchema,
} from '../controllers/buildController.js';
import { protect } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validateRequest.js';

const router = Router();
const validateBuildId = validateObjectIdParam('id');

router.use(protect);

router.post('/resolve-preview', validateBody(resolvePreviewMiddlewareSchema), resolvePreview);
router.post('/', validateBody(createBuildMiddlewareSchema), createBuild);
router.get('/mine', listMyBuilds);
router.get('/:id', validateBuildId, getBuildById);
router.patch('/:id', validateBuildId, validateBody(updateBuildMiddlewareSchema), updateBuild);
router.delete('/:id', validateBuildId, deleteBuild);
router.post('/:id/duplicate', validateBuildId, duplicateBuild);
router.post(
  '/:id/resolve',
  validateBuildId,
  validateBody(resolveSavedBuildMiddlewareSchema),
  resolveSavedBuild
);

export default router;
