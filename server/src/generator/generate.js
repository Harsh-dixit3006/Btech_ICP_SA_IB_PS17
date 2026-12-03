import crypto from 'crypto';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'node:url';
import fs from 'fs-extra';
import { DEFAULT_MODULE_CATALOGUE } from '../config/moduleCatalogue.js';
import { buildClientAppMarkers, buildServerRouteMarkers } from './merge.js';
import { renderTemplateToFile, TEMPLATES_ROOT, writeSafeFile } from './render.js';
import { validateStoreConfiguration } from './validate.js';
import { createProjectZip } from './zip.js';
import { get as getCachedZip, keyFor, put as cacheZip } from './cache.js';
import { AppError } from '../utils/response.js';

const downloadRegistry = new Map();
const DOWNLOAD_TTL_MS = 15 * 60 * 1000;
const GENERATOR_SOURCE_FILES = [
  new URL('./cache.js', import.meta.url),
  new URL('./generate.js', import.meta.url),
  new URL('./merge.js', import.meta.url),
  new URL('./render.js', import.meta.url),
  new URL('./resolve.js', import.meta.url),
  new URL('./validate.js', import.meta.url),
  new URL('./zip.js', import.meta.url),
  new URL('../config/moduleCatalogue.js', import.meta.url),
];

async function getGeneratorFingerprint() {
  const files = [...GENERATOR_SOURCE_FILES];
  async function collectTemplates(directory) {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        await collectTemplates(file);
      } else if (entry.isFile()) {
        files.push(file);
      }
    }
  }
  await collectTemplates(TEMPLATES_ROOT);
  const generatorDirectory = path.dirname(fileURLToPath(import.meta.url));
  const normalizedFiles = files.map((file) =>
    file instanceof URL ? fileURLToPath(file) : file
  );
  normalizedFiles.sort((a, b) =>
    path.relative(generatorDirectory, a).localeCompare(path.relative(generatorDirectory, b))
  );

  const hash = crypto.createHash('sha256');
  for (const file of normalizedFiles) {
    hash
      .update(path.relative(generatorDirectory, file))
      .update('\0')
      .update(await fs.readFile(file))
      .update('\0');
  }
  return hash.digest('hex');
}

async function finalizeGeneratedZip(zipResult, { slug, ownerId, keepZipForDownload, resolution }) {
  let downloadToken = null;
  if (keepZipForDownload) {
    downloadToken = crypto.randomBytes(24).toString('hex');
    downloadRegistry.set(downloadToken, {
      zipPath: zipResult.zipPath,
      fileName: `${slug}.zip`,
      ownerId: ownerId ? String(ownerId) : null,
      expiresAt: Date.now() + DOWNLOAD_TTL_MS,
    });
  } else {
    await fs.remove(zipResult.zipPath);
  }

  return {
    downloadToken,
    fileName: `${slug}.zip`,
    fileCount: zipResult.fileCount,
    sizeBytes: zipResult.sizeBytes,
    resolvedModules: resolution.resolvedModules,
    autoAdded: resolution.autoAdded,
    fileTree: resolution.fileTree,
    requiredEnvKeys: resolution.requiredEnvKeys,
  };
}

export function slugifyStoreName(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'generated-store'
  );
}

export function buildEnvExampleContent(resolution, storeConfig) {
  const lines = [
    `# Environment Configuration for ${storeConfig.store.name}`,
    '# Generated dynamically by ForgeCart Autonomous E-Commerce Builder',
    '# Never commit real .env secrets to version control.',
    '',
  ];

  for (const envItem of resolution.requiredEnvKeys) {
    lines.push(`# [${envItem.source.toUpperCase()}] ${envItem.description}`);
    let exampleVal = envItem.example || '';
    if (envItem.key === 'DEFAULT_CURRENCY') {
      exampleVal = storeConfig.store.currency;
    } else if (envItem.key === 'PAYMENT_MODE') {
      exampleVal = storeConfig.options?.payments?.provider || 'mock';
    }
    lines.push(`${envItem.key}=${exampleVal}`);
    lines.push('');
  }

  return lines.join('\n');
}

function toCatalogueMap(customCatalogue = null) {
  const catalogueList =
    Array.isArray(customCatalogue) && customCatalogue.length > 0
      ? customCatalogue
      : DEFAULT_MODULE_CATALOGUE;
  return new Map(catalogueList.map((m) => [m.key, m]));
}

