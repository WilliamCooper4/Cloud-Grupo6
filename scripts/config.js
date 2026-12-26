import { parseEnv } from 'node:util';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { generateKeyPairSync, randomBytes, createPublicKey } from 'node:crypto';

export const domains = {
  gateway: 'gateway', users: 'utilizadores-auth', equipment: 'locais-equipamentos',
  readings: 'leituras-consumo', notifications: 'notificacoes-ocorrencias'
};

export function configs(local = false) {
  const env = parseEnv(readFileSync('.env', 'utf8'));
  mkdirSync('.runtime', { recursive: true, mode: 0o700 });
  const path = '.runtime/signing.pem';
  if (!existsSync(path)) {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    writeFileSync(path, privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 });
  }
  const JWT_PRIVATE_KEY = readFileSync(path, 'utf8');
  const JWT_PUBLIC_KEY = createPublicKey(JWT_PRIVATE_KEY).export({ type: 'spki', format: 'pem' });
  const USERS_LINK = randomBytes(32).toString('hex');
  const READINGS_LINK = randomBytes(32).toString('hex');
  const urls = {};
  const files = {};
  for (const [index, [role, name]] of Object.entries(domains).entries()) {
    const port = index ? 4100 + index : 3000;
    urls[role] = local ? 'http://127.0.0.1:' + port : 'http://' + name + ':4000';
    files[role] = local ? { HOST: '127.0.0.1', PORT: String(port) } : {};
    if (!index) continue;
    const password = env['DB_PASSWORD_' + role.toUpperCase()] || env.worker_Pass;
    if (!password || !env.DB_NAME) throw new Error('Missing DB configuration for ' + role);
    Object.assign(files[role], {
      DB_URI: env.DB_URI || 'mongodb://cluster0-shard-00-00.5nskp.mongodb.net:27017,cluster0-shard-00-01.5nskp.mongodb.net:27017,cluster0-shard-00-02.5nskp.mongodb.net:27017/?tls=true&replicaSet=atlas-k6956v-shard-0&authSource=admin',
      DB_NAME: env.DB_NAME, DB_USER: 'worker_' + role, DB_PASSWORD: password
    });
  }
  if (!env.JWT_REFRESH_SECRET) throw new Error('Missing JWT_REFRESH_SECRET');
  Object.assign(files.gateway, { JWT_PUBLIC_KEY, USERS_URL: urls.users, EQUIPMENT_URL: urls.equipment,
    READINGS_URL: urls.readings, NOTIFICATIONS_URL: urls.notifications });
  Object.assign(files.users, { JWT_PUBLIC_KEY, JWT_PRIVATE_KEY, USERS_LINK, EQUIPMENT_URL: urls.equipment });
  for (const key of ['JWT_REFRESH_SECRET', 'EMAIL_SERVICE', 'EMAIL_USER', 'EMAIL_PASS', 'C_CLOUD_NAME', 'C_API_KEY', 'C_API_SECRET'])
    files.users[key] = env[key];
  Object.assign(files.equipment, { JWT_PUBLIC_KEY, USERS_LINK, READINGS_LINK, READINGS_URL: urls.readings });
  Object.assign(files.readings, { JWT_PUBLIC_KEY, READINGS_LINK, EQUIPMENT_URL: urls.equipment });
  const CONSUMPTION_LIMIT = Number(env.CONSUMPTION_LIMIT || 100);
  if (!Number.isFinite(CONSUMPTION_LIMIT) || CONSUMPTION_LIMIT <= 0) throw new Error('Invalid CONSUMPTION_LIMIT');
  const brokerKey = '.runtime/rabbit-password';
  if (!existsSync(brokerKey)) writeFileSync(brokerKey, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 });
  const password = readFileSync(brokerKey, 'utf8').trim();
  const AMQP_URL = local ? env.AMQP_URL || 'amqp://guest:guest@127.0.0.1:5672' :
    'amqp://smartwater:' + password + '@rabbitmq:5672';
  Object.assign(files.readings, { AMQP_URL, CONSUMPTION_LIMIT });
  Object.assign(files.notifications, { JWT_PUBLIC_KEY, AMQP_URL });
  if (!local) files.rabbitmq = 'default_user = smartwater\ndefault_pass = ' + password + '\n';
  return files;
}
