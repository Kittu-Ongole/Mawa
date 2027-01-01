# MAWA Model Gateway

**Milestone:** 0.2 foundation  
**Status:** In progress — API boundary and validation are implemented; provider adapters are not yet implemented.

## Contract

- `GET /api/models/status` reports whether a provider name and model name are configured.
- `POST /api/chat` accepts 1–20 messages. Each message has a supported role and non-blank content up to 12,000 characters.
- With no provider configuration, chat returns HTTP 503 with `model_provider_not_configured`.
- With provider settings but no adapter, chat returns HTTP 501 with `provider_adapter_unavailable`. It never fabricates a model response.

## Server configuration

Set `MAWA_MODEL_PROVIDER` and `MAWA_MODEL_NAME` in the backend deployment environment. Provider credentials must be stored as server-side secrets and must never be committed or exposed through `VITE_*` variables.

## Next implementation

Add one provider adapter behind the gateway contract, with request timeouts, bounded output tokens, error normalization, and tests. Then add streaming responses and connect the frontend composer. Do not mark a provider as supported until integration tests pass.
