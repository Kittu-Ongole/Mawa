from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_intelligence_status_is_honest_without_provider(monkeypatch) -> None:
    for key in ("MAWA_MODEL_PROVIDER", "MAWA_MODEL_NAME", "MAWA_MODEL_BASE_URL", "MAWA_MODEL_API_KEY"):
        monkeypatch.delenv(key, raising=False)
    response = client.get("/api/intelligence/status")
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "local_foundation_only"
    assert data["ready"] is False
    assert data["safety"]["automatic_actions_enabled"] is False
    assert data["safety"]["memory_auto_injection_enabled"] is False
    assert next(item for item in data["capabilities"] if item["id"] == "task_planning")["status"] == "available"
    memory = next(item for item in data["capabilities"] if item["id"] == "memory_retrieval")
    assert memory["status"] == "client_local_manual"
    assert "auto-injected" in memory["detail"]
    projects = next(item for item in data["capabilities"] if item["id"] == "project_workspaces")
    assert projects["status"] == "client_local_manual"
    assert "Nothing is auto-sent" in projects["detail"]
    assert "2,000–12,000 character budgets" in projects["detail"]
    assert "source-balanced excerpts" in projects["detail"]
    assert "searchable timeline" in projects["detail"]
    assert "not AI summaries" in projects["detail"]
    assert "explicitly add, complete, reopen and delete" in projects["detail"]
    assert "not inferred by MAWA" in projects["detail"]
    assert "explicit project-to-project relationships" in projects["detail"]
    assert "no relationships are inferred" in projects["detail"]
    documents = next(item for item in data["capabilities"] if item["id"] == "document_knowledge")
    assert documents["status"] == "client_local_manual"


def test_intelligence_status_detects_configured_gateway(monkeypatch) -> None:
    monkeypatch.setenv("MAWA_MODEL_PROVIDER", "openai-compatible")
    monkeypatch.setenv("MAWA_MODEL_NAME", "test-model")
    monkeypatch.setenv("MAWA_MODEL_BASE_URL", "https://api.example.test/v1")
    monkeypatch.setenv("MAWA_MODEL_API_KEY", "test-secret")
    response = client.get("/api/intelligence/status")
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "provider_backed"
    assert data["ready"] is True
    assert data["provider"] == "openai-compatible"
    assert data["model"] == "test-model"
    assert data["safety"]["provider_secrets_exposed_to_client"] is False
