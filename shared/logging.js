import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

const context = new AsyncLocalStorage();
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function requestId() {
  return context.getStore()?.requestId;
}

export function log(level, event, fields = {}) {
  const { service = process.env.DOMAIN, requestId } = context.getStore() ?? {};
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), level, service, requestId, event, ...fields }));
}

// Only emit known route names, never arbitrary URL segments or query strings.
function routeName(path) {
  const [base, action, ...rest] = path.toLowerCase().slice(1).split('/');
  if (base === 'docs') return '/docs';
  if (!rest.length && base === 'internal' && ['user-locations', 'counter', 'query', 'remove'].includes(action))
    return '/internal/' + action;
  if (rest.length || !['users', 'locations', 'controllers', 'counters', 'readings', 'warnings',
    'tickets', 'graphql', 'health'].includes(base)) return 'unknown';
  if (!action) return '/' + base;
  if (base === 'users' && ['login', 'register', 'refresh', 'logout'].includes(action)) return '/users/' + action;
  return '/' + base + '/:id';
}

export function httpLogging(service) {
  return (req, res, next) => {
    const incoming = req.get('X-Request-ID');
    const id = service !== 'gateway' && uuid.test(incoming) ? incoming : randomUUID();
    const scope = { service, requestId: id };
    const start = performance.now();
    const route = routeName(req.path);
    res.setHeader('X-Request-ID', id);
    res.once('close', () => {
      const status = res.writableFinished ? res.statusCode : null;
      if (route === '/health' && status === 200) return;
      const level = status === null || status >= 500 ? 'ERROR' : status >= 400 ? 'WARN' : 'INFO';
      const denied = status === 401 || status === 403 || (route === '/users/login' && status === 400);
      log(level, !status ? 'http.aborted' : denied ? 'auth.denied' : 'http.request', {
        ...scope, method: req.method, route, status, durationMs: Math.round(performance.now() - start)
      });
    });
    context.run(scope, next);
  };
}

export function databaseError(error) {
  if (/^(Mongo|Mongoose)/.test(error?.name)) log('ERROR', 'database.error', { errorType: error.name });
}
