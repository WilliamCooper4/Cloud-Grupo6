import { tasks } from './tasks.js';

export async function runTask(service, action, input = {}) {
  if (process.env.SWARM_MODE !== 'true') return tasks[service][action](input);
  try {
    const response = await fetch(`http://${service}:4000/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(10000),
      redirect: 'error'
    });
    if (response.ok) return await response.json();
  } catch {
    // Never log payloads containing passwords or user data.
  }
  throw new WorkerUnavailable(service);
}

export class WorkerUnavailable extends Error {
  constructor(service) {
    super(`Service unavailable: ${service}`);
  }
}
