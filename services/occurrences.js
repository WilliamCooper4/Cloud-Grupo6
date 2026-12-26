import { runTask } from './client.js';

export async function occurrence(req, res) {
  const resource = req.baseUrl.slice(1).toLowerCase();
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  const status = await runTask('notificacoes-ocorrencias', resource, { method, id: req.params.id });
  res.status(status).end();
}
