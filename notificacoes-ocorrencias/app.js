import { application } from '../shared/server.js';
import warnings from './routes/warnings.js';
import tickets from './routes/tickets.js';

export const app = application();
app.use('/warnings', warnings);
app.use('/tickets', tickets);
