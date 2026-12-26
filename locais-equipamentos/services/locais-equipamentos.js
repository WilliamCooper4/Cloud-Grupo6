import { Counter } from '../models/index.js';
import { internal } from '../../shared/internal.js';

export default {
  canReadLocation(user, location) {
    return ['ADM', 'MNT'].includes(user.accessAdmin) || user.sub === location.userId;
  },
  async withReadings(filter, options = {}) {
    const counters = await Counter.find(filter).select('-id_local -id_controlo -__v').lean();
    if (!counters.length) return [];
    const ids = counters.map(c => String(c._id));
    const groups = await internal('readings', '/internal/query', { ids, ...options }, 'READINGS_LINK');
    return counters.map(c => ({ ...c, leituras: groups[c._id] || [] }));
  },
  async removeCounters(filter) {
    const counters = await Counter.find(filter).select('_id').lean();
    if (!counters.length) return;
    const ids = counters.map(c => String(c._id));
    await internal('readings', '/internal/remove', { ids }, 'READINGS_LINK');
    await Counter.deleteMany({ ...filter, _id: { $in: ids } });
  },
  counter({ tipo, id_local, id_controlo, editing }) {
    if ((id_local && id_controlo) || (!editing && !id_local && !id_controlo))
      return { error: 'BAD Request: You can only have one id' };
    if (!editing && !tipo) return { error: 'BAD Request: We need to submit one type' };
    const data = {};
    if (tipo) data.tipo = tipo;
    if (id_local || id_controlo) {
      data.id_local = id_local || null;
      data.id_controlo = id_controlo || null;
    }
    return { data };
  },
  location({ nome, local, domain, userId, controllerId }) {
    return { nome, local, domain, userId, controllerId };
  },
  controller({ nome, local, domain, controllerId }) {
    return { nome, local, domain, controllerId: controllerId || null };
  }
};
