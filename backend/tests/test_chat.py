from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_model_status_is_unconfigured_without_environment(monkeypatch) -> None:
    monkeypatch.delenv("MAWA_MODEL_PROVIDER", raising=False)
    monkeypatch.delenv("MAWA_MODEL_NAME", raising=False)
    response = client.get("/api/models/status")
    assert response.status_code == 200
    assert response.json() == {"configured": False, "provider": None, "model": None}


def test_chat_fails_clearly_when_provider_is_not_configured(monkeypatch) -> None:
    monkeypatch.delenv("MAWA_MODEL_PROVIDER", raising=False)
    monkeypatch.delenv("MAWA_MODEL_NAME", raising=False)
    response = client.post("/api/chat", json={"messages": [{"role": "user", "content": "Hello MAWA"}]})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "model_provider_not_configured"


def test_chat_rejects_blank_message() -> None:
    response = client.post("/api/chat", json={"messages": [{"role": "user", "content": "   "}]})
    assert response.status_code == 422


def test_chat_rejects_too_many_messages() -> None:
    response = client.post("/api/chat", json={"messages": [{"role": "user", "content": "Hi"} for _ in range(21)]})
    assert response.status_code == 422


def test_selected_provider_is_not_misrepresented_as_working(monkeypatch) -> None:
    monkeypatch.setenv("MAWA_MODEL_PROVIDER", "example")
    monkeypatch.setenv("MAWA_MODEL_NAME", "example-model")
    response = client.post("/api/chat", json={"messages": [{"role": "user", "content": "Hello"}]})
    assert response.status_code == 501
    assert response.json()["detail"]["code"] == "provider_adapter_unavailable"
