from datetime import datetime, timezone
from fastapi import HTTPException
from bson import ObjectId
from pymongo import ReturnDocument
from services import check_counter, object_id, monthly_range


def result(doc):
    if doc is None:
        raise HTTPException(404, "Leitura not found")
    doc["_id"] = str(doc["_id"])
    doc.pop("__v", None)
    doc.pop("pendingAlert", None)
    return {"success": True, "data": doc}


class Readings:
    def __init__(self, collection, config):
        self.collection = collection
        self.config = config

    def create(self, reading):
        counter = str(object_id(reading.id_contador))
        owner = check_counter(self.config, counter)
        now = datetime.now(timezone.utc)
        doc = dict(_id=ObjectId(), leitura=reading.leitura, id_contador=counter,
                   Relatorio=None, createdAt=now, updatedAt=now)
        doc.update(self.alert(doc["_id"], counter, reading.leitura, owner))
        self.collection.insert_one(doc)
        return {**result(doc), "msg": "Leitura added"}

    def alert(self, identifier, counter, value, owner):
        limit = self.config.get("CONSUMPTION_LIMIT", 100)
        event = None
        if value > limit:
            event = dict(readingId=str(identifier), id_contador=counter, userId=owner,
                         leitura=value, limite=limit)
        return {"Anomalo": event is not None, "pendingAlert": event}

    def get(self, identifier):
        return result(self.collection.find_one({"_id": object_id(identifier)}))

    def change(self, identifier, correction):
        key = object_id(identifier)
        current = self.collection.find_one({"_id": key})
        if not current:
            raise HTTPException(404, "Leitura not found")
        changes = {"leitura": correction.leitura, "updatedAt": datetime.now(timezone.utc)}
        if correction.leitura > self.config.get("CONSUMPTION_LIMIT", 100):
            counter = current["id_contador"]
            changes.update(self.alert(key, counter, correction.leitura, check_counter(self.config, counter)))
        else:
            changes.update(Anomalo=False, pendingAlert=None)
        return result(self.collection.find_one_and_update(
            {"_id": key},
            {"$set": changes},
            return_document=ReturnDocument.AFTER))

    def delete(self, identifier):
        if not self.collection.delete_one({"_id": object_id(identifier)}).deleted_count:
            raise HTTPException(404, "Leitura not found")
        return {"success": True, "msg": "Deleted"}

    def batch(self, batch, remove=False):
        ids = [str(object_id(value)) for value in batch.ids]
        query = {"id_contador": {"$in": ids}}
        if remove:
            return {"deleted": self.collection.delete_many(query).deleted_count}
        if batch.monthly:
            query["createdAt"] = monthly_range(batch.month, batch.year)
        groups = {identifier: [] for identifier in ids}
        for doc in self.collection.find(query, {"_id": 0, "updatedAt": 0, "__v": 0, "pendingAlert": 0}):
            groups[doc.pop("id_contador")].append(doc)
        return groups
