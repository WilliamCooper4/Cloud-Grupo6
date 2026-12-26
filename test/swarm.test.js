import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { generateKeyPairSync } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { domains } from '../scripts/config.js';
import auth from '../utilizadores-auth/services/utilizadores-auth.js';
import equipment from '../locais-equipamentos/services/locais-equipamentos.js';
import express from 'express';

test('Gateway, domain services and simulated readings endpoint', async t => {
  const request = globalThis.fetch;
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  Object.assign(process.env, {
    PORT: '0', HOST: '127.0.0.1', JWT_REFRESH_SECRET: 'refresh-test-only',
    JWT_PRIVATE_KEY: keys.privateKey.export({ type: 'pkcs8', format: 'pem' }),
    JWT_PUBLIC_KEY: keys.publicKey.export({ type: 'spki', format: 'pem' }),
    READINGS_LINK: 'readings-test', USERS_LINK: 'users-test'
  });
  const readings = express();
  readings.use(express.json());
  let internalId;
  readings.post('/internal/query', (req, res) => {
    internalId = req.get('X-Request-ID');
    if (req.get('X-Service-Key') !== 'readings-test') return res.sendStatus(403);
    res.json({ [req.body.ids[0]]: [{ leitura: 0 }] });
  });
  for (const [role, domain] of Object.entries(domains)) {
    if (role === 'gateway') continue;
    const app = role === 'readings' ? readings : (await import('../' + domain + '/app.js')).app;
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    process.env[role.toUpperCase() + '_URL'] = 'http://127.0.0.1:' + server.address().port;
  }
  const { default: gateway } = await import('../init.js');
  t.after(() => gateway.close());
  if (!gateway.listening) await once(gateway, 'listening');
  const base = 'http://127.0.0.1:' + gateway.address().port;
  await t.test('Logs correlate requests without exposing client data', async ctx => {
    const entries = [];
    ctx.mock.method(console, 'log', line => entries.push(JSON.parse(line)));
    const options = { method: 'POST', headers: {
      'X-Request-ID': '11111111-2222-4333-8444-555555555555',
      'Content-Type': 'application/json', Cookie: 'private-value'
    }, body: JSON.stringify({ password: 'private-value' }) };
    const responses = await Promise.all([1, 2].map(() => request(base + '/users/login?q=private-value', options)));
    const ids = responses.map(response => response.headers.get('X-Request-ID'));
    assert.notEqual(ids[0], ids[1]);
    for (const id of ids) {
      assert.ok(id && id !== options.headers['X-Request-ID']);
      const events = entries.filter(entry => entry.requestId === id);
      assert.deepEqual(events.map(entry => entry.service).sort(), ['gateway', 'utilizadores-auth']);
      assert.ok(events.every(e => e.level === 'WARN' && e.event === 'auth.denied' &&
        e.durationMs >= 0 && e.route === '/users/login' && e.status === 400));
    }
    assert.ok(!JSON.stringify(entries).includes('private-value'));
  });

  await t.test('Swagger UI and OpenAPI cover the public Express routes', async () => {
    const groups = {
      users: ['users'], equipment: ['locations', 'controllers', 'counters', 'graphql'],
      readings: ['readings'], notifications: ['tickets', 'warnings']
    };
    const all = [];
    for (const [group, files] of Object.entries(groups)) {
      const expected = [];
      for (const file of files) {
        if (file === 'readings') {
          expected.push('post /readings', 'get /readings/{id}', 'patch /readings/{id}', 'delete /readings/{id}');
          continue;
        }
        const { default: router } = await import('../' + domains[group] + '/routes/' + file + '.js');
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
  const { Counter, Local } = await import('../locais-equipamentos/models/index.js');
  const { User } = await import('../utilizadores-auth/models/index.js');
  t.mock.method(Counter, 'create', async data => data);
  const password = 'example-password';
  const hash = await auth.hash({ password });
  t.mock.method(User, 'findOne', async () => ({ password: hash }));
  const token = jwt.sign({ sub: '1', accessAdmin: 'ADM' }, process.env.JWT_PRIVATE_KEY, { algorithm: 'RS256', expiresIn: '1h' });
  const post = (path, data) => request(base + path, {
    method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify(data)
  });

  await t.test('login verifies credentials remotely', async () => {
    assert.equal((await post('/users/login', { username: 'test', password: 'wrong' })).status, 401);
    assert.equal(await auth.compare({ password, hash }), true);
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
    assert.equal(jwt.verify((await renewed.json()).accessToken, process.env.JWT_PUBLIC_KEY).sub, '1');
    const expired = jwt.sign({ sub: '1' }, process.env.JWT_REFRESH_SECRET, { expiresIn: -1 });
    assert.equal((await send('refresh', expired)).status, 401);
    const logout = await send('logout', refreshToken);
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie'), /^jwt=;.*Expires=/i);
  });
  await t.test('protected routes, private endpoints and reading composition', async () => {
    assert.equal((await request(base + '/readings', { method: 'POST' })).status, 401);
    assert.equal((await post('/internal/query', {})).status, 404);
    assert.equal((await request(process.env.EQUIPMENT_URL + '/internal/counter', { method: 'POST' })).status, 403);
    t.mock.method(Counter, 'find', () => ({ select: () => ({ lean: async () => [{ _id: 'abc' }] }) }));
    const rows = await equipment.withReadings({ id_local: 'site' });
    assert.equal(rows[0].leituras[0].leitura, 0);
  });
  await t.test('GraphQL via gateway checks JWT, ownership, period and selection', async ctx => {
    const id = '000000000000000000000001';
    const query = 'query Site($id: ID!, $month: Int) { location(id: $id, month: $month) { nome contadores { id leituras { leitura } } } }';
    const body = { query, variables: { id, month: 3 } };
    ctx.mock.method(Local, 'findById', () => ({ lean: async () => ({ nome: 'Casa', userId: '2' }) }));
    ctx.mock.method(Counter, 'find', () => ({ select: () => ({ lean: async () => [{ _id: 'abc' }] }) }));
    assert.equal((await request(base + '/graphql', { method: 'POST' })).status, 401);
    const asUser = sub => request(base + '/graphql', {
      method: 'POST', body: JSON.stringify(body),
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' +
        jwt.sign({ sub }, process.env.JWT_PRIVATE_KEY, { algorithm: 'RS256' }) }
    }).then(r => r.json());
    assert.equal((await asUser('3')).errors[0].extensions.code, 'FORBIDDEN');
    const expected = { data: { location: { nome: 'Casa', contadores: [{ id: 'abc', leituras: [{ leitura: 0 }] }] } } };
    assert.deepEqual(await asUser('2'), expected);
    const result = await post('/graphql', body);
    assert.deepEqual(await result.json(), expected);
    assert.ok(internalId);
    assert.equal(internalId, result.headers.get('X-Request-ID'));
    const bad = await post('/graphql', { query, variables: { id, month: 13 } });
    assert.equal((await bad.json()).errors[0].extensions.code, 'BAD_USER_INPUT');
  });
  await t.test('counter must belong to exactly one site or controller', async () => {
    assert.equal((await post('/counters', { tipo: 'a', id_local: '1', id_controlo: '2' })).status, 400);
    assert.equal((await post('/counters', { tipo: 'a', id_local: '1' })).status, 201);
  });
  await t.test('notifications and worker isolation', async () => {
    const { Warning, Ticket } = await import('../notificacoes-ocorrencias/models/avisos.models.js');
    const headers = { authorization: 'Bearer ' + token };
    t.mock.method(Warning, 'find', () => ({ sort: async () => [] }));
    t.mock.method(Ticket, 'create', async data => data);
    assert.equal((await request(base + '/warnings')).status, 401);
    assert.equal((await request(base + '/warnings', { headers })).status, 200);
    assert.equal((await post('/tickets', {})).status, 400);
    const ticket = await post('/tickets', { titulo: 'Fuga', text: 'Verificar contador' });
    assert.equal(ticket.status, 201);
    assert.equal((await ticket.json()).data.userId, '1');
    process.env.NOTIFICATIONS_URL = 'http://127.0.0.1:1';
    assert.equal((await request(base + '/warnings', { headers })).status, 503);
  });
});
