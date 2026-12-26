import { readFileSync } from 'node:fs';

if (process.env.CONFIG_FILE) {
  Object.assign(process.env, JSON.parse(readFileSync(process.env.CONFIG_FILE, 'utf8')));
}
