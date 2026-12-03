import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import test, { after, before } from 'node:test';
import fs from 'fs-extra';
import { attachFallbackHandlers, createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { buildEnvExampleContent, generateStoreProject } from '../src/generator/generate.js';
import { resolveDependencies } from '../src/generator/resolve.js';
import { Generation } from '../src/models/Generation.js';
import { runSeeds } from '../src/seeds/seedData.js';

const execFileAsync = promisify(execFile);

async function extractZipArchive(zipPath, destDir) {
  if (process.platform === 'win32') {
    const escapedZip = zipPath.replace(/'/g, "''");
    const escapedDest = destDir.replace(/'/g, "''");
    await execFileAsync('powershell', [
      '-NoProfile',
      '-Command',
      `Expand-Archive -LiteralPath '${escapedZip}' -DestinationPath '${escapedDest}' -Force`,
    ]);
    return;
  }
  await execFileAsync('unzip', ['-q', zipPath, '-d', destDir]);
}

let server;
let baseUrl;

before(async () => {
  process.env.ADMIN_EMAIL = 'admin@forgecart.test';
  process.env.ADMIN_PASSWORD = 'AdminPassword123!';
  await connectDB();
  await runSeeds();

  const app = createApp();
  attachFallbackHandlers(app);
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
});

test('Auth signup, invalid credentials rejection, login, and protected route enforcement', async () => {
  // Unauthenticated access blocked
  const unauthRes = await fetch(`${baseUrl}/builds/mine`);
  assert.equal(unauthRes.status, 401);

  // Signup user A
  const signupRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Alice Builder',
      email: 'alice@example.com',
      password: 'Password123!',
    }),
  });
  assert.equal(signupRes.status, 201);
  const signupData = await signupRes.json();
  assert.equal(signupData.success, true);
  assert.ok(signupData.data.token);

  // Invalid credentials rejected
  const badLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'alice@example.com',
      password: 'WrongPassword!',
    }),
  });
  assert.equal(badLogin.status, 401);

  // Valid login succeeds
  const goodLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'alice@example.com',
      password: 'Password123!',
    }),
  });
  assert.equal(goodLogin.status, 200);
});

