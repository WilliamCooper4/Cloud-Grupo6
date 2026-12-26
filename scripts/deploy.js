import { execFileSync } from 'node:child_process';
import { configs, domains } from './config.js';

const local = process.argv.includes('--local');
const registry = process.env.SMARTWATER_REGISTRY;
if (!local && !registry) throw new Error('Set SMARTWATER_REGISTRY or use --local');
const version = String(Date.now());
const files = configs();
const env = { ...process.env, TASK_NODE_ROLE: local ? 'manager' : 'worker' };
function docker(args, input) {
  execFileSync('docker', args, { env, input, stdio: ['pipe', 'inherit', 'inherit'] });
}

for (const [role, domain] of Object.entries(domains)) {
  const image = (local ? '' : registry + '/') + 'smartwater-' + role + ':' + version;
  env[role.toUpperCase() + '_IMAGE'] = image;
  const args = role === 'readings' ? [domain] : role === 'gateway' ? ['.'] :
    ['--target', 'service', '--build-arg', 'DOMAIN=' + domain, '.'];
  docker(['build', '-q', '-t', image, ...args]);
  if (!local) docker(['push', image]);
}
for (const [role, config] of Object.entries(files)) {
  const secret = 'smartwater_' + role + '_' + version;
  env[role.toUpperCase() + '_SECRET'] = secret;
  docker(['secret', 'create', secret, '-'], role === 'rabbitmq' ? config : JSON.stringify(config));
}
docker(['stack', 'deploy', ...(local ? ['--resolve-image', 'never'] : ['--with-registry-auth']),
  '-c', 'stack.yml', 'smartwater']);
