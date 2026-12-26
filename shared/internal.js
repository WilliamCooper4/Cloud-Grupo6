import { log, requestId } from './logging.js';

export class WorkerUnavailable extends Error {}

export async function internal(domain, path, body, credential) {
  try {
    const url = process.env[domain.toUpperCase() + '_URL'];
    const response = await fetch(url + path, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { 'X-Request-ID': requestId() ?? '', 'Content-Type': 'application/json', 'X-Service-Key': process.env[credential] },
      body: JSON.stringify(body)
    });
    if (response.ok) return await response.json();
    if (response.status === 422) throw new RangeError('Invalid month or year');
    log('ERROR', 'upstream.error', { domain, status: response.status });
  } catch (error) {
    if (error instanceof RangeError) throw error;
    log('ERROR', 'upstream.error', { domain, errorType: error.name });
  }
  throw new WorkerUnavailable(domain);
}
