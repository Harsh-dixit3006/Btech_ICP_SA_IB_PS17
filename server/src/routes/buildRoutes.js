import { Router } from 'express';
import {
  createBuild,
  createBuildMiddlewareSchema,
  deleteBuild,
  duplicateBuild,
  getBuildById,
  listMyBuilds,
  resolvePreview,
  resolveSavedBuild,
  updateBuild,
  updateBuildMiddlewareSchema,
} from '../controllers/buildController.js';
import { protect } from '../middleware/auth.js';
import { validateBody } from '../middleware/validateRequest.js';

const router = Router();

router.use(protect);

router.post('/resolve-preview', resolvePreview);
router.post('/', validateBody(createBuildMiddlewareSchema), createBuild);
router.get('/mine', listMyBuilds);
router.get('/:id', getBuildById);
router.patch('/:id', validateBody(updateBuildMiddlewareSchema), updateBuild);
router.delete('/:id', deleteBuild);
router.post('/:id/duplicate', duplicateBuild);
router.post('/:id/resolve', resolveSavedBuild);

export default router;