test('Build ownership isolation and Admin RBAC enforcement', async () => {
  const userARes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' }),
  });
  const tokenA = (await userARes.json()).data.token;

  const userBRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Bob Builder',
      email: 'bob@example.com',
      password: 'Password123!',
    }),
  });
  const tokenB = (await userBRes.json()).data.token;

  // User A creates a build
  const createBuild = await fetch(`${baseUrl}/builds`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({
      name: 'Alice Watch Store',
      store: {
        name: 'Chrono Lab',
        currency: 'USD',
        theme: '#6366F1',
        description: 'Mechanical watches',
      },
      modules: ['payments'],
    }),
  });
  assert.equal(createBuild.status, 201);
  const buildId = (await createBuild.json()).data.build._id;

  // User B cannot read or delete User A's build
  const bRead = await fetch(`${baseUrl}/builds/${buildId}`, {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(bRead.status, 403);

  const bDelete = await fetch(`${baseUrl}/builds/${buildId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(bDelete.status, 403);

  // Regular user cannot access admin endpoint
  const userAdminAttempt = await fetch(`${baseUrl}/admin/stats`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(userAdminAttempt.status, 403);

  // Env-seeded admin can access admin endpoint
  const adminLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@forgecart.test',
      password: 'AdminPassword123!',
    }),
  });
  const adminToken = (await adminLogin.json()).data.token;
  const adminStats = await fetch(`${baseUrl}/admin/stats`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminStats.status, 200);
});

test('Generated .env.example contains dynamic module keys and ZIP extracts valid MERN store', async () => {
  const resolution = resolveDependencies(['payments', 'admin'], {
    payments: { provider: 'stripe_test', mockFallbackEnabled: true },
  });

  const envText = buildEnvExampleContent(resolution, {
    store: { name: 'Chrono Lab', currency: 'EUR', theme: '#14B8A6' },
    options: { payments: { provider: 'stripe_test' } },
  });

  assert.ok(envText.includes('JWT_SECRET='));
  assert.ok(envText.includes('STRIPE_SECRET_KEY='));
  assert.ok(envText.includes('MONGO_URI='));
  assert.ok(envText.includes('ADMIN_EMAIL='));

  // Generate via API and download real ZIP
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' }),
  });
  const token = (await loginRes.json()).data.token;

  const genRes = await fetch(`${baseUrl}/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      store: {
        name: 'Chrono Lab',
        currency: 'USD',
        theme: '#6366F1',
        description: 'Automated test store',
      },
      modules: ['payments', 'reviews', 'coupons', 'wishlist', 'search', 'admin'],
      options: {
        payments: { provider: 'mock', mockFallbackEnabled: true },
      },
    }),
  });
  assert.equal(genRes.status, 201);
  const genPayload = await genRes.json();
  assert.ok(genPayload.data.fileCount >= 30);
  assert.ok(genPayload.data.sizeBytes > 1000);

  const zipRes = await fetch(`${baseUrl}/download/${genPayload.data.downloadToken}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(zipRes.status, 200);
  const zipBuffer = Buffer.from(await zipRes.arrayBuffer());
  assert.equal(zipBuffer.slice(0, 2).toString('utf8'), 'PK');

  // Verify generated code parses cleanly with node --check
  const result = await generateStoreProject({
    rawConfig: {
      store: {
        name: 'Verify Store',
        currency: 'USD',
        theme: '#6366F1',
        description: 'Syntax check store',
      },
      modules: ['payments', 'reviews', 'coupons', 'wishlist', 'search', 'admin'],
      options: {},
    },
    ownerId: 'test-owner',
    keepZipForDownload: true,
  });

  const extractDir = path.join(os.tmpdir(), `aeb-extract-${Date.now()}`);
  try {
    await fs.ensureDir(extractDir);
    const savedZip = path.join(extractDir, 'store.zip');
    await fs.writeFile(savedZip, zipBuffer);
    await extractZipArchive(savedZip, extractDir);

    const storeRoot = path.join(extractDir, 'chrono-lab');
    assert.ok(await fs.pathExists(path.join(storeRoot, 'package.json')));
    assert.ok(await fs.pathExists(path.join(storeRoot, 'README.md')));
    assert.ok(await fs.pathExists(path.join(storeRoot, '.env.example')));
    assert.ok(await fs.pathExists(path.join(storeRoot, 'server/src/index.js')));
    assert.ok(await fs.pathExists(path.join(storeRoot, 'server/src/models/Order.js')));
    assert.ok(await fs.pathExists(path.join(storeRoot, 'client/src/App.jsx')));

    // Syntax check every generated server JS file
    const serverFiles = [
      'server/src/index.js',
      'server/src/config/db.js',
      'server/src/scripts/seed.js',
      'server/src/models/User.js',
      'server/src/models/Product.js',
      'server/src/models/Cart.js',
      'server/src/models/Order.js',
      'server/src/models/Review.js',
      'server/src/models/Coupon.js',
      'server/src/models/Wishlist.js',
      'server/src/controllers/authController.js',
      'server/src/controllers/productController.js',
      'server/src/controllers/cartController.js',
      'server/src/controllers/orderController.js',
      'server/src/controllers/paymentController.js',
      'server/src/controllers/adminController.js',
    ];
    for (const rel of serverFiles) {
      await execFileAsync('node', ['--check', path.join(storeRoot, rel)]);
    }

    // Syntax check generated client JSX/JS files using esbuild
    const { transform } = await import('esbuild');
    const clientFiles = [
      'client/src/main.jsx',
      'client/src/App.jsx',
      'client/src/services/api.js',
      'client/src/components/Navbar.jsx',
      'client/src/components/Footer.jsx',
      'client/src/components/ProductCard.jsx',
      'client/src/components/InvoiceModal.jsx',
      'client/src/context/AuthContext.jsx',
      'client/src/context/CartContext.jsx',
      'client/src/pages/HomePage.jsx',
      'client/src/pages/ProductsPage.jsx',
      'client/src/pages/ProductDetailPage.jsx',
      'client/src/pages/CartPage.jsx',
      'client/src/pages/CheckoutPage.jsx',
      'client/src/pages/OrdersPage.jsx',
      'client/src/pages/WishlistPage.jsx',
      'client/src/pages/LoginPage.jsx',
      'client/src/pages/RegisterPage.jsx',
      'client/src/pages/AdminPage.jsx',
    ];
    for (const rel of clientFiles) {
      const code = await fs.readFile(path.join(storeRoot, rel), 'utf8');
      await transform(code, { loader: rel.endsWith('.jsx') ? 'jsx' : 'js' });
    }
  } finally {
    await fs.remove(extractDir);
    if (result.downloadToken) {
      // clean up
    }
  }
});

test('Build update, duplicate, resolve-preview, ObjectId validation, and generation history', async () => {
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'alice@example.com', password: 'Password123!' }),
  });
  const tokenA = (await loginRes.json()).data.token;

  const bobLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'bob@example.com', password: 'Password123!' }),
  });
  const tokenB = (await bobLogin.json()).data.token;

  // Invalid ObjectId returns 400 INVALID_ID
  const badIdRes = await fetch(`${baseUrl}/builds/not-a-valid-object-id`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(badIdRes.status, 400);
  const badIdBody = await badIdRes.json();
  assert.equal(badIdBody.error.code, 'INVALID_ID');

  // resolve-preview validates and returns resolution + previews
  const previewRes = await fetch(`${baseUrl}/builds/resolve-preview`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({
      store: { name: 'Preview Store', currency: 'EUR', theme: '#14B8A6' },
      modules: ['orders'],
    }),
  });
  assert.equal(previewRes.status, 200);
  const previewBody = await previewRes.json();
  assert.deepEqual(previewBody.data.resolution.resolvedModules, [
    'auth',
    'products',
    'cart',
    'orders',
  ]);
  assert.ok(previewBody.data.readmePreview.includes('Preview Store'));

  // Create, patch, duplicate, and resolve a build
  const createRes = await fetch(`${baseUrl}/builds`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({
      name: 'Original Build',
      store: { name: 'Original Store', currency: 'USD', theme: '#6366F1' },
      modules: ['products'],
    }),
  });
  assert.equal(createRes.status, 201);
  const buildId = (await createRes.json()).data.build._id;

  const patchRes = await fetch(`${baseUrl}/builds/${buildId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({
      name: 'Updated Build',
      modules: ['search'],
    }),
  });
  assert.equal(patchRes.status, 200);
  const patchBody = await patchRes.json();
  assert.equal(patchBody.data.build.name, 'Updated Build');

  const dupRes = await fetch(`${baseUrl}/builds/${buildId}/duplicate`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(dupRes.status, 201);
  assert.equal((await dupRes.json()).data.build.name, 'Updated Build (Copy)');

  // Invalid buildId on POST /generate returns 400 without creating a FAILED generation record
  const beforeGenCount = await Generation.countDocuments();
  const badGenRes = await fetch(`${baseUrl}/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({ buildId: 'bad-id' }),
  });
  assert.equal(badGenRes.status, 400);
  assert.equal(await Generation.countDocuments(), beforeGenCount);

  // List paginated generations and verify owner isolation on GET /generations/:id
  const gensRes = await fetch(`${baseUrl}/generations/mine?page=1&limit=5`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(gensRes.status, 200);
  const gensBody = await gensRes.json();
  assert.ok(gensBody.data.generations.length >= 1);
  assert.equal(gensBody.data.pagination.page, 1);

  const genId = gensBody.data.generations[0]._id;
  const bobGenRes = await fetch(`${baseUrl}/generations/${genId}`, {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(bobGenRes.status, 403);
});

test('Cookie CSRF guard, admin module cycle rejection, and admin user RBAC management', async () => {
  const bobLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'bob@example.com', password: 'Password123!' }),
  });
  const setCookie = bobLogin.headers.get('set-cookie');
  assert.ok(setCookie && setCookie.includes('fc_token='));
  const cookiePair = setCookie.split(';')[0];

  // Cookie-authenticated POST without X-Requested-With is rejected
  const csrfBlocked = await fetch(`${baseUrl}/builds`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookiePair,
    },
    body: JSON.stringify({
      name: 'CSRF Test',
      store: { name: 'CSRF Store', currency: 'USD', theme: '#6366F1' },
      modules: ['products'],
    }),
  });
  assert.equal(csrfBlocked.status, 403);
  assert.equal((await csrfBlocked.json()).error.code, 'CSRF_REQUIRED');

  const adminLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@forgecart.test',
      password: 'AdminPassword123!',
    }),
  });
  const adminData = (await adminLogin.json()).data;
  const adminToken = adminData.token;
  const adminId = adminData.user.id;

  // Reject creating module with unknown dependency
  const badDepRes = await fetch(`${baseUrl}/admin/modules`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      key: 'broken_mod',
      name: 'Broken Module',
      description: 'Depends on missing module',
      dependsOn: ['missing_dep'],
    }),
  });
  assert.equal(badDepRes.status, 400);

  // Create two modules and reject introducing a cycle between them
  const modARes = await fetch(`${baseUrl}/admin/modules`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      key: 'cycle_a',
      name: 'Cycle A',
      description: 'Module A for cycle test',
      dependsOn: [],
    }),
  });
  assert.equal(modARes.status, 201);
  const modAId = (await modARes.json()).data.module._id;

  const modBRes = await fetch(`${baseUrl}/admin/modules`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      key: 'cycle_b',
      name: 'Cycle B',
      description: 'Module B depends on A',
      dependsOn: ['cycle_a'],
    }),
  });
  assert.equal(modBRes.status, 201);

  const cycleRes = await fetch(`${baseUrl}/admin/modules/${modAId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ dependsOn: ['cycle_b'] }),
  });
  assert.equal(cycleRes.status, 400);
  assert.equal((await cycleRes.json()).error.code, 'CIRCULAR_DEPENDENCY');

  // Admin cannot self-deactivate
  const selfDeactivate = await fetch(`${baseUrl}/admin/users/${adminId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ isActive: false }),
  });
  assert.equal(selfDeactivate.status, 403);

  // Admin can deactivate Bob and prevent Bob from logging in
  const usersRes = await fetch(`${baseUrl}/admin/users`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const usersList = (await usersRes.json()).data.users;
  const bobUser = usersList.find((u) => u.email === 'bob@example.com');
  assert.ok(bobUser);

  const disableBob = await fetch(`${baseUrl}/admin/users/${bobUser._id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ isActive: false }),
  });
  assert.equal(disableBob.status, 200);
  assert.equal((await disableBob.json()).data.user.isActive, false);

  const bobBlockedLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'bob@example.com', password: 'Password123!' }),
  });
  assert.equal(bobBlockedLogin.status, 403);
});
