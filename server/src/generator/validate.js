import { z } from 'zod';
import { resolveDependencies } from './resolve.js';

export const storeMetadataSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Store name must be at least 2 characters')
    .max(60, 'Store name must be 60 characters or fewer'),
  currency: z
    .enum(['INR', 'USD', 'EUR'], {
      message: 'Currency must be INR, USD, or EUR',
    })
    .default('USD'),
  theme: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Theme color must be a valid 6-digit hex code')
    .default('#6366F1'),
  logoUrl: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'Logo URL must start with http:// or https://' }
    ),
  description: z.string().trim().max(300).optional().default(''),
});

export const moduleOptionsSchema = z
  .object({
    auth: z
      .object({
        strategy: z.enum(['jwt', 'session']),
        roles: z.array(z.enum(['customer', 'admin', 'moderator'])).min(1),
      })
      .partial()
      .optional(),
    products: z
      .object({
        categoriesEnabled: z.boolean(),
        variantsEnabled: z.boolean(),
        multipleImages: z.boolean(),
      })
      .partial()
      .optional(),
    cart: z
      .object({
        guestCartEnabled: z.boolean(),
        maxQuantityPerItem: z.number().int().min(1).max(200),
      })
      .partial()
      .optional(),
    orders: z
      .object({
        orderStatuses: z
          .array(z.enum(['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled']))
          .min(1),
        invoiceSupport: z.boolean(),
      })
      .partial()
      .optional(),
    payments: z
      .object({
        provider: z.enum(['mock', 'stripe_test', 'razorpay_test']),
        mockFallbackEnabled: z.boolean(),
      })
      .partial()
      .optional(),
    admin: z
      .object({
        analyticsWidgets: z.boolean(),
        auditLog: z.boolean(),
      })
      .partial()
      .optional(),
    reviews: z
      .object({
        allowRatings: z.boolean(),
        moderationEnabled: z.boolean(),
      })
      .partial()
      .optional(),
    coupons: z
      .object({
        discountTypes: z.enum(['both', 'percentage', 'fixed']),
        usageLimitsEnabled: z.boolean(),
      })
      .partial()
      .optional(),
    wishlist: z
      .object({
        maxWishlistItems: z.number().int().min(1).max(200),
      })
      .partial()
      .optional(),
    search: z
      .object({
        priceRangeFilter: z.boolean(),
        sortOptions: z.boolean(),
      })
      .partial()
      .optional(),
  })
  .passthrough()
  .optional()
  .default({});

export const storeConfigSchema = z.object({
  store: storeMetadataSchema,
  modules: z.array(z.string().trim().min(1)).min(1, 'At least one module must be selected'),
  options: moduleOptionsSchema,
  buildId: z.string().optional().nullable(),
});

export const buildCreateSchema = z.object({
  name: z.string().trim().min(2, 'Build name must be at least 2 characters').max(100),
  store: storeMetadataSchema,
  modules: z.array(z.string().trim().min(1)).min(1, 'Select at least one module'),
  options: moduleOptionsSchema,
});

export const buildUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Build name must be at least 2 characters').max(100).optional(),
  store: storeMetadataSchema.partial().optional(),
  modules: z.array(z.string().trim().min(1)).min(1, 'Select at least one module').optional(),
  options: moduleOptionsSchema.optional(),
});

export const resolveSavedBuildSchema = z.object({
  modules: z.array(z.string().trim().min(1)).min(1, 'Select at least one module').optional(),
  options: moduleOptionsSchema.optional(),
});

export const generateRequestSchema = z.union([
  storeConfigSchema,
  z.object({
    buildId: z.string().trim().min(1, 'buildId is required'),
    store: storeMetadataSchema.optional(),
    modules: z.array(z.string().trim().min(1)).min(1).optional(),
    options: moduleOptionsSchema.optional(),
  }),
]);

export function validateStoreConfiguration(payload, customCatalogue = null) {
  const parsed = storeConfigSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      valid: false,
      issues: parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
      config: null,
      resolution: null,
    };
  }

  try {
    const resolution = resolveDependencies(
      parsed.data.modules,
      parsed.data.options,
      customCatalogue
    );
    return {
      valid: true,
      issues: [],
      config: parsed.data,
      resolution,
    };
  } catch (err) {
    return {
      valid: false,
      issues: [{ path: 'modules', message: err.message }],
      config: parsed.data,
      resolution: null,
    };
  }
}
