import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { createWorker } from '../services/worker.js';
import { tasks } from '../services/tasks.js';
import { runTask } from '../services/client.js';

test('Gateway and four isolated HTTP workers', async t => {
  const endpoints = new Map();
  const request = globalThis.fetch;
  for (const name of Object.keys(tasks)) {
    const server = createWorker(name).listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    endpoints.set(name, 'http://127.0.0.1:' + server.address().port);
  }
  // Resolve Swarm DNS names to ephemeral loopback ports for this test.
  t.mock.method(globalThis, 'fetch', (url, options) => {
    const { hostname, pathname } = new URL(url);
    assert.ok(endpoints.has(hostname));
    return request(endpoints.get(hostname) + pathname, options);
  });
  Object.assign(process.env, {
    SWARM_MODE: 'true', PORT: '0', HOST: '127.0.0.1', SECRET: 'test-only',
    JWT_REFRESH_SECRET: 'refresh-test-only',
    DOTENV_CONFIG_PATH: 'test/nonexistent.env'
  });
  t.mock.method(mongoose, 'connect', async () => {});
  const { default: gateway } = await import('../init.js');
  t.after(() => gateway.close());
  if (!gateway.listening) await once(gateway, 'listening');
  const base = 'http://127.0.0.1:' + gateway.address().port;
  await t.test('Swagger UI and OpenAPI cover the public Express routes', async () => {
    const groups = {
      users: ['users'], equipment: ['locations', 'controllers', 'counters'],
      readings: ['readings'], notifications: ['tickets', 'warnings']
    };
    const all = [];
    for (const [group, files] of Object.entries(groups)) {
      const expected = [];
      for (const file of files) {
        const { default: router } = await import('../routes/' + file + '.js');
        for (const { route } of router.stack) {
          if (!route) continue;
          const path = ('/' + file + route.path).replace(/\/$/, '').replace(/:(\w+)/g, '{$1}');
          for (const method of Object.keys(route.methods)) expected.push(method + ' ' + path);
        }
      }
      all.push(...expected);
      await check('/docs/' + group, expected);
    }
    await check('/docs', all);

    async function check(path, expected) {
      const url = base + path;
      assert.match(await (await request(url)).text(), /swagger-ui-bundle/);
      const js = await (await request(url + '/swagger-ui-init.js')).text();
      assert.ok(js.includes(path + '/openapi.json'));
      const doc = await (await request(url + '/openapi.json')).json();
      const operations = Object.entries(doc.paths).flatMap(([route, methods]) =>
        Object.keys(methods).map(method => method + ' ' + route));
      assert.deepEqual(operations.sort(), expected.sort());
    }
  });
  const { Counter, Leitura, User } = await import('../models/db.config.js');
  t.mock.method(Counter, 'findById', async () => ({ _id: 'abc' }));
  t.mock.method(Leitura, 'create', async data => data);
  t.mock.method(Counter, 'create', async data => data);
  const password = 'example-password';
  const hash = await runTask('utilizadores-auth', 'hash', { password });
  t.mock.method(User, 'findOne', async () => ({ password: hash }));
  const token = jwt.sign({ sub: '1', accessAdmin: 'ADM' }, process.env.SECRET);
  const post = (path, data) => request(base + path, {
    method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify(data)
  });

  await t.test('login verifies credentials remotely', async () => {
    assert.equal((await post('/users/login', { username: 'test', password: 'wrong' })).status, 401);
    assert.equal(await runTask('utilizadores-auth', 'compare', { password, hash }), true);
  });
  await t.test('login, refresh, expiry and logout use the same jwt cookie', async () => {
    const user = { _id: '1', password: hash, save: async () => {} };
    User.findOne.mock.mockImplementation(async () => user);
    t.mock.method(User, 'updateOne', async () => ({}));
    const login = await post('/users/login', { username: 'test', password });
    assert.equal(login.status, 200);
    const { refreshToken } = await login.json();
    assert.ok(login.headers.get('set-cookie').startsWith('jwt=' + refreshToken + ';'));
    const send = (route, value) => request(base + '/users/' + route, {
      method: 'POST', headers: { cookie: 'jwt=' + value }
    });
    const renewed = await send('refresh', refreshToken);
    assert.equal(renewed.status, 200);
    assert.equal(jwt.verify((await renewed.json()).accessToken, process.env.SECRET).sub, '1');
    const expired = jwt.sign({ sub: '1' }, process.env.JWT_REFRESH_SECRET, { expiresIn: -1 });
    assert.equal((await send('refresh', expired)).status, 401);
    const logout = await send('logout', refreshToken);
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie'), /^jwt=;.*Expires=/i);
  });
  await t.test('gateway authenticates and persists readings', async () => {
    assert.equal((await request(base + '/readings', { method: 'POST' })).status, 401);
    const r = await post('/readings', { leitura: '0', id_contador: 'abc' });
    assert.equal(r.status, 201);
    assert.equal((await r.json()).data.leitura, 0);
    assert.equal((await post('/readings', { leitura: 'abc', id_contador: 'abc' })).status, 400);
    assert.equal(Leitura.create.mock.callCount(), 1);
  });
  await t.test('counter must belong to exactly one site or controller', async () => {
    assert.equal((await post('/counters', { tipo: 'a', id_local: '1', id_controlo: '2' })).status, 400);
    assert.equal((await post('/counters', { tipo: 'a', id_local: '1' })).status, 201);
  });
  await t.test('notifications and worker isolation', async () => {
    assert.equal((await request(base + '/warnings')).status, 200);
    assert.equal((await post('/tickets', {})).status, 501);
    assert.equal((await request(endpoints.get('leituras-consumo') + '/hash', { method: 'POST' })).status, 404);
    endpoints.delete('notificacoes-ocorrencias');
    assert.equal((await request(base + '/warnings')).status, 503);
  });
});
