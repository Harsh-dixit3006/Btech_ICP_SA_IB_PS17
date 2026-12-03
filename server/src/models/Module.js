import mongoose from 'mongoose';

const moduleSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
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
      default: 'Core',
    },
    order: {
      type: Number,
      default: 0,
    },
    icon: {
      type: String,
      default: 'Box',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Module = mongoose.models.Module || mongoose.model('Module', moduleSchema);