export function buildReadmeContent(storeConfig, resolution, customCatalogue = null) {
  const catalogueMap = toCatalogueMap(customCatalogue);
  const slug = slugifyStoreName(storeConfig.store.name);
  const hasAuth = resolution.resolvedModules.includes('auth');
  const hasPayments = resolution.resolvedModules.includes('payments');
  const paymentMode = storeConfig.options?.payments?.provider || 'mock';

  const moduleLines = resolution.resolvedModules
    .map((key) => {
      const mod = catalogueMap.get(key);
      const isAuto = resolution.autoAdded.includes(key);
      const tag = isAuto ? ' *(auto-resolved dependency)*' : '';
      return `- **${mod?.name || key}** (\`${key}\`)${tag}: ${mod?.description || ''}`;
    })
    .join('\n');

  const treePreview = resolution.fileTree.map((f) => `  ${f}`).join('\n');

  const envTable = resolution.requiredEnvKeys
    .map((e) => `| \`${e.key}\` | ${e.source} | ${e.description} |`)
    .join('\n');

  return `# ${storeConfig.store.name}

${storeConfig.store.description || 'Full-stack MERN e-commerce application generated by ForgeCart.'}

- **Currency**: \`${storeConfig.store.currency}\`
- **Primary Accent**: \`${storeConfig.store.theme}\`
- **Active Modules**: ${resolution.resolvedModules.map((m) => `\`${m}\``).join(', ')}

## Enabled Modules

${moduleLines}

## Tech Stack

- **Frontend**: React, Vite, React Router, Axios, Tailwind CSS, Lucide Icons
- **Backend**: Node.js, Express.js, Mongoose (MongoDB)${hasAuth ? ', JWT, bcryptjs' : ''}

## Folder Structure

\`\`\`text
${slug}/
${treePreview}
\`\`\`

## Installation

1. Copy the environment template into \`server/.env\`:
   \`\`\`bash
   cp .env.example server/.env
   \`\`\`
2. Install root, server, and client dependencies:
   \`\`\`bash
   npm run install:all
   \`\`\`

## Environment Variables

| Variable | Module | Purpose |
| --- | --- | --- |
${envTable}

## Seed Realistic Sample Data

Populate MongoDB with sample products${hasAuth ? ', test accounts,' : ''} and categories:

\`\`\`bash
npm run seed
\`\`\`

${
  hasAuth
    ? `### Local Testing Credentials (from seed script)
- **Customer Account**: \`customer@store.local\` / \`Customer123!\`
- **Admin Account**: Configured via \`ADMIN_EMAIL\` and \`ADMIN_PASSWORD\` in \`server/.env\` (defaults to \`admin@store.local\` / \`Admin123!\` in local seed mode only).
`
    : ''
}

## Running Locally

