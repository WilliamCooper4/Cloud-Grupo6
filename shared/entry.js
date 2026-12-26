import { start } from './server.js';
const { app } = await import('../' + process.env.DOMAIN + '/app.js');
await start(app);
if (process.env.DOMAIN === 'notificacoes-ocorrencias') {
  const { consume } = await import('../notificacoes-ocorrencias/services/consumer.js');
  void consume(process.env.AMQP_URL);
}
