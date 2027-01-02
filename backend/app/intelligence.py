"""Capability and readiness reporting for MAWA's intelligence layer."""
from backend.app.model_gateway import get_gateway_status


def get_intelligence_status() -> dict[str, object]:
    gateway = get_gateway_status()
    return {
        "ready": gateway.configured,
        "mode": "provider_backed" if gateway.configured else "local_foundation_only",
        "provider": gateway.provider,
        "model": gateway.model,
        "capabilities": [
            {
                "id": "conversation",
                "name": "Model conversation",
                "status": "available" if gateway.configured else "needs_provider",
                "detail": "Uses the configured model gateway; no provider is configured by default.",
            },
            {
                "id": "task_planning",
                "name": "Task planning",
                "status": "available",
                "detail": "Uses a transparent deterministic local planner, not an LLM.",
            },
            {
                "id": "tool_execution",
                "name": "Tool execution",
                "status": "not_enabled",
                "detail": "Tools are catalogued only. No agent tool is executable in this milestone.",
            },
            {
                "id": "memory_retrieval",
                "name": "Memory retrieval",
                "status": "client_local_manual",
                "detail": "The client can search and preview user-selected browser-local notes; the API cannot read them and nothing is auto-injected.",
            },
            {
                "id": "project_workspaces",
                "name": "Project workspaces",
                "status": "client_local_manual",
                "detail": "Projects organize local conversations, notes and documents; user-triggered context previews support selectable 2,000–12,000 character budgets, local keyword/recency ranking and source-balanced excerpts. A searchable timeline is derived from saved local records with extractive conversation snippets, not AI summaries. Users can explicitly add, complete, reopen and delete project decisions and milestones; these are not inferred by MAWA. Users can also create and remove explicit project-to-project relationships with labels and optional explanations; no relationships are inferred and linked-project context is not auto-sent. Nothing is auto-sent. No cloud sync or server-side project access.",
            },
            {
                "id": "document_knowledge",
                "name": "Document knowledge",
                "status": "client_local_manual",
                "detail": "TXT and Markdown documents can be imported, searched and previewed in the browser; no automatic model injection or server-side access.",
            },
            {
                "id": "verification",
                "name": "Result verification",
                "status": "manual",
                "detail": "Plans include verification steps; automatic evidence verification is future work.",
            },
        ],
        "safety": {
            "automatic_actions_enabled": False,
            "memory_auto_injection_enabled": False,
            "provider_secrets_exposed_to_client": False,
        },
    }
