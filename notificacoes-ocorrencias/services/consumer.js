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
      channel.on('error', () => console.warn('RabbitMQ channel error'));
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
          console.warn('Alert processing failed', error.name);
          if (retry) await delay(3000);
          try { channel.nack(message, false, retry); } catch { /* Requeued on disconnect. */ }
        }
      });
      await closed;
    } catch (error) {
      console.warn('RabbitMQ reconnect', error.code || error.name);
    } finally {
      if (connection) await connection.close().catch(() => {});
    }
    await delay(5000);
  }
}
