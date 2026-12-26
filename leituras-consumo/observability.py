import json
import logging
from contextvars import ContextVar
from datetime import datetime, timezone
from time import perf_counter
from uuid import UUID, uuid4

from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

request_id = ContextVar("request_id", default=None)
logger = logging.getLogger("smartwater")
logger.setLevel(logging.INFO)
logger.addHandler(logging.StreamHandler())
logger.propagate = False


def log(level, event, **fields):
    entry = dict(timestamp=datetime.now(timezone.utc).isoformat(), service="leituras-consumo",
                 event=event, level=level, **fields)
    if request_id.get():
        entry["requestId"] = request_id.get()
    logger.log(getattr(logging, level), json.dumps(entry))


async def http_logging(request, call_next):
    start = perf_counter()
    try:
        identifier = str(UUID(request.headers.get("X-Request-ID", "")))
    except ValueError:
        identifier = str(uuid4())
    token = request_id.set(identifier)
    try:
        try:
            response = await call_next(request)
        except Exception as error:
            event = "database.error" if isinstance(error, PyMongoError) else "http.error"
            log("ERROR", event, errorType=type(error).__name__)
            response = JSONResponse({"success": False, "msg": "Internal server error"}, status_code=500)
        response.headers["X-Request-ID"] = identifier
        status = response.status_code
        route = getattr(request.scope.get("route"), "path", "unknown")
        if route != "/health" or status != 200:
            level = "ERROR" if status >= 500 else "WARN" if status >= 400 else "INFO"
            log(level, "auth.denied" if status in (401, 403) else "http.request",
                method=request.method, route=route.replace("{id}", ":id"), status=status,
                durationMs=round((perf_counter() - start) * 1000))
        return response
    finally:
        request_id.reset(token)
