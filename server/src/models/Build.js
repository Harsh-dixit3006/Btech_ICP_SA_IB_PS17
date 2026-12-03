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
      name: { type: String, required: true, trim: true },
      currency: { type: String, enum: ['INR', 'USD', 'EUR'], default: 'USD' },
      theme: { type: String, default: '#6366F1' },
      logoUrl: { type: String, default: '' },
      description: { type: String, default: '' },
    },
    modules: {
      type: [String],
      default: ['products'],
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

export const Build = mongoose.models.Build || mongoose.model('Build', buildSchema);
