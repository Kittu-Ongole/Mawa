"""Transparent local task planner. It never invokes tools or performs actions."""
from backend.app.agent_schemas import AgentPlanResponse, AgentPlanRequest, PlanStep


_HIGH_RISK_TERMS = (
    "delete", "remove all", "transfer", "purchase", "pay ", "send email",
    "publish", "deploy", "change password", "account access", "scrape",
)
_MODERATE_TERMS = (
    "browse", "search", "research", "download", "upload", "edit file",
    "modify", "commit", "connect", "install",
)


def classify_risk(task: str) -> str:
    normalized = task.casefold()
    if any(term in normalized for term in _HIGH_RISK_TERMS):
        return "high"
    if any(term in normalized for term in _MODERATE_TERMS):
        return "moderate"
    return "low"


def create_plan(request: AgentPlanRequest) -> AgentPlanResponse:
    """Create a conservative, generic plan and label its non-LLM origin."""
    risk = classify_risk(request.task)
    approval_required = risk == "high"
    steps = [
        PlanStep(
            id="inspect",
            title="Understand the request",
            description="Identify the desired outcome, constraints, inputs and missing information.",
        ),
        PlanStep(
            id="plan",
            title="Prepare an approach",
            description="Break the task into small, ordered steps and identify dependencies.",
        ),
        PlanStep(
            id="work",
            title="Prepare the work",
            description="Use only explicitly connected capabilities and user-provided material; no action runs in this planning milestone.",
            suggested_tool="creative.draft",
        ),
        PlanStep(
            id="verify",
            title="Check the result",
            description="Check completeness, consistency, evidence and any stated limitations.",
        ),
        PlanStep(
            id="report",
            title="Report honestly",
            description="Summarize what was actually completed, what was not run, and any remaining approvals.",
        ),
    ]
    if approval_required:
        steps.insert(
            2,
            PlanStep(
                id="approval",
                title="Require explicit approval",
                description="Pause before any consequential action. This version cannot execute the action even if approved.",
                approval_required=True,
            ),
        )
    return AgentPlanResponse(
        task=request.task,
        risk_level=risk,  # type: ignore[arg-type]
        approval_required=approval_required,
        steps=steps,
        limitations=[
            "This is a deterministic local outline, not an LLM-generated plan.",
            "No registered tool is executed by this endpoint.",
            "High-impact actions require a future, separate approval and execution system.",
            "Task plans are not persisted by the server in this milestone.",
        ],
    )
