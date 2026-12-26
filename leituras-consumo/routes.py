from fastapi import APIRouter, Depends, Header, HTTPException
from models import Reading, Correction, Batch
from services import require_role


def routes(controller, config):
    def authorized(authorization: str = Header(default="")):
        require_role(authorization, config["JWT_PUBLIC_KEY"])

    def internal(x_service_key: str = Header(default="")):
        if not x_service_key or x_service_key != config["READINGS_LINK"]:
            raise HTTPException(403, "Unauthorized")

    public = APIRouter(dependencies=[Depends(authorized)])
    private = APIRouter(dependencies=[Depends(internal)], include_in_schema=False)

    @public.post("/readings", status_code=201)
    def create(body: Reading):
        return controller.create(body)

    @public.get("/readings/{id}")
    def get(id: str):
        return controller.get(id)

    @public.patch("/readings/{id}")
    def update(id: str, body: Correction):
        return controller.change(id, body)

    @public.delete("/readings/{id}")
    def delete(id: str):
        return controller.delete(id)

    @private.post("/internal/query")
    def query(body: Batch):
        return controller.batch(body)

    @private.post("/internal/remove")
    def remove(body: Batch):
        return controller.batch(body, remove=True)

    return public, private
