# MAWA Model Gateway

**Milestone:** 0.4  
**Status:** OpenAI-compatible adapter and SSE chat route implemented. Live deployment configuration remains the operator's responsibility.

## Supported adapter

MAWA supports services exposing the OpenAI-compatible Chat Completions API at `/chat/completions`.

Required backend environment variables:

- `MAWA_MODEL_PROVIDER=openai-compatible`
- `MAWA_MODEL_NAME=<provider model identifier>`
- `MAWA_MODEL_BASE_URL=https://<provider API base>/v1`
- `MAWA_MODEL_API_KEY=<server-side secret>`

The base URL must use HTTPS. The API key is sent only by the backend. Never put it in frontend `VITE_*` variables, source control, or chat messages.

## Streaming API

`POST /api/chat/stream` accepts the validated chat message list and responds as Server-Sent Events:

- `{"type":"token","content":"..."}` for actual provider text deltas
- `{"type":"done"}` when the provider completes
- `{"type":"error","message":"..."}` for normalized provider failures

The route returns HTTP 503 before starting the stream if no supported provider is configured. Provider requests use a 30-second timeout, disable redirects, and cap output at 16,000 characters / 1,024 requested tokens. The frontend uses fetch streaming and does not simulate model output.

## Verification boundaries

CI tests use a mocked HTTP transport. They verify SSE framing, streamed deltas, configuration checks and provider failures without contacting a real provider. A passing test does not prove that a live model account is configured.

## Remaining production work

Authentication, per-user rate limits and quotas, abuse controls, durable conversation storage, cancellation propagation, provider-specific adapters, and deployment configuration are not yet complete.
