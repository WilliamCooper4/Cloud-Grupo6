import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { configs, domains } from './config.js';

const children = [];
function stop() {
  for (const child of children) child.kill();
}
for (const [role, config] of Object.entries(configs(true))) {
  const path = '.runtime/' + role + '.json';
  writeFileSync(path, JSON.stringify(config), { mode: 0o600 });
  const python = role === 'readings';
  const args = python ? ['-m', 'uvicorn', 'main:app', '--no-access-log', '--app-dir', 'leituras-consumo',
    '--host', '127.0.0.1', '--port', config.PORT] : [role === 'gateway' ? 'init.js' : 'shared/entry.js'];
  const child = spawn(python ? 'python' : process.execPath, args, {
    env: { ...process.env, CONFIG_FILE: path, DOMAIN: domains[role] }, stdio: 'inherit'
  });
  children.push(child);
  child.on('error', error => { console.error(error.message); process.exitCode = 1; stop(); });
  child.on('exit', code => { if (code) process.exitCode = code; stop(); });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
