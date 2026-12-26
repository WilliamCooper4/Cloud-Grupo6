import express from 'express';
import { mountDocs } from './docs/openapi.js';
import { WorkerUnavailable } from './services/client.js';
import helmet from 'helmet';
import 'dotenv/config';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { v2 as cloudinary } from 'cloudinary';

const limiter= rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests, try again later"
})

cloudinary.config({
  cloud_name: process.env.C_CLOUD_NAME,
  api_key: process.env.C_API_KEY,
  api_secret: process.env.C_API_SECRET
})

import usersRouter from './routes/users.js';
import locationsRouter from './routes/locations.js';
import warningsRouter from './routes/warnings.js';
import ticketsRouter from './routes/tickets.js';
import readingsRouter from './routes/readings.js';
import controllersRouter from './routes/controllers.js';
import countersRouter from './routes/counters.js'

const app = express();

const host = process.env.HOST || 'localhost';
const port = process.env.PORT || 3000;

app.use(helmet());
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, msg: "Invalid JSON" });
  }
  next(err);
});

app.use(limiter);
mountDocs(app);

app.use('/users', usersRouter);
app.use('/locations', locationsRouter);
app.use('/warnings', warningsRouter);
app.use('/tickets', ticketsRouter);
app.use('/readings', readingsRouter);
app.use('/controllers', controllersRouter);
app.use('/counters', countersRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (!(err instanceof WorkerUnavailable)) return next(err);
  res.status(503).json({ success: false, msg: err.message });
});

export default app.listen(port, host, () => {
  console.log(`App listening at http://${host}:${port}`);
});