Start both the Express API (\`http://localhost:5000\`) and Vite React client (\`http://localhost:5173\`):

\`\`\`bash
npm run dev
\`\`\`

Or run them separately:
\`\`\`bash
npm run dev:server
npm run dev:client
\`\`\`

${
  hasPayments
    ? `## Test & Mock Payment Instructions

Active configured payment mode: \`${paymentMode}\`.
- **Mock Mode (\`mock\`)**: Checkout invokes \`/api/v1/payments/checkout-intent\` and \`/api/v1/payments/verify\` in local simulation mode. All UI badges explicitly indicate **Test/Mock Mode — No real payment processed**.
- **Stripe / Razorpay Test Mode**: Set \`PAYMENT_MODE=${paymentMode}\` and provide your sandbox test keys in \`server/.env\`. When sandbox keys are absent and mock fallback is enabled, the server safely operates in clearly labeled mock mode.
`
    : ''
}
`;
}

export async function generateStoreProject({
  rawConfig,
  ownerId,
  customCatalogue = null,
  keepZipForDownload = true,
}) {
  const validation = validateStoreConfiguration(rawConfig, customCatalogue);
  if (!validation.valid) {
    throw new AppError(
      'VALIDATION_ERROR',
      validation.issues[0]?.message || 'Invalid store configuration',
      400,
      validation.issues
    );
  }

  const { config, resolution } = validation;
  const resolved = resolution.resolvedModules;
  const has = (mod) => resolved.includes(mod);

  const buildUuid = crypto.randomUUID();
  const tempWorkDir = path.join(os.tmpdir(), 'aeb-builds', buildUuid);
  const slug = slugifyStoreName(config.store.name);
  const zipDir = path.join(os.tmpdir(), 'aeb-zips');
  const zipPath = path.join(zipDir, `${buildUuid}.zip`);
  const cacheKey = keyFor({
    config: { store: config.store, modules: config.modules, options: config.options },
    customCatalogue,
    generatorFingerprint: await getGeneratorFingerprint(),
  });

  const currencySymbols = {
    INR: '₹',
    USD: '$',
    EUR: '€',
  };

  const templateContext = {
    store: {
      ...config.store,
      slug,
      currencySymbol: currencySymbols[config.store.currency] || '$',
    },
    modules: resolved,
    has,
    options: {
      auth: {
        strategy: config.options?.auth?.strategy || 'jwt',
        roles: config.options?.auth?.roles || ['customer', 'admin'],
      },
      products: {
        categoriesEnabled: config.options?.products?.categoriesEnabled ?? true,
        variantsEnabled: config.options?.products?.variantsEnabled ?? true,
        multipleImages: config.options?.products?.multipleImages ?? true,
      },
      cart: {
        guestCartEnabled: config.options?.cart?.guestCartEnabled ?? true,
        maxQuantityPerItem: Number(config.options?.cart?.maxQuantityPerItem) || 10,
      },
      orders: {
        orderStatuses: config.options?.orders?.orderStatuses || [
          'pending',
          'paid',
          'processing',
          'shipped',
          'delivered',
        ],
        invoiceSupport: config.options?.orders?.invoiceSupport ?? true,
      },
      payments: {
        provider: config.options?.payments?.provider || 'mock',
        mockFallbackEnabled: config.options?.payments?.mockFallbackEnabled ?? true,
      },
      admin: {
        analyticsWidgets: config.options?.admin?.analyticsWidgets ?? true,
        auditLog: config.options?.admin?.auditLog ?? true,
      },
      reviews: {
        allowRatings: config.options?.reviews?.allowRatings ?? true,
        moderationEnabled: config.options?.reviews?.moderationEnabled ?? false,
      },
      coupons: {
        discountTypes: config.options?.coupons?.discountTypes || 'both',
        usageLimitsEnabled: config.options?.coupons?.usageLimitsEnabled ?? true,
      },
      wishlist: {
        maxWishlistItems: Number(config.options?.wishlist?.maxWishlistItems) || 50,
      },
      search: {
        priceRangeFilter: config.options?.search?.priceRangeFilter ?? true,
        sortOptions: config.options?.search?.sortOptions ?? true,
      },
    },
    resolution,
  };

  try {
    let cachedZipResult = null;
    try {
      const cachedZipPath = await getCachedZip(cacheKey);
      if (cachedZipPath) {
        await fs.ensureDir(zipDir);
        await fs.copyFile(cachedZipPath, zipPath);
        const stat = await fs.stat(zipPath);
        cachedZipResult = {
          zipPath,
          sizeBytes: stat.size,
          fileCount: resolution.fileTree.length,
        };
      }
    } catch (err) {
      await fs.remove(zipPath);
      console.warn('Generation cache read failed; generating a fresh archive:', err);
    }
    if (cachedZipResult) {
      return finalizeGeneratedZip(cachedZipResult, {
        slug,
        ownerId,
        keepZipForDownload,
        resolution,
      });
    }

    await fs.ensureDir(tempWorkDir);

    // 1. Base root files
    await renderTemplateToFile('root/package.json', tempWorkDir, 'package.json', templateContext);
    await writeSafeFile(
      tempWorkDir,
      '.gitignore',
      'node_modules/\nclient/node_modules/\nserver/node_modules/\nclient/dist/\n.env\nserver/.env\n*.log\n',
      false
    );
    await writeSafeFile(
      tempWorkDir,
      '.env.example',
      buildEnvExampleContent(resolution, config),
      false
    );
    await writeSafeFile(
      tempWorkDir,
      'README.md',
      buildReadmeContent(config, resolution, customCatalogue),
      true
    );

    // 2. Base server skeleton + marker merge
    const serverMarkers = buildServerRouteMarkers(resolved);
    await renderTemplateToFile(
      'server/package.json',
      tempWorkDir,
      'server/package.json',
      templateContext
    );
    await renderTemplateToFile(
      'server/src/index.js',
      tempWorkDir,
      'server/src/index.js',
      templateContext,
      serverMarkers
    );
    await renderTemplateToFile(
      'server/src/config/db.js',
      tempWorkDir,
      'server/src/config/db.js',
      templateContext
    );
    await renderTemplateToFile(
      'server/src/middleware/errorHandler.js',
      tempWorkDir,
      'server/src/middleware/errorHandler.js',
      templateContext
    );
    await renderTemplateToFile(
      'server/src/scripts/seed.js',
      tempWorkDir,
      'server/src/scripts/seed.js',
      templateContext
    );

    // 3. Base client skeleton + marker merge
    const clientMarkers = buildClientAppMarkers(resolved);
    await renderTemplateToFile(
      'client/package.json',
      tempWorkDir,
      'client/package.json',
      templateContext
    );
    await renderTemplateToFile(
      'client/index.html',
      tempWorkDir,
      'client/index.html',
      templateContext
    );
    await renderTemplateToFile(
      'client/vite.config.js',
      tempWorkDir,
      'client/vite.config.js',
      templateContext
    );
    await renderTemplateToFile(
      'client/src/main.jsx',
      tempWorkDir,
      'client/src/main.jsx',
      templateContext
    );
    await renderTemplateToFile(
      'client/src/index.css',
      tempWorkDir,
      'client/src/index.css',
      templateContext
    );
    await renderTemplateToFile(
      'client/src/services/api.js',
      tempWorkDir,
      'client/src/services/api.js',
      templateContext
    );
    await renderTemplateToFile(
      'client/src/App.jsx',
      tempWorkDir,
      'client/src/App.jsx',
      templateContext,
      clientMarkers
    );
    await renderTemplateToFile(
      'client/src/components/Navbar.jsx',
      tempWorkDir,
      'client/src/components/Navbar.jsx',
      templateContext,
      clientMarkers
    );
    await renderTemplateToFile(
      'client/src/components/Footer.jsx',
      tempWorkDir,
      'client/src/components/Footer.jsx',
      templateContext
    );
    await renderTemplateToFile(
      'client/src/pages/HomePage.jsx',
      tempWorkDir,
      'client/src/pages/HomePage.jsx',
      templateContext
    );

    // 4. Module templates
    const catalogueMap = toCatalogueMap(customCatalogue);
    for (const modKey of resolved) {
      const mod = catalogueMap.get(modKey);
      for (const relFile of mod?.templates || []) {
        await renderTemplateToFile(relFile, tempWorkDir, relFile, templateContext);
      }
    }

    if (has('orders') && templateContext.options.orders.invoiceSupport) {
      await renderTemplateToFile(
        'client/src/components/InvoiceModal.jsx',
        tempWorkDir,
        'client/src/components/InvoiceModal.jsx',
        templateContext
      );
    }

    // 5. Create ZIP
    const zipResult = await createProjectZip(tempWorkDir, zipPath, slug);
    try {
      await cacheZip(cacheKey, zipResult.zipPath);
    } catch (err) {
      console.warn('Generation cache write failed; archive is still available:', err);
    }
    return finalizeGeneratedZip(zipResult, { slug, ownerId, keepZipForDownload, resolution });
  } finally {
    // Always remove temporary working directory
    await fs.remove(tempWorkDir).catch(() => {});
  }
}

export function getDownloadRecord(token) {
  const record = downloadRegistry.get(token);
  if (!record) return null;
  if (Date.now() > record.expiresAt) {
    downloadRegistry.delete(token);
    fs.remove(record.zipPath).catch(() => {});
    return null;
  }
  return record;
}

export function removeDownloadRecord(token) {
  const record = downloadRegistry.get(token);
  if (record) {
    downloadRegistry.delete(token);
    fs.remove(record.zipPath).catch(() => {});
  }
}

// Periodically clean expired ZIP files
setInterval(() => {
  const now = Date.now();
  for (const [token, record] of downloadRegistry.entries()) {
    if (now > record.expiresAt) {
      downloadRegistry.delete(token);
      fs.remove(record.zipPath).catch(() => {});
    }
  }
}, 60 * 1000).unref();
