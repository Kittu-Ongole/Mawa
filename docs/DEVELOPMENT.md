# MAWA Local Development

## Requirements

- Node.js 20 or newer
- Python 3.11 or newer
- Git

## Frontend

From the repository root:

```bash
npm install
npm run dev
```

Vite prints a local URL. Open it in a browser. The frontend checks the backend health endpoint at `http://localhost:8000/api/health` by default.

## Backend

In a separate terminal:

```bash
python -m venv .venv
```

Activate the virtual environment, then:

```bash
pip install -r backend/requirements-dev.txt
uvicorn app.main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
```

API documentation is available at `http://localhost:8000/docs`.

## Tests

```bash
pytest backend/tests
npm run typecheck
npm run build
```

## Android testing

For a phone and development computer on the same trusted Wi-Fi network, bind Vite and Uvicorn to `0.0.0.0` and use the development computer's LAN address. Set `VITE_API_BASE_URL` to the backend's reachable LAN URL before starting Vite. Do not expose the development server to the public internet.

## Current limitations

- The interface is a foundation preview, not a completed assistant.
- The backend currently exposes health and service metadata only.
- No model provider, user authentication, memory, or autonomous tool execution is connected yet.
- The Google Fonts import is optional; the interface falls back to system fonts if unavailable.
