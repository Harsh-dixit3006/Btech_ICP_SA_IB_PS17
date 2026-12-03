import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveDependencies } from '../src/generator/resolve.js';
import { validateStoreConfiguration } from '../src/generator/validate.js';

test('Payments automatically resolves Orders, Cart, Products, and Auth in topological order', () => {
  const result = resolveDependencies(['payments']);

  assert.deepEqual(result.resolvedModules, ['auth', 'products', 'cart', 'orders', 'payments']);
  assert.deepEqual(
    new Set(result.autoAdded),
    new Set(['auth', 'products', 'cart', 'orders'])
  );
  assert.ok(result.dependencyReasons.orders.includes('Required by payments'));
  assert.ok(result.dependencyReasons.cart.includes('Required by orders'));
  assert.ok(result.dependencyReasons.products.includes('Required by cart'));
  assert.ok(result.dependencyReasons.auth.includes('Required by orders'));
});

test('Reviews automatically adds Products and Auth', () => {
  const result = resolveDependencies(['reviews']);
  assert.ok(result.resolvedModules.includes('products'));
  assert.ok(result.resolvedModules.includes('auth'));
  assert.ok(result.resolvedModules.includes('reviews'));
  assert.ok(
    result.resolvedModules.indexOf('products') < result.resolvedModules.indexOf('reviews')
  );
  assert.ok(
    result.resolvedModules.indexOf('auth') < result.resolvedModules.indexOf('reviews')
  );
});

test('Admin automatically adds Auth', () => {
  const result = resolveDependencies(['admin']);
  assert.deepEqual(result.resolvedModules, ['auth', 'admin']);
  assert.deepEqual(result.autoAdded, ['auth']);
});

test('Circular dependencies are rejected with CIRCULAR_DEPENDENCY', () => {
  const cyclicCatalogue = [
    { key: 'alpha', name: 'Alpha', dependsOn: ['beta'], isActive: true, order: 1 },
    { key: 'beta', name: 'Beta', dependsOn: ['alpha'], isActive: true, order: 2 },
  ];

  assert.throws(
    () => resolveDependencies(['alpha'], {}, cyclicCatalogue),
    (err) => err.code === 'CIRCULAR_DEPENDENCY'
  );
});

test('Unknown modules are rejected with UNKNOWN_MODULE', () => {
  assert.throws(
    () => resolveDependencies(['nonexistent_module']),
    (err) => err.code === 'UNKNOWN_MODULE'
  );
});

test('Invalid store configuration is rejected by Zod validator', () => {
  const validation = validateStoreConfiguration({
    store: {
      name: 'A',
      currency: 'JPY',
      theme: 'invalid-hex',
      logoUrl: 'javascript:alert(1)',
    },
    modules: [],
  });

  assert.equal(validation.valid, false);
  assert.ok(validation.issues.length > 0);
});

test('Custom module catalogue propagates to resolved fileTree', () => {
  const customCatalogue = [
    {
      key: 'products',
      name: 'Products',
      dependsOn: [],
      isActive: true,
      order: 1,
      templates: ['server/src/models/Product.js', 'server/src/custom/CustomCatalogHook.js'],
      envKeys: [],
    },
  ];

  const result = resolveDependencies(['products'], {}, customCatalogue);
  assert.ok(result.fileTree.includes('server/src/custom/CustomCatalogHook.js'));
});

test('Invalid module option values are rejected by Zod validator', () => {
  const validation = validateStoreConfiguration({
    store: {
      name: 'Valid Store',
      currency: 'USD',
      theme: '#6366F1',
      logoUrl: '',
    },
    modules: ['cart'],
    options: {
      cart: { maxQuantityPerItem: 999 },
    },
  });

  assert.equal(validation.valid, false);
  assert.ok(validation.issues.some((i) => i.path.includes('options.cart.maxQuantityPerItem')));
});
