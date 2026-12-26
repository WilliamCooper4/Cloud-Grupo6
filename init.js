import './shared/config.js';
import { httpLogging, log, requestId } from './shared/logging.js';
import { request } from 'node:http';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { mountDocs } from './docs/openapi.js';
import { verifyToken } from './middlewares/auth.middlewares.js';

const app = express();
app.use(httpLogging('gateway'));
app.use(helmet(), cors({ exposedHeaders: ['X-Request-ID'], origin: 'http://localhost:5173', credentials: true }));
app.use(rateLimit({ windowMs: 900000, limit: 100, message: 'Too many requests, try again later' }));
app.get('/health', (req, res) => res.sendStatus(200));
mountDocs(app);

const domains = {
  users: ['users'], equipment: ['locations', 'counters', 'controllers', 'graphql'],
  readings: ['readings'], notifications: ['tickets', 'warnings']
};

function forward(domain, req, res) {
  const headers = { 'X-Request-ID': requestId() };
  for (const key of ['content-type', 'content-length', 'accept', 'authorization']) {
    if (req.headers[key]) headers[key] = req.headers[key];
  }
  if (domain === 'users' && req.headers.cookie) headers.cookie = req.headers.cookie;
  const target = new URL(process.env[domain.toUpperCase() + '_URL']);
  const upstream = request({
    hostname: target.hostname, port: target.port, method: req.method,
    path: req.originalUrl, headers, signal: AbortSignal.timeout(30000)
  }, response => {
    res.status(response.statusCode);
    for (const key of ['content-type', 'set-cookie', 'cache-control', 'location']) {
      if (response.headers[key]) res.setHeader(key, response.headers[key]);
    }
    response.on('error', () => res.destroy());
    response.pipe(res);
  });
  upstream.on('error', error => {
    log('ERROR', 'upstream.error', { domain, errorType: error.name });
    if (res.headersSent) return res.destroy();
    res.status(503).json({ success: false, msg: 'Service unavailable' });
  });
  req.on('aborted', () => upstream.destroy());
  req.pipe(upstream);
}

for (const [domain, prefixes] of Object.entries(domains)) {
  app.use(prefixes.map(prefix => '/' + prefix), (req, res, next) => {
    if (!req.originalUrl.startsWith('/')) return res.sendStatus(400);
    const open = (domain === 'users' && req.method === 'POST'
      && /^\/(login|register|refresh|logout)\/?$/i.test(req.path));
    if (open) return next();
    verifyToken(req, res, next);
  }, (req, res) => forward(domain, req, res));
}

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
export default app.listen(Number(process.env.PORT ?? 3000), process.env.HOST || '0.0.0.0');
