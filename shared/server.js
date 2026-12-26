import './config.js';
import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { WorkerUnavailable } from './internal.js';

export function application() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json(), cookieParser());
  app.get('/health', (req, res) => res.sendStatus(mongoose.connection.readyState === 1 ? 200 : 503));
  return app;
}

export async function start(app) {
  app.use((err, req, res, next) => {
    if (err instanceof WorkerUnavailable) return res.status(503).json({ success: false, msg: 'Service unavailable' });
    if (err.status === 400 || err.name === 'MulterError') return res.status(400).json({ success: false, msg: 'Invalid request' });
    res.sendStatus(500);
  });
  const { DB_URI, DB_NAME, DB_USER, DB_PASSWORD, PORT } = process.env;
  await mongoose.connect(DB_URI, {
    user: DB_USER, pass: DB_PASSWORD, dbName: DB_NAME, autoIndex: false, autoCreate: false,
    serverSelectionTimeoutMS: 8000, maxPoolSize: 10
  });
  return app.listen(Number(PORT || 4000), process.env.HOST || '0.0.0.0');
}
