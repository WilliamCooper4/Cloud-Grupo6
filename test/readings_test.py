from observability import http_logging, logger
from pymongo.errors import OperationFailure
import json
import unittest
from unittest.mock import MagicMock, patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from cryptography.hazmat.primitives.asymmetric.rsa import generate_private_key
from bson import ObjectId
from controllers import Readings
from routes import routes
from services import monthly_range
import jwt
import time


class ReadingApi(unittest.TestCase):
    def setUp(self):
        key = generate_private_key(public_exponent=65537, key_size=2048)
        self.config = {"JWT_PUBLIC_KEY": key.public_key(), "READINGS_LINK": "test"}
        self.db = MagicMock()
        app = FastAPI()
        app.middleware("http")(http_logging)
        for router in routes(Readings(self.db, self.config), self.config):
            app.include_router(router)
        self.client = TestClient(app)
        claims = {"sub": "1", "exp": int(time.time()) + 60, "accessAdmin": "ADM"}
        self.headers = {"authorization": "Bearer " + jwt.encode(claims, key, algorithm="RS256")}
        self.id = str(ObjectId())

    @patch("services.httpx.post")
    def test_logging(self, post):
        rid = "11111111-2222-4333-8444-555555555555"
        headers = {**self.headers, "X-Request-ID": rid}
        self.config["EQUIPMENT_URL"] = "http://equipment"
        post.return_value.json.return_value = {"exists": True}
        self.db.insert_one.side_effect = OperationFailure("private-detail")
        with self.assertLogs(logger, level="INFO") as logs:
            response = self.client.post("/readings?key=private-detail", headers=headers,
                                        json={"leitura": 1, "id_contador": self.id})
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.headers["X-Request-ID"], rid)
        self.assertEqual(post.call_args.kwargs["headers"]["X-Request-ID"], rid)
        entries = [json.loads(record.getMessage()) for record in logs.records]
        self.assertEqual([entry["event"] for entry in entries], ["database.error", "http.request"])
        self.assertTrue(all(entry["requestId"] == rid for entry in entries))
        self.assertNotIn("private-detail", str(entries))
        self.assertNotIn(self.id, str(entries))

    @patch("controllers.check_counter")
    def test_crud(self, check):
        def insert(doc):
            doc["_id"] = ObjectId(self.id)
        self.db.insert_one.side_effect = insert
        body = {"leitura": 0, "id_contador": self.id}
        response = self.client.post("/readings", headers=self.headers, json=body)
        self.assertEqual(response.status_code, 201)
        check.assert_called_once_with(self.config, self.id)
        path = "/readings/" + self.id
        self.db.find_one.return_value = {"_id": ObjectId(self.id), **body}
        self.assertEqual(self.client.get(path, headers=self.headers).json()["data"]["leitura"], 0)
        self.db.find_one_and_update.return_value = {"_id": ObjectId(self.id), "leitura": 10}
        self.assertEqual(self.client.patch(path, headers=self.headers, json={"leitura": 10}).status_code, 200)
        self.assertEqual(self.client.delete(path, headers=self.headers).status_code, 200)

    @patch("controllers.check_counter")
    def test_alert_threshold_and_retry(self, check):
        from alerts import publish_pending
        from models import Reading
        check.return_value = self.id
        controller = Readings(self.db, self.config)
        for value in (100, 101):
            data = controller.create(Reading(leitura=value, id_contador=self.id))["data"]
            self.assertEqual(data["Anomalo"], value > 100)
            self.assertNotIn("pendingAlert", data)
        event = controller.alert(self.id, self.id, 101, self.id)["pendingAlert"]
        self.db.find.return_value.limit.return_value = [{"_id": ObjectId(self.id), "pendingAlert": event}]
        channel = MagicMock()
        channel.basic_publish.side_effect = ConnectionError
        with self.assertRaises(ConnectionError):
            publish_pending(self.db, channel)
        self.db.update_one.assert_not_called()
        channel.basic_publish.side_effect = None
        publish_pending(self.db, channel)
        self.db.update_one.assert_called_once()

    def test_isolation(self):
        self.assertEqual(self.client.get("/readings/" + self.id).status_code, 401)
        body = {"ids": [self.id]}
        self.assertEqual(self.client.post("/internal/remove", headers=self.headers, json=body).status_code, 403)
        self.db.delete_many.assert_not_called()
        self.assertEqual(monthly_range(12, 2025)["$lt"].year, 2026)
        self.db.find.return_value = [{"id_contador": self.id, "leitura": 10}]
        response = self.client.post("/internal/query", headers={"x-service-key": "test"}, json=body)
        self.assertEqual(response.json()[self.id][0]["leitura"], 10)


if __name__ == "__main__":
    unittest.main()
