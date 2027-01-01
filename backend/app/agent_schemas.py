"""Validated public schemas for MAWA's planning-only agent foundation."""
from typing import Literal

from pydantic import BaseModel, Field, field_validator


RiskLevel = Literal["low", "moderate", "high"]


class AgentPlanRequest(BaseModel):
    task: str = Field(min_length=3, max_length=4_000)

    @field_validator("task")
    @classmethod
    def task_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Task cannot be blank")
        return value.strip()


class PlanStep(BaseModel):
    id: str
    title: str
    description: str
    status: Literal["pending"] = "pending"
    suggested_tool: str | None = None
    approval_required: bool = False


class AgentPlanResponse(BaseModel):
    status: Literal["planned"] = "planned"
    planner: Literal["deterministic_local"] = "deterministic_local"
    execution_enabled: Literal[False] = False
    task: str
    risk_level: RiskLevel
    approval_required: bool
    steps: list[PlanStep]
    limitations: list[str]
