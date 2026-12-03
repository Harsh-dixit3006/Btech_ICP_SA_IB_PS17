import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import express from 'express';
import { attachFallbackHandlers, createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createRateLimiter, sanitizeRequest } from '../src/middleware/security.js';
import { runSeeds } from '../src/seeds/seedData.js';

let server;
let baseUrl;

before(async () => {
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

test('sanitizeRequest strips Mongo operators, dotted keys, and prototype-pollution keys', () => {
  const req = {
    body: JSON.parse(
      '{"name":"Nordic Store","logoUrl":"https://example.com/a.b.png","note":"Costs $25","$where":"evil","nested":{"$ne":null,"user.role":"ADMIN","ok":true},"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ),
    query: {
      page: '1',
      '$gt': '0',
      'owner.role': 'ADMIN',
    },
    params: {
      id: '123',
      '$regex': '.*',
    },
  };

  let nextCalled = false;
  sanitizeRequest(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.body.name, 'Nordic Store');
  assert.equal(req.body.logoUrl, 'https://example.com/a.b.png');
  assert.equal(req.body.note, 'Costs $25');
  assert.equal('$where' in req.body, false);
  assert.equal('$ne' in req.body.nested, false);
  assert.equal('user.role' in req.body.nested, false);
  assert.equal(req.body.nested.ok, true);
  assert.equal(Object.prototype.hasOwnProperty.call(req.body, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(req.body, 'constructor'), false);
  assert.equal(({}).polluted, undefined);

  assert.equal(req.query.page, '1');
  assert.equal('$gt' in req.query, false);
  assert.equal('owner.role' in req.query, false);
  assert.equal(req.params.id, '123');
  assert.equal('$regex' in req.params, false);
});

test('API rejects NoSQL operator injection and prototype pollution payloads safely', async () => {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: { $ne: null },
      password: { $gt: '' },
      __proto__: { isAdmin: true },
    }),
  });

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.equal(({}).isAdmin, undefined);
});

test('Security headers, CORS enforcement, and rate-limit headers are applied', async () => {
  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(healthRes.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(healthRes.headers.get('x-powered-by'), null);
  assert.ok(healthRes.headers.get('ratelimit-limit'));

  const evilCorsRes = await fetch(`${baseUrl}/health`, {
    headers: { Origin: 'https://evil.example.com' },
  });
  assert.equal(evilCorsRes.status, 403);
  const corsBody = await evilCorsRes.json();
  assert.equal(corsBody.error.code, 'CORS_FORBIDDEN');
});

test('createRateLimiter enforces request limit and emits RATE_LIMITED payload', async () => {
  const testApp = express();
  testApp.use(
    '/limited',
    createRateLimiter({ windowMs: 60_000, max: 2, message: 'Limit reached' }),
    (_req, res) => res.json({ success: true })
  );

  let limitedServer;
  await new Promise((resolve) => {
    limitedServer = testApp.listen(0, '127.0.0.1', resolve);
  });

  try {
    const { port } = limitedServer.address();
    const url = `http://127.0.0.1:${port}/limited`;

    assert.equal((await fetch(url)).status, 200);
    assert.equal((await fetch(url)).status, 200);
    const third = await fetch(url);
    assert.equal(third.status, 429);
    const thirdBody = await third.json();
    assert.equal(thirdBody.success, false);
    assert.equal(thirdBody.error.code, 'RATE_LIMITED');
  } finally {
    await new Promise((resolve) => limitedServer.close(resolve));
  }
});

test('Rejects XSS/unsafe logoUrl protocols and sets no-store header on ZIP downloads', async () => {
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Sec Tester',
      email: 'sectester@example.com',
      password: 'Password123!',
    }),
  });
  assert.equal(regRes.status, 201);
  const { token } = (await regRes.json()).data;

  const xssBuild = await fetch(`${baseUrl}/builds`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: 'XSS Store',
      store: {
        name: 'XSS Store',
        currency: 'USD',
        theme: '#6366F1',
        logoUrl: 'javascript:alert(document.cookie)',
      },
      modules: ['products'],
    }),
  });
  assert.equal(xssBuild.status, 400);

  const genRes = await fetch(`${baseUrl}/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      store: { name: 'Sec Store', currency: 'USD', theme: '#6366F1' },
      modules: ['products'],
    }),
  });
  assert.equal(genRes.status, 201);
  const { downloadToken } = (await genRes.json()).data;

  const dlRes = await fetch(`${baseUrl}/download/${downloadToken}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(dlRes.status, 200);
  assert.equal(dlRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(dlRes.headers.get('cache-control'), 'no-store');
});
