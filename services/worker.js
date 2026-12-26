import express from 'express';
import { tasks } from './tasks.js';

export function createWorker(name) {
  if (!Object.hasOwn(tasks, name)) throw new Error('Unknown worker');
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.get('/health', (req, res) => res.sendStatus(200));
  app.post('/:action', async (req, res) => {
    const { action } = req.params;
    if (!Object.hasOwn(tasks[name], action)) return res.sendStatus(404);
    try {
      res.json(await tasks[name][action](req.body));
    } catch {
      res.sendStatus(400);
    }
  });
  return app;
}

if (process.env.WORKER) createWorker(process.env.WORKER).listen(4000, '0.0.0.0');
