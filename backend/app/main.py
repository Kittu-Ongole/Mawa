from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.app.model_gateway import get_gateway_status
from backend.app.schemas import ChatRequest

app = FastAPI(title="MAWA API", version="0.2.0", description="Multi-purpose AI With Attitude — core API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "mawa-api"}


@app.get("/api/models/status")
async def model_status() -> dict[str, str | bool | None]:
    status = get_gateway_status()
    return {"configured": status.configured, "provider": status.provider, "model": status.model}


@app.post("/api/chat")
async def chat(request: ChatRequest) -> dict[str, object]:
    status = get_gateway_status()
    if not status.configured:
        raise HTTPException(status_code=503, detail={
            "code": "model_provider_not_configured",
            "message": "Set MAWA_MODEL_PROVIDER and MAWA_MODEL_NAME on the server.",
        })
    raise HTTPException(status_code=501, detail={
        "code": "provider_adapter_unavailable",
        "message": f"Provider '{status.provider}' is selected, but its adapter is not implemented yet.",
    })


@app.get("/")
async def root() -> dict[str, str]:
    return {"name": "MAWA API", "version": "0.2.0", "docs": "/docs"}
