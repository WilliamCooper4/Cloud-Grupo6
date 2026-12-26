import { Warning, Ticket } from '../models/avisos.models.js';

const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

export async function execute({ method, baseUrl, user, params: { id }, body }) {
  const warning = baseUrl.toLowerCase() === '/warnings';
  const Model = warning ? Warning : Ticket;
  const staff = ['ADM', 'MNT'].includes(user.accessAdmin);
  if (!user.sub || typeof user.sub !== 'string') fail(401, 'Invalid subject');
  if (id && !validId(id)) fail(400, 'Invalid ID');
  const scope = staff ? {} : { userId: user.sub };
  const filter = { ...scope, ...(id && { _id: id }) };
  if (warning && !staff) filter.visivel = true;
  if (method === 'GET' || method === 'HEAD')
    return id ? Model.findOne(filter) : Model.find(filter).sort({ createdAt: -1 });
  if (warning && !staff) fail(403, 'Staff only');
  if (method === 'DELETE') return Model.findOneAndDelete(filter);

  const creating = method === 'POST';
  const allowed = ['titulo', 'text'];
  if (staff) allowed.push(warning ? 'visivel' : 'estado');
  if (creating && staff) allowed.push('userId');
  if (creating && !warning) allowed.push('warningId');
  if (!body || !Object.keys(body).length || Object.keys(body).some(k => !allowed.includes(k)))
    fail(400, 'Invalid fields');
  for (const key of ['titulo', 'text']) {
    if ((method !== 'PATCH' || key in body) && typeof body[key] !== 'string')
      fail(400, 'Expected titulo and text');
  }
  if ('visivel' in body && typeof body.visivel !== 'boolean') fail(400, 'Invalid visivel');
  if ('estado' in body && typeof body.estado !== 'string') fail(400, 'Invalid estado');
  if ('userId' in body && !validId(body.userId)) fail(400, 'Invalid userId');
  if (creating) {
    const userId = body.userId ?? user.sub;
    if ('warningId' in body) {
      if (!validId(body.warningId)) fail(400, 'Invalid warningId');
      if (!await Warning.exists({ _id: body.warningId, userId, visivel: true }))
        fail(404, 'Warning not found');
    }
    return Model.create({ ...body, userId });
  }
  if (method === 'PUT' && staff) {
    if (warning) body.visivel ??= true;
    else body.estado ??= 'aberto';
  }
  return Model.findOneAndUpdate(filter, { $set: body }, { returnDocument: 'after', runValidators: true });
}

export async function recordAlert(event) {
  if (!event || !validId(event.readingId) || !validId(event.id_contador) ||
      !(event.userId === null || validId(event.userId)) ||
      !Number.isFinite(event.leitura) || !Number.isFinite(event.limite) ||
      event.leitura <= event.limite) return false;
  const { readingId, id_contador, userId, leitura, limite } = event;
  // The reading ID is also the warning ID, so concurrent deliveries converge.
  await Warning.updateOne({ _id: readingId }, { $setOnInsert: {
    readingId, id_contador, userId, leitura, limite, visivel: true,
    titulo: 'Consumo anormal', text: 'Contador ' + id_contador + ': ' + leitura + ' acima do limite ' + limite + '.',
    createdAt: new Date(), updatedAt: new Date()
  } }, { upsert: true, timestamps: false });
  return true;
}
