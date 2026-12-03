import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test, { after, before } from 'node:test';
import express from 'express';
import fs from 'fs-extra';
import { build as viteBuild } from 'vite';
import { attachFallbackHandlers, createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { runSeeds } from '../src/seeds/seedData.js';
import { extractApiError } from '../../src/services/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../..');

let server;
let originUrl;
let apiBaseUrl;
let tempDistDir;

before(async () => {
  // Ensure clean first-run admin bootstrap testing
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;

  const prevNodeEnv = process.env.NODE_ENV;
  tempDistDir = path.join(os.tmpdir(), `forgecart-e2e-dist-${Date.now()}`);
  await viteBuild({
    root: PROJECT_ROOT,
    logLevel: 'silent',
    build: {
      outDir: tempDistDir,
      emptyOutDir: true,
    },
  });
  process.env.NODE_ENV = prevNodeEnv || 'test';

  await connectDB();
  await runSeeds();

  const app = createApp();
  app.use(express.static(tempDistDir));
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.sendFile(path.join(tempDistDir, 'index.html'));
  });
  attachFallbackHandlers(app);

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      originUrl = `http://127.0.0.1:${addr.port}`;
      apiBaseUrl = `${originUrl}/api/v1`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  if (tempDistDir) {
    await fs.remove(tempDistDir).catch(() => {});
  }
});

test('E2E: Compiled Vite frontend SPA routes and bundle assets are served by Express', async () => {
  for (const route of ['/', '/login', '/signup', '/dashboard', '/build', '/build/review', '/admin']) {
    const res = await fetch(`${originUrl}${route}`);
    assert.equal(res.status, 200, `Expected 200 for SPA route ${route}`);
    const html = await res.text();
    assert.ok(html.includes('<div id="root"></div>'), `Expected root mount in ${route}`);

    const scriptMatch = html.match(/src="(\/assets\/[^"]+\.js)"/);
    if (route === '/') {
      assert.ok(scriptMatch, 'Expected compiled Vite JS bundle script tag');
      const assetRes = await fetch(`${originUrl}${scriptMatch[1]}`);
      assert.equal(assetRes.status, 200);
      const assetText = await assetRes.text();
      assert.ok(assetText.includes('/api/v1') || assetText.length > 1000);
    }
  }
});

