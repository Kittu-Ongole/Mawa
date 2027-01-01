# MAWA Model Gateway

**Milestone:** 0.3  
**Status:** OpenAI-compatible adapter implemented; provider credentials and live deployment are not yet configured.

## Supported adapter

MAWA supports servers exposing the OpenAI-compatible Chat Completions API at `/chat/completions`.

Required backend environment variables:

- `MAWA_MODEL_PROVIDER=openai-compatible`
- `MAWA_MODEL_NAME=<provider model identifier>`
- `MAWA_MODEL_BASE_URL=https://<provider API base>/v1`
- `MAWA_MODEL_API_KEY=<server-side secret>`

The API base URL must use HTTPS. The API key is sent only from the backend in an Authorization header. Never put it in frontend `VITE_*` variables, source control, or chat messages.

## API behavior

- `GET /api/models/status` reports configured state without revealing credentials.
- `POST /api/chat` accepts 1–20 validated messages.
- Requests use a 30-second timeout, disable redirects, and cap output at 1,024 tokens.
- Provider failures are normalized to HTTP 502; missing configuration returns HTTP 503.
- Responses are bounded before being returned to the client.
- Tests use a mocked HTTP transport; they do not call a paid or external model.

## Not yet implemented

Streaming/SSE, rate limiting, user authentication, per-user quotas, provider-specific adapters, and live-provider integration tests remain future work. A successful CI test is not proof that a live provider account or model is connected.
