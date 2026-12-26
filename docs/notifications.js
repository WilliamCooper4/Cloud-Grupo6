export function addNotifications(spec) {
  for (const [resource, tag] of [['warnings', 'Avisos'], ['tickets', 'Tickets']]) {
    const warning = resource === 'warnings';
    const base = '/' + resource;
    const item = base + '/{id}';
    spec.paths[base] = {};
    spec.paths[item] = {};
    for (const [path, method, summary] of [
      [base, 'get', 'Listar'], [base, 'post', 'Criar'], [item, 'get', 'Consultar'],
      [item, 'put', 'Substituir'], [item, 'patch', 'Alterar'], [item, 'delete', 'Eliminar']
    ]) {
      const status = method === 'post' ? 201 : method === 'delete' ? 204 : 200;
      const operation = {
        summary: summary + ' · ' + tag, tags: [tag], security: [{ bearerAuth: [] }],
        description: warning ? 'ADM/MNT gerem avisos. Os restantes utilizadores consultam os seus avisos visíveis.' :
          'Cada utilizador gere os seus tickets. ADM/MNT podem gerir todos e alterar o estado.',
        responses: { [status]: { description: status === 204 ? 'Eliminado' : 'Resultado em data' } }
      };
      for (const code of [400, 401, 403, 404, 429, 500, 503])
        operation.responses[code] = { $ref: '#/components/responses/Error' + code };
      if (path === item) operation.parameters = [{ $ref: '#/components/parameters/Id' }];
      if (['post', 'put', 'patch'].includes(method)) {
        const properties = {
          titulo: { type: 'string', maxLength: 150 }, text: { type: 'string', maxLength: 4000 }
        };
        if (warning) properties.visivel = { type: 'boolean', default: true };
        else properties.estado = { type: 'string', enum: ['aberto', 'em_tratamento', 'resolvido'], description: 'Só ADM/MNT' };
        if (method === 'post') {
          properties.userId = { type: 'string', description: 'Opcional, só ADM/MNT' };
          if (!warning) properties.warningId = { type: 'string', description: 'Aviso visível do titular' };
        }
        const schema = { type: 'object', additionalProperties: false, minProperties: 1, properties };
        if (method !== 'patch') schema.required = ['titulo', 'text'];
        operation.requestBody = { required: true, content: {
          'application/json': { schema, example: { titulo: 'Consumo elevado', text: 'Verificar contador' } }
        } };
      }
      spec.paths[path][method] = operation;
    }
  }
}
