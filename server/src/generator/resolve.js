import { DEFAULT_MODULE_CATALOGUE } from '../config/moduleCatalogue.js';
import { AppError } from '../utils/response.js';

function toCatalogueMap(customCatalogue = null) {
  const catalogueList =
    Array.isArray(customCatalogue) && customCatalogue.length > 0
      ? customCatalogue
      : DEFAULT_MODULE_CATALOGUE;
  return new Map(catalogueList.map((m) => [m.key, m]));
}

export function buildBaseFileTree(resolvedModules, options = {}, customCatalogue = null) {
  const files = new Set([
    '.env.example',
    '.gitignore',
    'package.json',
    'README.md',
    'server/package.json',
    'server/src/index.js',
    'server/src/config/db.js',
    'server/src/middleware/errorHandler.js',
    'server/src/scripts/seed.js',
    'client/package.json',
    'client/index.html',
    'client/vite.config.js',
    'client/src/main.jsx',
    'client/src/App.jsx',
    'client/src/index.css',
    'client/src/services/api.js',
    'client/src/components/Navbar.jsx',
    'client/src/components/Footer.jsx',
    'client/src/pages/HomePage.jsx',
  ]);

  const catalogueMap = toCatalogueMap(customCatalogue);
  for (const modKey of resolvedModules) {
    const mod = catalogueMap.get(modKey);
    if (mod && Array.isArray(mod.templates)) {
      for (const tpl of mod.templates) {
        files.add(tpl);
      }
    }
  }

  // Conditionally note invoice component if orders.invoiceSupport is enabled
  if (resolvedModules.includes('orders') && options?.orders?.invoiceSupport !== false) {
    files.add('client/src/components/InvoiceModal.jsx');
  }

  return Array.from(files).sort((a, b) => a.localeCompare(b));
}

