import mongoose from 'mongoose';

const buildSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    store: {
      name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
      currency: { type: String, enum: ['INR', 'USD', 'EUR'], default: 'USD' },
      theme: {
        type: String,
        trim: true,
        match: /^#[0-9A-Fa-f]{6}$/,
        default: '#6366F1',
      },
      logoUrl: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, maxlength: 300, default: '' },
    },
    modules: {
      type: [String],
      default: ['products'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one module is required',
      },
    },
    options: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    lastGeneratedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

buildSchema.index({ ownerId: 1, updatedAt: -1 });

export const Build = mongoose.models.Build || mongoose.model('Build', buildSchema);
