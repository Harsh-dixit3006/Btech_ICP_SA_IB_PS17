import { z } from 'zod';
import { resolveDependencies } from './resolve.js';

export const storeConfigSchema = z.object({
  store: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Store name must be at least 2 characters')
      .max(60, 'Store name must be 60 characters or fewer'),
    currency: z.enum(['INR', 'USD', 'EUR'], {
      message: 'Currency must be INR, USD, or EUR',
    }),
    theme: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Theme color must be a valid 6-digit hex code'),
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
  }),
  modules: z.array(z.string().trim().min(1)).min(1, 'At least one module must be selected'),
  options: z.record(z.string(), z.any()).optional().default({}),
  buildId: z.string().optional().nullable(),
});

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
