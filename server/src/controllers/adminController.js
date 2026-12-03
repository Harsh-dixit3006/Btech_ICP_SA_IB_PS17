import { z } from 'zod';
import { Build } from '../models/Build.js';
import { Generation } from '../models/Generation.js';
import { Module } from '../models/Module.js';
import { User } from '../models/User.js';
import { sendError, sendSuccess } from '../utils/response.js';

export const adminCreateModuleSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/, 'Module key must be lowercase alphanumeric'),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(500),
  dependsOn: z.array(z.string().trim()).optional().default([]),
  category: z.string().trim().optional().default('Custom'),
  order: z.number().int().optional().default(50),
  icon: z.string().trim().optional().default('Box'),
  isActive: z.boolean().optional().default(true),
  options: z.record(z.string(), z.any()).optional().default({}),
  envKeys: z.array(z.any()).optional().default([]),
  templates: z.array(z.string()).optional().default([]),
});

export const adminUpdateModuleSchema = adminCreateModuleSchema.partial();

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
    for (const [k, v] of Object.entries(updates)) {
      if (v !== undefined) {
        mod[k] = v;
      }
    }
    await mod.save();

    return sendSuccess(res, { module: mod }, 'Module updated');
  } catch (err) {
    return next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
    return sendSuccess(res, { users }, 'Registered users retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function listGenerations(_req, res, next) {
  try {
    const generations = await Generation.find()
      .populate('ownerId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, { generations }, 'Generation history retrieved');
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
