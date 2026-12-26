export default {
  reading({ leitura, id_contador }) {
    if (!id_contador) return { error: 'Id not found' };
    if (leitura == null || (typeof leitura === 'string' && !leitura.trim()))
      return { error: 'Leitura is required' };
    if (!['number', 'string'].includes(typeof leitura) || !Number.isFinite(Number(leitura)))
      return { error: 'Invalid reading' };
    return { data: { leitura: Number(leitura), id_contador } };
  },
  period({ month, year }) {
    const now = new Date();
    const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const m = Number(month || previous.getUTCMonth() + 1);
    const y = Number(year || previous.getUTCFullYear());
    if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y) || y < 1000 || y > 9999)
      return { error: 'Invalid month or year' };
    return { start: Date.UTC(y, m - 1, 1), end: Date.UTC(y, m, 1) };
  }
};
