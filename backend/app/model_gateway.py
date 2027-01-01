"""Provider-independent model gateway boundary.

Concrete provider adapters will implement this contract in a later milestone.
No provider is silently simulated: an unconfigured gateway fails explicitly.
"""
from dataclasses import dataclass
import os


@dataclass(frozen=True)
class GatewayStatus:
    configured: bool
    provider: str | None
    model: str | None


def get_gateway_status() -> GatewayStatus:
    provider = os.getenv("MAWA_MODEL_PROVIDER", "").strip() or None
    model = os.getenv("MAWA_MODEL_NAME", "").strip() or None
    return GatewayStatus(
        configured=bool(provider and model),
        provider=provider,
        model=model,
    )
