import { application } from '../shared/server.js';
import { verifyToken } from '../middlewares/auth.middlewares.js';
import warnings from './routes/warnings.js';
import tickets from './routes/tickets.js';

export const app = application('notificacoes-ocorrencias');
app.use('/warnings', verifyToken, warnings);
app.use('/tickets', verifyToken, tickets);
