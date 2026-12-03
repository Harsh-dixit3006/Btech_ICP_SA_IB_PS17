import { Module } from '../models/Module.js';
import { sendSuccess } from '../utils/response.js';

export async function listActiveModules(_req, res, next) {
  try {
    const modules = await Module.find({ isActive: true }).sort({ order: 1, key: 1 }).lean();
    return sendSuccess(res, { modules }, 'Active modules retrieved');
  } catch (err) {
    return next(err);
  }
}
