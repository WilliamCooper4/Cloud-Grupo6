from unittest.mock import patch
from threading import Event
from pymongo import MongoClient
from controllers import Readings
from models import Reading
from alerts import publish_loop

db = MongoClient("mongodb://mongo").test
config = {"AMQP_URL": "amqp://test:test@rabbitmq:5672"}
with patch("controllers.check_counter", return_value="1" * 24):
    for value in (100, 120):
        Readings(db.leituras, config).create(Reading(leitura=value, id_contador="2" * 24))
publish_loop(db.leituras, config, Event())
