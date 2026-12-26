import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { app } from './notificacoes-ocorrencias/app.js';
import { consume } from './notificacoes-ocorrencias/services/consumer.js';
import { recordAlert } from './notificacoes-ocorrencias/services/notificacoes-ocorrencias.js';

const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.JWT_PUBLIC_KEY = keys.publicKey.export({ type: 'spki', format: 'pem' });
await mongoose.connect('mongodb://mongo/test', { autoCreate: false, autoIndex: false });
const server = app.listen(0, '127.0.0.1');
void consume('amqp://test:test@rabbitmq:5672');
const owner = '1'.repeat(24);
const staff = '3'.repeat(24);
const other = '4'.repeat(24);
async function api(sub, method, path, status, data) {
  const token = jwt.sign({ sub, accessAdmin: sub === staff ? 'MNT' : 'USR' }, keys.privateKey, { algorithm: 'RS256' });
  const result = await fetch('http://127.0.0.1:' + server.address().port + path, {
    method, headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify(data)
  });
  const body = await result.text();
  assert.equal(result.status, status, method + ' ' + path + ' ' + body);
  if (body) return JSON.parse(body).data;
}

let alerts = [];
for (let i = 0; i < 60 && !alerts.length; i++) {
  await delay(500);
  alerts = await api(owner, 'GET', '/warnings', 200);
}
assert.equal(alerts.length, 1);
const alert = alerts[0];
assert.equal(alert.leitura, 120);
await recordAlert(alert);
assert.equal((await api(staff, 'GET', '/warnings', 200)).length, 1);
await api(other, 'GET', '/warnings/' + alert._id, 404);
await api(owner, 'DELETE', '/warnings/' + alert._id, 403);
const data = { titulo: 'Fuga', text: 'Contador' };
await api(other, 'POST', '/tickets', 404, { ...data, warningId: alert._id });
const ticket = await api(owner, 'POST', '/tickets', 201, { ...data, warningId: alert._id });
const path = '/tickets/' + ticket._id;
await api(other, 'GET', path, 404);
await api(owner, 'PATCH', path, 400, { estado: 'resolvido' });
await api(owner, 'PUT', path, 200, data);
await api(staff, 'PATCH', path, 200, { estado: 'resolvido' });
assert.equal((await api(owner, 'GET', path, 200)).estado, 'resolvido');
await api(owner, 'DELETE', path, 204);
const manual = await api(staff, 'POST', '/warnings', 201, { ...data, userId: owner });
const warning = '/warnings/' + manual._id;
await api(staff, 'PUT', warning, 200, data);
await api(staff, 'PATCH', warning, 200, { visivel: false });
await api(owner, 'GET', warning, 404);
await api(staff, 'DELETE', warning, 204);
console.log('PASS: Python -> MongoDB -> RabbitMQ -> avisos, CRUD, JWT and isolation');
process.exit(0);
