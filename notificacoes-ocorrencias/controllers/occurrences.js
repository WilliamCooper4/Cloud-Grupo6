import { execute } from '../services/notificacoes-ocorrencias.js';

export async function occurrence(req, res, next) {
  try {
    const data = await execute(req);
    if (!data) return res.status(404).json({ success: false, msg: 'Not found' });
    if (req.method === 'DELETE') return res.sendStatus(204);
    res.status(req.method === 'POST' ? 201 : 200).json({ success: true, data });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError')
      return res.status(400).json({ success: false, msg: 'Invalid data' });
    if ([400, 401, 403, 404].includes(error.status))
      return res.status(error.status).json({ success: false, msg: error.message });
    next(error);
  }
}
