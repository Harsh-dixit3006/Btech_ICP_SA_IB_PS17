import fs from 'fs-extra';
import mongoose from 'mongoose';
import { Build } from '../models/Build.js';
import { Generation } from '../models/Generation.js';
import { Module } from '../models/Module.js';
import {
  generateStoreProject,
  getDownloadRecord,
  removeDownloadRecord,
} from '../generator/generate.js';
import { buildPaginationMeta, parsePagination, sendError, sendSuccess } from '../utils/response.js';

export async function generateProject(req, res, next) {
  let buildDoc = null;
  const startedAt = Date.now();
  const payload = req.validatedBody || req.body || {};

  if (payload.buildId) {
    if (!mongoose.Types.ObjectId.isValid(payload.buildId)) {
      return sendError(res, 'INVALID_ID', 'Invalid buildId identifier', 400);
    }
    buildDoc = await Build.findById(payload.buildId);
    if (!buildDoc) {
      return sendError(res, 'NOT_FOUND', 'Referenced build configuration not found', 404);
    }
    if (buildDoc.ownerId.toString() !== req.user._id.toString()) {
      return sendError(res, 'FORBIDDEN', 'You do not own this build configuration', 403);
    }
  }

  try {
    const rawConfig = buildDoc && !payload.store
      ? {
          store: buildDoc.store.toObject(),
          modules: buildDoc.modules,
          options: buildDoc.options || {},
          buildId: buildDoc._id.toString(),
        }
      : payload;

    const catalogue = await Module.find().sort({ order: 1 }).lean();
    const result = await generateStoreProject({
      rawConfig,
      ownerId: req.user._id,
      customCatalogue: catalogue.length > 0 ? catalogue : null,
      keepZipForDownload: true,
    });

    if (buildDoc) {
      buildDoc.lastGeneratedAt = new Date();
      await buildDoc.save();
    }

    const generation = await Generation.create({
      buildId: buildDoc ? buildDoc._id : null,
      ownerId: req.user._id,
      storeName: rawConfig.store?.name || 'Store',
      fileName: result.fileName,
      resolvedModules: result.resolvedModules,
      fileCount: result.fileCount,
      sizeBytes: result.sizeBytes,
      durationMs: Date.now() - startedAt,
      status: 'SUCCESS',
    });

    return sendSuccess(
      res,
      {
        generationId: generation._id,
        downloadToken: result.downloadToken,
        downloadUrl: `/api/v1/download/${result.downloadToken}`,
        fileName: result.fileName,
        fileCount: result.fileCount,
        sizeBytes: result.sizeBytes,
        resolvedModules: result.resolvedModules,
        autoAdded: result.autoAdded,
        fileTree: result.fileTree,
      },
      'MERN e-commerce project generated and ready for download',
      201
    );
  } catch (err) {
    if (req.user) {
      await Generation.create({
        buildId: buildDoc ? buildDoc._id : null,
        ownerId: req.user._id,
        storeName: payload.store?.name || buildDoc?.store?.name || 'Unknown Store',
        resolvedModules: Array.isArray(payload.modules) ? payload.modules : [],
        fileCount: 0,
        sizeBytes: 0,
        durationMs: Date.now() - startedAt,
        status: 'FAILED',
        errorMessage: err.message || 'Generation failed',
      }).catch(() => {});
    }
    return next(err);
  }
}

export async function downloadGeneratedZip(req, res, next) {
  try {
    const { token } = req.params;
    const record = getDownloadRecord(token);
    if (!record) {
      return sendError(res, 'DOWNLOAD_EXPIRED', 'Download token is invalid or has expired', 404);
    }

    if (record.ownerId && record.ownerId !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return sendError(res, 'FORBIDDEN', 'You are not authorized to download this archive', 403);
    }

    const exists = await fs.pathExists(record.zipPath);
    if (!exists) {
      removeDownloadRecord(token);
      return sendError(res, 'FILE_MISSING', 'Generated archive could not be located', 404);
    }

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${record.fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');

    const stream = fs.createReadStream(record.zipPath);
    stream.on('error', (err) => next(err));
    stream.pipe(res);
  } catch (err) {
    return next(err);
  }
}

export async function listMyGenerations(req, res, next) {
  try {
    const pagination = parsePagination(req.query, 25, 100);
    const filter = { ownerId: req.user._id };
    const [generations, total] = await Promise.all([
      Generation.find(filter)
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Generation.countDocuments(filter),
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

export async function getGenerationById(req, res, next) {
  try {
    const generation = await Generation.findById(req.params.id).lean();
    if (!generation) {
      return sendError(res, 'NOT_FOUND', 'Generation record not found', 404);
    }
    if (generation.ownerId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return sendError(res, 'FORBIDDEN', 'You do not have access to this generation record', 403);
    }
    return sendSuccess(res, { generation }, 'Generation record retrieved');
  } catch (err) {
    return next(err);
  }
}
