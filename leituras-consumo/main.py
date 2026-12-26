import os
from contextlib import asynccontextmanager
from threading import Event, Thread
from observability import http_logging
from alerts import publish_loop
import json
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pymongo import MongoClient
from controllers import Readings
from routes import routes

config = json.loads(Path(os.environ["CONFIG_FILE"]).read_text())
client = MongoClient(config["DB_URI"], username=config["DB_USER"], password=config["DB_PASSWORD"],
                     tz_aware=True, maxPoolSize=10, serverSelectionTimeoutMS=8000)
collection = client[config["DB_NAME"]]["leituras"]


@asynccontextmanager
async def lifespan(app):
    stop = Event()
    worker = Thread(target=publish_loop, args=(collection, config, stop), daemon=True)
    worker.start()
    try:
        yield
    finally:
        stop.set()
        worker.join(timeout=3)
        client.close()


app = FastAPI(lifespan=lifespan, title="SmartWater · Leituras", redirect_slashes=False)
app.middleware("http")(http_logging)
for router in routes(Readings(collection, config), config):
    app.include_router(router)


@app.get("/health", include_in_schema=False)
def health():
    client.admin.command("ping")
    return {"ok": True}


@app.exception_handler(HTTPException)
async def error(request, exc):
    return JSONResponse({"success": False, "msg": exc.detail}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    return JSONResponse({"success": False, "msg": "Invalid reading or parameters"},
                        status_code=422 if request.url.path.startswith("/internal/") else 400)
