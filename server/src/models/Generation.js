import mongoose from 'mongoose';

const generationSchema = new mongoose.Schema(
  {
    buildId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Build',
      default: null,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    storeName: {
      type: String,
      required: true,
      trim: true,
    },
    fileName: {
      type: String,
      trim: true,
      default: '',
    },
    resolvedModules: {
      type: [String],
      default: [],
    },
    fileCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    sizeBytes: {
      type: Number,
      min: 0,
      default: 0,
    },
    durationMs: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED'],
      default: 'SUCCESS',
    },
    errorMessage: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

generationSchema.index({ ownerId: 1, createdAt: -1 });
generationSchema.index({ status: 1, createdAt: -1 });
generationSchema.index({ buildId: 1, createdAt: -1 });

export const Generation =
  mongoose.models.Generation || mongoose.model('Generation', generationSchema);
