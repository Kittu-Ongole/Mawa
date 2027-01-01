import json

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from backend.app.agent_engine import create_plan
from backend.app.agent_schemas import AgentPlanRequest
from backend.app.intelligence import get_intelligence_status
from backend.app.model_gateway import ProviderError, stream_chat, get_gateway_status
from backend.app.schemas import ChatRequest
from backend.app.tool_registry import list_tools

app = FastAPI(title="MAWA API", version="0.6.0", description="Multi-purpose AI With Attitude — core API")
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


@app.get("/api/intelligence/status")
async def intelligence_status() -> dict[str, object]:
    return get_intelligence_status()


@app.get("/api/tools")
async def tools_catalogue() -> dict[str, object]:
    return {
        "execution_enabled": False,
        "tools": list_tools(),
        "note": "Catalogue only: adapters are not connected and no tool can execute yet.",
    }


@app.post("/api/agents/plan")
async def agent_plan(request: AgentPlanRequest) -> dict[str, object]:
    plan = create_plan(request)
    return plan.model_dump()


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
    return {"name": "MAWA API", "version": "0.6.0", "docs": "/docs"}
