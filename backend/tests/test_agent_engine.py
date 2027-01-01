from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "mawa-api"}


def test_agent_plan_is_explicitly_planning_only() -> None:
    response = client.post("/api/agents/plan", json={"task": "Help me organize a research project"})
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "planned"
    assert data["planner"] == "deterministic_local"
    assert data["execution_enabled"] is False
    assert data["risk_level"] == "moderate"
    assert len(data["steps"]) >= 5
    assert data["limitations"]


def test_high_impact_task_includes_approval_checkpoint() -> None:
    response = client.post("/api/agents/plan", json={"task": "Delete all old project files"})
    assert response.status_code == 200
    data = response.json()
    assert data["risk_level"] == "high"
    assert data["approval_required"] is True
    assert any(step["id"] == "approval" for step in data["steps"])
    assert data["execution_enabled"] is False


def test_agent_plan_rejects_blank_task() -> None:
    response = client.post("/api/agents/plan", json={"task": "   "})
    assert response.status_code == 422


def test_tool_catalogue_is_not_executable() -> None:
    response = client.get("/api/tools")
    assert response.status_code == 200
    data = response.json()
    assert data["execution_enabled"] is False
    assert data["tools"]
    assert all(tool["execution_enabled"] is False for tool in data["tools"])
