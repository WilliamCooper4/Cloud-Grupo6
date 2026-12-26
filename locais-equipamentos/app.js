import { application } from '../shared/server.js';
import locations from './routes/locations.js';
import graphql from './routes/graphql.js';
import controllers from './routes/controllers.js';
import counters from './routes/counters.js';
import { Local, Counter } from './models/index.js';

export const app = application('locais-equipamentos');
app.use('/locations', locations);
app.use('/graphql', graphql);
app.use('/controllers', controllers);
app.use('/counters', counters);

function exists(key, lookup) {
  return async (req, res) => {
    if (!process.env[key] || req.get('X-Service-Key') !== process.env[key]) return res.sendStatus(403);
    const id = req.body?.id;
    if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)) return res.sendStatus(400);
    const result = await lookup(id);
    res.json({ exists: Boolean(result), ...(key === 'READINGS_LINK' && { userId: result?.userId ?? null }) });
  };
}

app.post('/internal/user-locations', exists('USERS_LINK', id => Local.exists({ userId: id })));
app.post('/internal/counter', exists('READINGS_LINK', async id => {
  const counter = await Counter.findById(id).lean();
  if (!counter) return null;
  const local = /^[a-f0-9]{24}$/i.test(counter.id_local) ? await Local.findById(counter.id_local).lean() : null;
  return { userId: local?.userId };
}));
