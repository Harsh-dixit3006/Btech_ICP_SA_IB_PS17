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
    },
    resolvedModules: {
      type: [String],
      default: [],
    },
    fileCount: {
      type: Number,
      default: 0,
    },
    sizeBytes: {
      type: Number,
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

export const Generation =
  mongoose.models.Generation || mongoose.model('Generation', generationSchema);
