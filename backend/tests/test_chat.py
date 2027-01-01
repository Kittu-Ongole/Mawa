from fastapi.testclient import TestClient
import httpx

from backend.app.main import app
from backend.app import model_gateway

client = TestClient(app)


def clear_provider(monkeypatch) -> None:
    for key in ("MAWA_MODEL_PROVIDER", "MAWA_MODEL_NAME", "MAWA_MODEL_BASE_URL", "MAWA_MODEL_API_KEY"):
        monkeypatch.delenv(key, raising=False)


def configure_provider(monkeypatch) -> None:
    monkeypatch.setenv("MAWA_MODEL_PROVIDER", "openai-compatible")
    monkeypatch.setenv("MAWA_MODEL_NAME", "test-model")
    monkeypatch.setenv("MAWA_MODEL_BASE_URL", "https://api.example.test/v1")
    monkeypatch.setenv("MAWA_MODEL_API_KEY", "test-secret")


def test_model_status_is_unconfigured_without_environment(monkeypatch) -> None:
    clear_provider(monkeypatch)
    response = client.get("/api/models/status")
    assert response.status_code == 200
    assert response.json() == {"configured": False, "provider": None, "model": None}


def test_stream_fails_clearly_when_provider_is_not_configured(monkeypatch) -> None:
    clear_provider(monkeypatch)
    response = client.post("/api/chat/stream", json={"messages": [{"role": "user", "content": "Hello MAWA"}]})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "model_provider_not_configured"


def test_chat_rejects_blank_message() -> None:
    response = client.post("/api/chat/stream", json={"messages": [{"role": "user", "content": "   "}]})
    assert response.status_code == 422


def test_chat_rejects_too_many_messages() -> None:
    response = client.post("/api/chat/stream", json={"messages": [{"role": "user", "content": "Hi"} for _ in range(21)]})
    assert response.status_code == 422


def test_unknown_provider_is_not_reported_as_configured(monkeypatch) -> None:
    clear_provider(monkeypatch)
    monkeypatch.setenv("MAWA_MODEL_PROVIDER", "unimplemented")
    monkeypatch.setenv("MAWA_MODEL_NAME", "test-model")
    monkeypatch.setenv("MAWA_MODEL_BASE_URL", "https://api.example.test/v1")
    monkeypatch.setenv("MAWA_MODEL_API_KEY", "test-secret")
    response = client.get("/api/models/status")
    assert response.json()["configured"] is False


def test_insecure_provider_url_is_not_accepted(monkeypatch) -> None:
    configure_provider(monkeypatch)
    monkeypatch.setenv("MAWA_MODEL_BASE_URL", "http://api.example.test/v1")
    response = client.get("/api/models/status")
    assert response.json()["configured"] is False


def test_stream_returns_real_provider_deltas(monkeypatch) -> None:
    configure_provider(monkeypatch)

    original_async_client = httpx.AsyncClient

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/v1/chat/completions"
        assert request.headers["Authorization"] == "Bearer test-secret"
        assert b'"stream":true' in request.content
        body = (
            b'data: {"choices":[{"delta":{"content":"Hello "}}]}\\n\\n'
            b'data: {"choices":[{"delta":{"content":"MAWA"}}]}\\n\\n'
            b'data: [DONE]\\n\\n'
        )
        return httpx.Response(200, content=body, headers={"content-type": "text/event-stream"})

    monkeypatch.setattr(
        model_gateway.httpx,
        "AsyncClient",
        lambda **kwargs: original_async_client(transport=httpx.MockTransport(handler), **kwargs),
    )
    response = client.post("/api/chat/stream", json={"messages": [{"role": "user", "content": "Hello"}]})
    assert response.status_code == 200
    assert '"content": "Hello "' in response.text
    assert '"content": "MAWA"' in response.text
    assert '"type": "done"' in response.text


def test_provider_http_error_is_sent_as_stream_error(monkeypatch) -> None:
    configure_provider(monkeypatch)

    original_async_client = httpx.AsyncClient

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"error": "rate limited"})

    monkeypatch.setattr(
        model_gateway.httpx,
        "AsyncClient",
        lambda **kwargs: original_async_client(transport=httpx.MockTransport(handler), **kwargs),
    )
    response = client.post("/api/chat/stream", json={"messages": [{"role": "user", "content": "Hello"}]})
    assert response.status_code == 200
    assert '"type": "error"' in response.text
    assert "HTTP 429" in response.text
