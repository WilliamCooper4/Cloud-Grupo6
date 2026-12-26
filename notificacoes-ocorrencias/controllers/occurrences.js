import service from '../services/notificacoes-ocorrencias.js';

export function occurrence(req, res) {
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  const resource = req.baseUrl.slice(1).toLowerCase();
  res.status(service[resource]({ method, id: req.params.id })).end();
}
