import json
from observability import log
import pika

QUEUE = "smartwater.consumo.anormal"


def publish_pending(collection, channel):
    pending = collection.find({"pendingAlert": {"$type": "object"}}, {"pendingAlert": 1}).limit(100)
    for doc in pending:
        event = doc["pendingAlert"]
        channel.basic_publish(exchange="", routing_key=QUEUE, mandatory=True,
                              body=json.dumps(event).encode(),
                              properties=pika.BasicProperties(delivery_mode=2, content_type="application/json"))
        # Only clear the version confirmed by RabbitMQ, preserving concurrent corrections.
        collection.update_one({"_id": doc["_id"], "pendingAlert": event}, {"$unset": {"pendingAlert": ""}})


def publish_loop(collection, config, stop):
    while not stop.is_set():
        connection = None
        try:
            params = pika.URLParameters(config["AMQP_URL"])
            params.blocked_connection_timeout = 10
            connection = pika.BlockingConnection(params)
            channel = connection.channel()
            channel.queue_declare(queue=QUEUE, durable=True)
            channel.confirm_delivery()
            while not stop.is_set():
                publish_pending(collection, channel)
                connection.sleep(2)
        except Exception as error:
            log("WARN", "alert.publisher.retry", errorType=type(error).__name__)
            stop.wait(5)
        finally:
            if connection and connection.is_open:
                try:
                    connection.close()
                except pika.exceptions.AMQPError:
                    pass
