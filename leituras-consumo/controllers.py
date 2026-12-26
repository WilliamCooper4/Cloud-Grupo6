from datetime import datetime, timezone
from fastapi import HTTPException
from pymongo import ReturnDocument
from services import check_counter, object_id, monthly_range


def result(doc):
    if doc is None:
        raise HTTPException(404, "Leitura not found")
    doc["_id"] = str(doc["_id"])
    doc.pop("__v", None)
    return {"success": True, "data": doc}


class Readings:
    def __init__(self, collection, config):
        self.collection = collection
        self.config = config

    def create(self, reading):
        counter = str(object_id(reading.id_contador))
        check_counter(self.config, counter)
        now = datetime.now(timezone.utc)
        doc = dict(leitura=reading.leitura, id_contador=counter, Anomalo=False,
                   Relatorio=None, createdAt=now, updatedAt=now)
        self.collection.insert_one(doc)
        return {**result(doc), "msg": "Leitura added"}

    def get(self, identifier):
        return result(self.collection.find_one({"_id": object_id(identifier)}))

    def change(self, identifier, correction):
        return result(self.collection.find_one_and_update(
            {"_id": object_id(identifier)},
            {"$set": {"leitura": correction.leitura, "updatedAt": datetime.now(timezone.utc)}},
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
        for doc in self.collection.find(query, {"_id": 0, "updatedAt": 0, "__v": 0}):
            groups[doc.pop("id_contador")].append(doc)
        return groups
