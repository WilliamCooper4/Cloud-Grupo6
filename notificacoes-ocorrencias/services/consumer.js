import { log } from '../../shared/logging.js';
import amqp from 'amqplib';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { recordAlert } from './notificacoes-ocorrencias.js';

const queue = 'smartwater.consumo.anormal';

export async function consume(url) {
  while (true) {
    let connection;
    try {
      connection = await amqp.connect(url, { timeout: 8000 });
      connection.on('error', () => connection.close().catch(() => {}));
      const channel = await connection.createChannel();
      channel.on('error', () => log('ERROR', 'rabbitmq.channel.error'));
      const closed = once(channel, 'close').catch(() => {});
      await channel.assertQueue(queue, { durable: true });
      await channel.prefetch(1);
      await channel.consume(queue, async message => {
        if (!message) return connection.close().catch(() => {});
        try {
          const event = JSON.parse(message.content.toString());
          if (await recordAlert(event)) channel.ack(message);
          else channel.reject(message, false);
        } catch (error) {
          const retry = !(error instanceof SyntaxError);
          log('ERROR', 'alert.failed', { errorType: error.name, retry });
          if (retry) await delay(3000);
          try { channel.nack(message, false, retry); } catch { /* Requeued on disconnect. */ }
        }
      });
      await closed;
      log('WARN', 'rabbitmq.disconnected');
    } catch (error) {
      log('WARN', 'rabbitmq.retry', { errorType: error.name });
    } finally {
      if (connection) await connection.close().catch(() => {});
    }
    await delay(5000);
  }
}
