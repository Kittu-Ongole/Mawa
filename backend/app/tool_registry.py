"""Explicit capability catalogue. Entries describe future adapters; none execute here."""
from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class ToolDescriptor:
    id: str
    name: str
    description: str
    permission: str
    risk_level: str
    execution_enabled: bool = False


_TOOLS: tuple[ToolDescriptor, ...] = (
    ToolDescriptor(
        id="research.web",
        name="Web research",
        description="Gather public information and cite sources when a web adapter is connected.",
        permission="web_access",
        risk_level="moderate",
    ),
    ToolDescriptor(
        id="files.inspect",
        name="Selected-file inspection",
        description="Read a file explicitly selected and provided by the user.",
        permission="selected_file_access",
        risk_level="moderate",
    ),
    ToolDescriptor(
        id="code.review",
        name="Code review",
        description="Review user-authorized source code without changing it.",
        permission="repository_read",
        risk_level="low",
    ),
    ToolDescriptor(
        id="code.modify",
        name="Code changes",
        description="Propose or apply repository changes only after a separate explicit approval.",
        permission="repository_write_approval",
        risk_level="high",
    ),
    ToolDescriptor(
        id="creative.draft",
        name="Creative drafting",
        description="Prepare text or creative concepts; external publishing is not included.",
        permission="none",
        risk_level="low",
    ),
)


def list_tools() -> list[dict[str, object]]:
    """Return a stable, JSON-safe view of registered capabilities."""
    return [asdict(tool) for tool in _TOOLS]


def get_tool(tool_id: str) -> ToolDescriptor | None:
    return next((tool for tool in _TOOLS if tool.id == tool_id), None)
