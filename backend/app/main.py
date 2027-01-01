import json

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from backend.app.model_gateway import ProviderError, stream_chat, get_gateway_status
from backend.app.schemas import ChatRequest

app = FastAPI(title="MAWA API", version="0.4.0", description="Multi-purpose AI With Attitude — core API")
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


@app.post("/api/chat/stream")
async def chat_stream(request: ChatRequest) -> StreamingResponse:
    status = get_gateway_status()
    if not status.configured:
        raise HTTPException(status_code=503, detail={
            "code": "model_provider_not_configured",
            "message": "A supported model provider is not configured on the server.",
        })

    async def events():
        try:
            async for chunk in stream_chat([message.model_dump() for message in request.messages]):
                yield f"data: {json.dumps({'type': 'token', 'content': chunk})}\\n\\n"
            yield f"data: {json.dumps({'type': 'done'})}\\n\\n"
        except ProviderError as exc:
            yield f"data: {json.dumps({'type': 'error', 'message': str(exc)})}\\n\\n"

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/")
async def root() -> dict[str, str]:
    return {"name": "MAWA API", "version": "0.4.0", "docs": "/docs"}
