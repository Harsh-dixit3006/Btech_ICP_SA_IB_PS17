import { Build } from '../models/Build.js';
import { Module } from '../models/Module.js';
import { buildEnvExampleContent, buildReadmeContent } from '../generator/generate.js';
import {
  buildCreateSchema,
  buildUpdateSchema,
  resolveSavedBuildSchema,
  storeConfigSchema,
  validateStoreConfiguration,
} from '../generator/validate.js';
import { buildPaginationMeta, parsePagination, sendError, sendSuccess } from '../utils/response.js';

async function getCatalogueFromDb() {
  const mods = await Module.find().sort({ order: 1 }).lean();
  return mods.length > 0 ? mods : null;
}

export const createBuildMiddlewareSchema = buildCreateSchema;
export const updateBuildMiddlewareSchema = buildUpdateSchema;
export const resolvePreviewMiddlewareSchema = storeConfigSchema;
export const resolveSavedBuildMiddlewareSchema = resolveSavedBuildSchema;

export async function createBuild(req, res, next) {
  try {
    const data = req.validatedBody;
    const catalogue = await getCatalogueFromDb();
    const validation = validateStoreConfiguration(
      {
        store: data.store,
        modules: data.modules,
        options: data.options || {},
      },
      catalogue
    );

    if (!validation.valid) {
      return sendError(
        res,
        'VALIDATION_ERROR',
        validation.issues[0]?.message || 'Invalid store configuration',
        400,
        validation.issues
      );
    }

    const build = await Build.create({
      ownerId: req.user._id,
      name: data.name,
      store: validation.config.store,
      modules: validation.resolution.selectedModules,
      options: validation.config.options,
    });

    return sendSuccess(
      res,
      { build, resolution: validation.resolution },
      'Build configuration saved',
      201
    );
  } catch (err) {
    return next(err);
  }
}

export async function listMyBuilds(req, res, next) {
  try {
    const filter = { ownerId: req.user._id };
    const hasPagination = req.query?.page !== undefined || req.query?.limit !== undefined;
    if (!hasPagination) {
      const builds = await Build.find(filter).sort({ updatedAt: -1 }).lean();
      return sendSuccess(res, { builds, total: builds.length }, 'Saved builds retrieved');
    }

    const pagination = parsePagination(req.query, 25, 100);

    const [builds, total] = await Promise.all([
      Build.find(filter).sort({ updatedAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
      Build.countDocuments(filter),
    ]);

    return sendSuccess(
      res,
      {
        builds,
        total,
        pagination: buildPaginationMeta(pagination, total),
      },
      'Saved builds retrieved'
    );
  } catch (err) {
    return next(err);
  }
}

export async function getBuildById(req, res, next) {
  try {
    const build = await Build.findById(req.params.id).lean();
    if (!build) {
      return sendError(res, 'NOT_FOUND', 'Build configuration not found', 404);
    }
    if (build.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return sendError(res, 'FORBIDDEN', 'You do not have access to this build', 403);
    }
    return sendSuccess(res, { build }, 'Build configuration retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function updateBuild(req, res, next) {
  try {
    const build = await Build.findById(req.params.id);
    if (!build) {
      return sendError(res, 'NOT_FOUND', 'Build configuration not found', 404);
    }
    if (build.ownerId.toString() !== req.user._id.toString()) {
      return sendError(res, 'FORBIDDEN', 'You do not have permission to edit this build', 403);
    }

    const updates = req.validatedBody;
    const mergedStore = updates.store ? { ...build.store.toObject(), ...updates.store } : build.store.toObject();
    const mergedModules = updates.modules || build.modules;
    const mergedOptions = updates.options !== undefined ? updates.options : build.options;

    const catalogue = await getCatalogueFromDb();
    const validation = validateStoreConfiguration(
      {
        store: mergedStore,
        modules: mergedModules,
        options: mergedOptions,
      },
      catalogue
    );

    if (!validation.valid) {
      return sendError(
        res,
        'VALIDATION_ERROR',
        validation.issues[0]?.message || 'Invalid build update',
        400,
        validation.issues
      );
    }

    if (updates.name) build.name = updates.name;
    build.store = validation.config.store;
    build.modules = validation.resolution.selectedModules;
    build.options = validation.config.options;

    await build.save();

    return sendSuccess(res, { build, resolution: validation.resolution }, 'Build updated');
  } catch (err) {
    return next(err);
  }
}

export async function deleteBuild(req, res, next) {
  try {
    const build = await Build.findById(req.params.id);
    if (!build) {
      return sendError(res, 'NOT_FOUND', 'Build configuration not found', 404);
    }
    if (build.ownerId.toString() !== req.user._id.toString()) {
      return sendError(res, 'FORBIDDEN', 'You do not have permission to delete this build', 403);
    }

    await build.deleteOne();
    return sendSuccess(res, { id: req.params.id }, 'Build deleted');
  } catch (err) {
    return next(err);
  }
}

export async function duplicateBuild(req, res, next) {
  try {
    const source = await Build.findById(req.params.id).lean();
    if (!source) {
      return sendError(res, 'NOT_FOUND', 'Build configuration not found', 404);
    }
    if (source.ownerId.toString() !== req.user._id.toString()) {
      return sendError(res, 'FORBIDDEN', 'You do not have access to this build', 403);
    }

    const copy = await Build.create({
      ownerId: req.user._id,
      name: `${source.name} (Copy)`,
      store: {
        ...source.store,
        name: `${source.store.name} Copy`,
      },
      modules: source.modules,
      options: source.options,
    });

    return sendSuccess(res, { build: copy }, 'Build duplicated', 201);
  } catch (err) {
    return next(err);
  }
}

export async function resolveSavedBuild(req, res, next) {
  try {
    const build = await Build.findById(req.params.id).lean();
    if (!build) {
      return sendError(res, 'NOT_FOUND', 'Build configuration not found', 404);
    }
    if (build.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return sendError(res, 'FORBIDDEN', 'You do not have access to this build', 403);
    }

    const catalogue = await getCatalogueFromDb();
    const body = req.validatedBody || req.body || {};
    const modulesInput = Array.isArray(body.modules) ? body.modules : build.modules;
    const optionsInput = body.options !== undefined ? body.options : build.options || {};
    const storeConfig = { store: build.store, modules: modulesInput, options: optionsInput };

    const validation = validateStoreConfiguration(storeConfig, catalogue);
    if (!validation.valid) {
      return sendError(
        res,
        'VALIDATION_ERROR',
        validation.issues[0]?.message || 'Configuration validation failed',
        400,
        validation.issues
      );
    }

    const { config, resolution } = validation;

    return sendSuccess(
      res,
      {
        build,
        resolution,
        envPreview: buildEnvExampleContent(resolution, config),
        readmePreview: buildReadmeContent(config, resolution, catalogue),
      },
      'Dependencies resolved'
    );
  } catch (err) {
    return next(err);
  }
}

export async function resolvePreview(req, res, next) {
  try {
    const catalogue = await getCatalogueFromDb();
    const validation = validateStoreConfiguration(req.validatedBody || req.body, catalogue);
    if (!validation.valid) {
      return sendError(
        res,
        'VALIDATION_ERROR',
        validation.issues[0]?.message || 'Configuration validation failed',
        400,
        validation.issues
      );
    }

    const { config, resolution } = validation;
    return sendSuccess(
      res,
      {
        valid: true,
        resolution,
        envPreview: buildEnvExampleContent(resolution, config),
        readmePreview: buildReadmeContent(config, resolution, catalogue),
      },
      'Configuration validated and dependencies resolved'
    );
  } catch (err) {
    return next(err);
  }
}
