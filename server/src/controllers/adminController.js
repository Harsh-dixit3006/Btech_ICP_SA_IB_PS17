import { z } from 'zod';
import { resolveDependencies } from '../generator/resolve.js';
import { Build } from '../models/Build.js';
import { Generation } from '../models/Generation.js';
import { Module } from '../models/Module.js';
import { User } from '../models/User.js';
import { buildPaginationMeta, parsePagination, sendError, sendSuccess } from '../utils/response.js';

export const adminCreateModuleSchema = z.object({
  key: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/, 'Module key must be lowercase alphanumeric'),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(500),
  dependsOn: z
    .array(z.string().trim().toLowerCase().min(1))
    .optional()
    .default([]),
  category: z.string().trim().optional().default('Custom'),
  order: z.number().int().optional().default(50),
  icon: z.string().trim().optional().default('Box'),
  isActive: z.boolean().optional().default(true),
  options: z.record(z.string(), z.any()).optional().default({}),
  envKeys: z.array(z.any()).optional().default([]),
  templates: z.array(z.string()).optional().default([]),
});

export const adminUpdateModuleSchema = adminCreateModuleSchema.partial();

export const adminUpdateUserSchema = z
  .object({
    role: z.enum(['USER', 'ADMIN']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.role !== undefined || data.isActive !== undefined, {
    message: 'Provide at least one field to update (role or isActive)',
  });

function validateModuleGraphChange(candidateModule, allModules) {
  const normalizedCatalogue = [];
  let replaced = false;
  for (const mod of allModules) {
    if (mod.key === candidateModule.key) {
      normalizedCatalogue.push({ ...candidateModule, isActive: true });
      replaced = true;
    } else {
      normalizedCatalogue.push({ ...mod, isActive: true });
    }
  }
  if (!replaced) {
    normalizedCatalogue.push({ ...candidateModule, isActive: true });
  }

  // Validate self/unknown/cyclic dependencies structurally regardless of active flag
  resolveDependencies([candidateModule.key], {}, normalizedCatalogue);
}

export async function listAllModules(_req, res, next) {
  try {
    const modules = await Module.find().sort({ order: 1, key: 1 }).lean();
    return sendSuccess(res, { modules }, 'All modules retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function createModule(req, res, next) {
  try {
    const data = req.validatedBody;
    const existing = await Module.findOne({ key: data.key });
    if (existing) {
      return sendError(res, 'DUPLICATE_MODULE', `Module "${data.key}" already exists`, 409);
    }

    const allModules = await Module.find().lean();
    validateModuleGraphChange(data, allModules);

    const created = await Module.create(data);
    return sendSuccess(res, { module: created }, 'Module created', 201);
  } catch (err) {
    return next(err);
  }
}

export async function updateModule(req, res, next) {
  try {
    const mod = await Module.findById(req.params.id);
    if (!mod) {
      return sendError(res, 'NOT_FOUND', 'Module not found', 404);
    }

    const updates = req.validatedBody;
    if (updates.key !== undefined && updates.key !== mod.key) {
      return sendError(res, 'IMMUTABLE_KEY', 'Module key cannot be changed after creation', 400);
    }

    const nextCandidate = {
      ...mod.toObject(),
      ...updates,
      key: mod.key,
    };

    if (updates.dependsOn !== undefined) {
      const allModules = await Module.find().lean();
      validateModuleGraphChange(nextCandidate, allModules);
    }

    for (const [k, v] of Object.entries(updates)) {
      if (v !== undefined && k !== 'key') {
        mod[k] = v;
      }
    }
    await mod.save();

    return sendSuccess(res, { module: mod }, 'Module updated');
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(req, res, next) {
  try {
    const pagination = parsePagination(req.query, 100, 200);

    const [users, total] = await Promise.all([
      User.find()
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      User.countDocuments(),
    ]);

    return sendSuccess(
      res,
      {
        users,
        pagination: buildPaginationMeta(pagination, total),
      },
      'Registered users retrieved'
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return sendError(res, 'NOT_FOUND', 'User not found', 404);
    }

    const updates = req.validatedBody;
    const isSelf = targetUser._id.toString() === req.user._id.toString();

    if (isSelf && updates.role !== undefined && updates.role !== 'ADMIN') {
      return sendError(res, 'FORBIDDEN', 'You cannot remove your own administrator role', 403);
    }
    if (isSelf && updates.isActive === false) {
      return sendError(res, 'FORBIDDEN', 'You cannot deactivate your own account', 403);
    }

    if (updates.role !== undefined) {
      targetUser.role = updates.role;
    }
    if (updates.isActive !== undefined) {
      targetUser.isActive = updates.isActive;
    }
    await targetUser.save();

    return sendSuccess(res, { user: targetUser.toSafeObject() }, 'User updated');
  } catch (err) {
    return next(err);
  }
}

export async function listGenerations(req, res, next) {
  try {
    const pagination = parsePagination(req.query, 100, 200);

    const [generations, total] = await Promise.all([
      Generation.find()
        .populate('ownerId', 'name email role')
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Generation.countDocuments(),
    ]);

    return sendSuccess(
      res,
      {
        generations,
        pagination: buildPaginationMeta(pagination, total),
      },
      'Generation history retrieved'
    );
  } catch (err) {
    return next(err);
  }
}

export async function getAdminStats(_req, res, next) {
  try {
    const [totalUsers, totalBuilds, totalGenerations, successfulGenerations, activeModules] =
      await Promise.all([
        User.countDocuments(),
        Build.countDocuments(),
        Generation.countDocuments(),
        Generation.countDocuments({ status: 'SUCCESS' }),
        Module.countDocuments({ isActive: true }),
      ]);

    return sendSuccess(
      res,
      {
        totalUsers,
        totalBuilds,
        totalGenerations,
        successfulGenerations,
        activeModules,
      },
      'Usage statistics retrieved'
    );
  } catch (err) {
    return next(err);
  }
}