export function resolveDependencies(selectedModules, options = {}, customCatalogue = null) {
  if (!Array.isArray(selectedModules)) {
    throw new AppError('INVALID_MODULES', 'Modules must be provided as an array of module keys', 400);
  }

  const catalogueMap = toCatalogueMap(customCatalogue);

  const normalizedSelected = Array.from(
    new Set(
      selectedModules
        .map((m) => (typeof m === 'string' ? m.trim().toLowerCase() : ''))
        .filter(Boolean)
    )
  );

  if (normalizedSelected.length === 0) {
    throw new AppError('EMPTY_MODULES', 'Select at least one module to build a store', 400);
  }

  // Validate all explicitly selected module keys exist and are active
  for (const key of normalizedSelected) {
    const mod = catalogueMap.get(key);
    if (!mod) {
      throw new AppError('UNKNOWN_MODULE', `Unknown module key: "${key}"`, 400);
    }
    if (mod.isActive === false) {
      throw new AppError('INACTIVE_MODULE', `Module "${key}" is currently disabled by administrator`, 400);
    }
  }

  // Validate option combinations
  if (normalizedSelected.includes('payments')) {
    const provider = options?.payments?.provider || 'mock';
    if (!['mock', 'stripe_test', 'razorpay_test'].includes(provider)) {
      throw new AppError('INVALID_MODULE_COMBINATION', `Unsupported payment provider "${provider}"`, 400);
    }
  }

  // DFS topological sort with 3-color cycle detection
  const UNVISITED = 0;
  const VISITING = 1;
  const VISITED = 2;
  const state = new Map();
  const resolvedModules = [];
  const dependencyReasons = {};
  const dependencyEdges = [];
  const edgeSet = new Set();

  function visit(key, pathStack = [], dependentKey = null) {
    const mod = catalogueMap.get(key);
    if (!mod) {
      throw new AppError(
        'UNKNOWN_MODULE',
        `Module "${dependentKey}" depends on unknown module "${key}"`,
        400
      );
    }
    if (mod.isActive === false) {
      throw new AppError(
        'INACTIVE_MODULE',
        `Required dependency "${key}" (needed by "${dependentKey}") is currently disabled`,
        400
      );
    }

    if (dependentKey) {
      if (!dependencyReasons[key]) dependencyReasons[key] = [];
      const reasonText = `Required by ${dependentKey}`;
      if (!dependencyReasons[key].includes(reasonText)) {
        dependencyReasons[key].push(reasonText);
      }
      const edgeKey = `${dependentKey}->${key}`;
      if (!edgeSet.has(edgeKey)) {
        edgeSet.add(edgeKey);
        dependencyEdges.push({ from: dependentKey, to: key });
      }
    }

    const currentState = state.get(key) || UNVISITED;
    if (currentState === VISITING) {
      const cycleStart = pathStack.indexOf(key);
      const cycle = [...pathStack.slice(cycleStart), key].join(' -> ');
      throw new AppError(
        'CIRCULAR_DEPENDENCY',
        `Circular dependency detected: ${cycle}`,
        400
      );
    }
    if (currentState === VISITED) {
      return;
    }

    state.set(key, VISITING);
    const deps = Array.isArray(mod.dependsOn) ? [...mod.dependsOn].sort() : [];
    for (const depKey of deps) {
      visit(depKey, [...pathStack, key], key);
    }

    state.set(key, VISITED);
    resolvedModules.push(key);
  }

  // Deterministic traversal order
  const sortedSelection = [...normalizedSelected].sort((a, b) => {
    const orderA = catalogueMap.get(a)?.order ?? 999;
    const orderB = catalogueMap.get(b)?.order ?? 999;
    return orderA - orderB || a.localeCompare(b);
  });

  for (const key of sortedSelection) {
    visit(key, [], null);
  }

  const selectedSet = new Set(normalizedSelected);
  const autoAdded = resolvedModules.filter((key) => !selectedSet.has(key));

  // Build required environment variables deterministically
  const envKeyMap = new Map();
  const baseEnvKeys = [
    {
      key: 'PORT',
      description: 'Backend Express server port',
      example: '5000',
      required: true,
      source: 'core',
    },
    {
      key: 'MONGO_URI',
      description: 'MongoDB connection string for the generated store',
      example: 'mongodb://127.0.0.1:27017/my_store',
      required: true,
      source: 'core',
    },
    {
      key: 'CLIENT_URL',
      description: 'Frontend Vite URL allowed by CORS',
      example: 'http://localhost:5173',
      required: true,
      source: 'core',
    },
  ];

  for (const item of baseEnvKeys) {
    envKeyMap.set(item.key, item);
  }

  for (const modKey of resolvedModules) {
    const mod = catalogueMap.get(modKey);
    const modEnvKeys = Array.isArray(mod?.envKeys) ? mod.envKeys : [];
    for (const envDef of modEnvKeys) {
      if (envDef.whenOption) {
        const selectedVal =
          options?.[modKey]?.[envDef.whenOption.key] ??
          mod?.options?.[envDef.whenOption.key]?.default;
        if (selectedVal !== envDef.whenOption.value) {
          continue;
        }
      }
      if (!envKeyMap.has(envDef.key)) {
        envKeyMap.set(envDef.key, {
          key: envDef.key,
          description: envDef.description,
          example: envDef.example || '',
          required: Boolean(envDef.required),
          source: modKey,
        });
      }
    }
  }

  const requiredEnvKeys = Array.from(envKeyMap.values());
  const fileTree = buildBaseFileTree(resolvedModules, options, customCatalogue);

  return {
    selectedModules: sortedSelection,
    resolvedModules,
    autoAdded,
    dependencyReasons,
    dependencyEdges,
    requiredEnvKeys,
    fileTree,
  };
}

export function findDependents(moduleKey, activeModules, customCatalogue = null) {
  const catalogueList = customCatalogue || DEFAULT_MODULE_CATALOGUE;
  const catalogueMap = new Map(catalogueList.map((m) => [m.key, m]));
  const dependents = [];

  for (const candidateKey of activeModules) {
    if (candidateKey === moduleKey) continue;
    const mod = catalogueMap.get(candidateKey);
    if (mod && Array.isArray(mod.dependsOn) && mod.dependsOn.includes(moduleKey)) {
      dependents.push(candidateKey);
    }
  }
  return dependents;
}
