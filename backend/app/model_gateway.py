"""Provider-independent gateway and OpenAI-compatible streaming adapter."""
from dataclasses import dataclass
import json
import os
from typing import Any, AsyncIterator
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
    configured = bool(provider == "openai-compatible" and model and api_key and _valid_base_url(base_url))
    return GatewayStatus(configured=configured, provider=provider, model=model)


def _valid_base_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme == "https" and bool(parsed.netloc) and not parsed.username and not parsed.password and not parsed.query and not parsed.fragment


def _provider_request(messages: list[dict[str, str]]) -> tuple[str, dict[str, str], dict[str, Any]]:
    status = get_gateway_status()
    if not status.configured or not status.model:
        raise ProviderError("Model provider is not fully configured.")
    base_url = os.environ["MAWA_MODEL_BASE_URL"].strip().rstrip("/")
    api_key = os.environ["MAWA_MODEL_API_KEY"].strip()
    payload: dict[str, Any] = {"model": status.model, "messages": messages, "max_tokens": 1024, "stream": True}
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    return f"{base_url}/chat/completions", headers, payload


async def stream_chat(messages: list[dict[str, str]]) -> AsyncIterator[str]:
    """Yield actual text deltas from an OpenAI-compatible SSE response."""
    url, headers, payload = _provider_request(messages)
    emitted = 0
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(30.0), follow_redirects=False) as client:
            async with client.stream("POST", url, json=payload, headers=headers) as response:
                if response.status_code >= 400:
                    raise ProviderError(f"Model provider returned HTTP {response.status_code}.")
                async for line in response.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    raw = line[5:].strip()
                    if raw == "[DONE]":
                        break
                    try:
                        event = json.loads(raw)
                        delta = event["choices"][0].get("delta", {}).get("content", "")
                    except (ValueError, KeyError, IndexError, TypeError):
                        raise ProviderError("Model provider returned an invalid stream event.") from None
                    if delta:
                        if not isinstance(delta, str):
                            raise ProviderError("Model provider returned an invalid text delta.")
                        remaining = 16_000 - emitted
                        if remaining <= 0:
                            break
                        chunk = delta[:remaining]
                        emitted += len(chunk)
                        yield chunk
    except ProviderError:
        raise
    except httpx.HTTPError:
        raise ProviderError("Model provider stream failed.") from None
