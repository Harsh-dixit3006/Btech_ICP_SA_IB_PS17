import mongoose from 'mongoose';

const moduleSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 2,
      maxlength: 40,
      match: /^[a-z0-9_-]+$/,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    dependsOn: {
      type: [String],
      default: [],
    },
    options: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    templates: {
      type: [String],
      default: [],
    },
    envKeys: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    category: {
      type: String,
      trim: true,
      default: 'Core',
    },
    order: {
      type: Number,
      default: 0,
    },
    icon: {
      type: String,
      trim: true,
      default: 'Box',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

moduleSchema.index({ isActive: 1, order: 1, key: 1 });

export const Module = mongoose.models.Module || mongoose.model('Module', moduleSchema);