test('E2E: Full user + admin workflow across frontend contracts, API, generator, and DB', async () => {
  // 1. First-run admin bootstrap (LoginPage -> AuthContext.bootstrapAdmin)
  const statusBefore = await (await fetch(`${apiBaseUrl}/auth/admin-bootstrap-status`)).json();
  assert.equal(statusBefore.data.canClaimAdmin, true);

  const claimAdminRes = await fetch(`${apiBaseUrl}/auth/bootstrap-admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'First Admin',
      email: 'lead-admin@forgecart.test',
      password: 'AdminPassword123!',
    }),
  });
  assert.equal(claimAdminRes.status, 201);
  const adminCookie = claimAdminRes.headers.get('set-cookie').split(';')[0];
  const adminToken = (await claimAdminRes.json()).data.token;

  // Cookie session restore (AuthContext useEffect -> GET /auth/me)
  const meCookieRes = await fetch(`${apiBaseUrl}/auth/me`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(meCookieRes.status, 200);
  assert.equal((await meCookieRes.json()).data.user.role, 'ADMIN');

  // Bootstrap is now locked
  const statusAfter = await (await fetch(`${apiBaseUrl}/auth/admin-bootstrap-status`)).json();
  assert.equal(statusAfter.data.canClaimAdmin, false);

  // Logout clears cookie
  const logoutRes = await fetch(`${apiBaseUrl}/auth/logout`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(logoutRes.status, 200);

  // 2. Developer signup & Builder Wizard workflow
  const signupRes = await fetch(`${apiBaseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'E2E Developer',
      email: 'dev-e2e@forgecart.test',
      password: 'DevPassword123!',
    }),
  });
  assert.equal(signupRes.status, 201);
  const devCookie = signupRes.headers.get('set-cookie').split(';')[0];

  // Fetch catalogue (BuilderWizardPage step 2)
  const modsRes = await fetch(`${apiBaseUrl}/modules`, {
    headers: { Cookie: devCookie },
  });
  assert.equal(modsRes.status, 200);
  const modsData = (await modsRes.json()).data.modules;
  assert.equal(modsData.length, 10);

  // Resolve preview via cookie + X-Requested-With (matching src/services/api.js)
  const previewRes = await fetch(`${apiBaseUrl}/builds/resolve-preview`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Cookie: devCookie,
    },
    body: JSON.stringify({
      store: {
        name: 'Nordic E2E Gear',
        currency: 'EUR',
        theme: '#14B8A6',
        description: 'End-to-end verified storefront',
      },
      modules: ['payments', 'search'],
      options: {
        payments: { provider: 'stripe_test', mockFallbackEnabled: true },
      },
    }),
  });
  assert.equal(previewRes.status, 200);
  const previewData = (await previewRes.json()).data;
  assert.ok(previewData.envPreview.includes('STRIPE_SECRET_KEY='));
  assert.ok(previewData.resolution.resolvedModules.includes('orders'));

  // Save build -> Update build -> Review saved build -> Generate & Download ZIP
  const saveRes = await fetch(`${apiBaseUrl}/builds`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Cookie: devCookie,
    },
    body: JSON.stringify({
      name: 'Nordic Primary Build',
      store: {
        name: 'Nordic E2E Gear',
        currency: 'EUR',
        theme: '#14B8A6',
        description: 'End-to-end verified storefront',
      },
      modules: ['payments'],
      options: { payments: { provider: 'mock', mockFallbackEnabled: true } },
    }),
  });
  assert.equal(saveRes.status, 201);
  const buildId = (await saveRes.json()).data.build._id;

  const updateRes = await fetch(`${apiBaseUrl}/builds/${buildId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Cookie: devCookie,
    },
    body: JSON.stringify({
      modules: ['payments', 'reviews'],
    }),
  });
  assert.equal(updateRes.status, 200);

  const reviewRes = await fetch(`${apiBaseUrl}/builds/${buildId}/resolve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Cookie: devCookie,
    },
    body: JSON.stringify({}),
  });
  assert.equal(reviewRes.status, 200);
  const reviewData = (await reviewRes.json()).data;
  assert.ok(reviewData.resolution.resolvedModules.includes('reviews'));

  const genRes = await fetch(`${apiBaseUrl}/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Cookie: devCookie,
    },
    body: JSON.stringify({ buildId }),
  });
  assert.equal(genRes.status, 201);
  const genData = (await genRes.json()).data;
  assert.ok(genData.fileCount >= 30);

  const zipRes = await fetch(`${apiBaseUrl}/download/${genData.downloadToken}`, {
    headers: { Cookie: devCookie },
  });
  assert.equal(zipRes.status, 200);
  const zipBuf = Buffer.from(await zipRes.arrayBuffer());
  assert.equal(zipBuf.slice(0, 2).toString('utf8'), 'PK');

  // Verify Dashboard builds + generations history reflect real DB state
  const myBuilds = (
    await (await fetch(`${apiBaseUrl}/builds/mine`, { headers: { Cookie: devCookie } })).json()
  ).data.builds;
  assert.equal(myBuilds.length, 1);
  assert.ok(myBuilds[0].lastGeneratedAt);

  const myGens = (
    await (await fetch(`${apiBaseUrl}/generations/mine`, { headers: { Cookie: devCookie } })).json()
  ).data.generations;
  assert.equal(myGens.length, 1);
  assert.equal(myGens[0].status, 'SUCCESS');
  assert.equal(myGens[0].fileName, 'nordic-e2e-gear.zip');
  assert.ok(myGens[0].durationMs >= 0);

  // Duplicate & Delete saved build
  const dupRes = await fetch(`${apiBaseUrl}/builds/${buildId}/duplicate`, {
    method: 'POST',
    headers: { 'X-Requested-With': 'XMLHttpRequest', Cookie: devCookie },
  });
  assert.equal(dupRes.status, 201);
  const dupId = (await dupRes.json()).data.build._id;

  const delRes = await fetch(`${apiBaseUrl}/builds/${dupId}`, {
    method: 'DELETE',
    headers: { 'X-Requested-With': 'XMLHttpRequest', Cookie: devCookie },
  });
  assert.equal(delRes.status, 200);

  // 3. Admin console end-to-end DB reflection + frontend error contract check
  const statsRes = await fetch(`${apiBaseUrl}/admin/stats`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(statsRes.status, 200);
  const stats = (await statsRes.json()).data;
  assert.equal(stats.totalUsers, 2);
  assert.equal(stats.totalBuilds, 1);
  assert.equal(stats.successfulGenerations, 1);
  assert.equal(stats.activeModules, 10);

  // Admin creates custom module & toggles it off -> impacts builder resolve-preview immediately
  const addModRes = await fetch(`${apiBaseUrl}/admin/modules`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      key: 'analytics',
      name: 'Store Analytics',
      description: 'Order and conversion telemetry',
      dependsOn: ['orders'],
    }),
  });
  assert.equal(addModRes.status, 201);
  const analyticsModId = (await addModRes.json()).data.module._id;

  const customPreview = await fetch(`${apiBaseUrl}/builds/resolve-preview`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Cookie: devCookie,
    },
    body: JSON.stringify({
      store: { name: 'Analytics Store', currency: 'USD', theme: '#6366F1' },
      modules: ['analytics'],
    }),
  });
  assert.equal(customPreview.status, 200);
  const customPreviewBody = await customPreview.json();
  assert.deepEqual(customPreviewBody.data.resolution.resolvedModules, [
    'auth',
    'products',
    'cart',
    'orders',
    'analytics',
  ]);

  // Disable custom module and verify frontend extractApiError parses backend error cleanly
  await fetch(`${apiBaseUrl}/admin/modules/${analyticsModId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ isActive: false }),
  });

  const disabledPreview = await fetch(`${apiBaseUrl}/builds/resolve-preview`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Cookie: devCookie,
    },
    body: JSON.stringify({
      store: { name: 'Analytics Store', currency: 'USD', theme: '#6366F1' },
      modules: ['analytics'],
    }),
  });
  assert.equal(disabledPreview.status, 400);
  const disabledErrBody = await disabledPreview.json();
  const uiMessage = extractApiError({ response: { data: disabledErrBody } });
  assert.ok(uiMessage.includes('disabled'));
});
