import { application } from '../shared/server.js';
import { verifyToken } from '../middlewares/auth.middlewares.js';
import warnings from './routes/warnings.js';
import tickets from './routes/tickets.js';

export const app = application();
app.use('/warnings', verifyToken, warnings);
app.use('/tickets', verifyToken, tickets);
