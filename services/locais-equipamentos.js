export default {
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
