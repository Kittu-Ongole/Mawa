"""Provider-independent gateway and OpenAI-compatible chat adapter."""
from dataclasses import dataclass
import os
from typing import Any
from urllib.parse import urlparse

import httpx


@dataclass(frozen=True)
class GatewayStatus:
    configured: bool
    provider: str | None
    model: str | None


class ProviderError(Exception):
    """A safe, normalized error raised by a model provider."""


def get_gateway_status() -> GatewayStatus:
    provider = os.getenv("MAWA_MODEL_PROVIDER", "").strip() or None
    model = os.getenv("MAWA_MODEL_NAME", "").strip() or None
    base_url = os.getenv("MAWA_MODEL_BASE_URL", "").strip()
    api_key = os.getenv("MAWA_MODEL_API_KEY", "").strip()
    supported = provider == "openai-compatible"
    configured = bool(supported and model and api_key and _valid_base_url(base_url))
    return GatewayStatus(configured=configured, provider=provider, model=model)


def _valid_base_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme == "https" and bool(parsed.netloc) and not parsed.username and not parsed.password and not parsed.query and not parsed.fragment


async def generate_chat(messages: list[dict[str, str]]) -> str:
    """Call a configured OpenAI-compatible /chat/completions endpoint."""
    status = get_gateway_status()
    if not status.configured or not status.model:
        raise ProviderError("Model provider is not fully configured.")

    base_url = os.environ["MAWA_MODEL_BASE_URL"].strip().rstrip("/")
    api_key = os.environ["MAWA_MODEL_API_KEY"].strip()
    payload: dict[str, Any] = {
        "model": status.model,
        "messages": messages,
        "max_tokens": 1024,
        "stream": False,
    }
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(30.0), follow_redirects=False) as client:
            response = await client.post(
                f"{base_url}/chat/completions",
                json=payload,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            )
        if response.status_code >= 400:
            raise ProviderError(f"Model provider returned HTTP {response.status_code}.")
        data = response.json()
        content = data["choices"][0]["message"]["content"]
        if not isinstance(content, str) or not content.strip():
            raise ProviderError("Model provider returned an empty response.")
        return content[:16_000]
    except ProviderError:
        raise
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
        raise ProviderError("Model provider request failed or returned an invalid response.") from None
