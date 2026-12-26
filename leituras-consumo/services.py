from datetime import datetime, timezone, timedelta
from fastapi import HTTPException
from bson import ObjectId
from observability import log, request_id
import httpx
import jwt


def require_role(header, public_key):
    try:
        if not header.startswith("Bearer "):
            raise HTTPException(401, "No token provided")
        claims = jwt.decode(header[7:], public_key, algorithms=["RS256"], options={"require": ["exp", "sub"]})
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")
    if claims.get("accessAdmin") not in ("ADM", "MNT"):
        raise HTTPException(403, "Unauthorized")


def object_id(value):
    if not ObjectId.is_valid(value):
        raise HTTPException(400, "Invalid ID")
    return ObjectId(value)


def check_counter(config, counter):
    try:
        response = httpx.post(config["EQUIPMENT_URL"] + "/internal/counter",
                              headers={"X-Service-Key": config["READINGS_LINK"],
                                       "X-Request-ID": request_id.get() or ""},
                              json={"id": counter}, timeout=5, trust_env=False)
        response.raise_for_status()
    except httpx.HTTPError as error:
        log("ERROR", "upstream.error", domain="equipment", errorType=type(error).__name__,
            status=getattr(getattr(error, "response", None), "status_code", None))
        raise HTTPException(503, "Equipment unavailable")
    data = response.json()
    if not data["exists"]:
        raise HTTPException(404, "Counter not found")
    owner = data.get("userId")
    return owner if ObjectId.is_valid(owner) else None


def monthly_range(month, year):
    previous = datetime.now(timezone.utc).replace(day=1) - timedelta(days=1)
    start = datetime(year or previous.year, month or previous.month, 1, tzinfo=timezone.utc)
    end = (start + timedelta(days=32)).replace(day=1)
    return {"$gte": start, "$lt": end}
