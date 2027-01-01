from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="MAWA API",
    version="0.1.0",
    description="Multi-purpose AI With Attitude — core API",
)

# Development defaults only. Production origins must be explicitly configured.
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


@app.get("/")
async def root() -> dict[str, str]:
    return {"name": "MAWA API", "version": "0.1.0", "docs": "/docs"}
