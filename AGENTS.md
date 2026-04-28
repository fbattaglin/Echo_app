# AGENTS.md — Echo Operational Guide

## Quick Start

```bash
# 1. Install deps
uv sync --frozen
cd frontend && npm install && cd ..

# 2. Install system dependency (required — no Python fallback)
brew install ffmpeg          # macOS
# sudo apt install ffmpeg    # Ubuntu/Debian

# 3. Start both servers
./dev.sh
# Backend: http://localhost:8000
# Frontend: http://localhost:5173
```

## Running Services Separately

```bash
# Backend only
.venv/bin/python run_api.py

# Frontend dev server only
cd frontend && npm run dev

# Legacy Streamlit UI (alternative to React frontend)
.venv/bin/streamlit run echo.py
```

## Model Cache

XTTS v2 (~1.7 GB) is downloaded on first call to `GET /api/speakers`.
Cache location: `~/.local/share/tts/`

First load takes **30–60 seconds**. Subsequent loads are instant.
BackendGate in the frontend waits up to 60s for the model to warm.

## Environment Variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:8501` | Allowed CORS origins (comma-separated) |
| `CUDA_VISIBLE_DEVICES` | (unset) | Set to `""` to force CPU on machines with a GPU |

## Forcing CPU Mode

```bash
CUDA_VISIBLE_DEVICES="" .venv/bin/python run_api.py
```

## Batch CLI

```bash
# All rows
.venv/bin/python batch_process.py data.xlsx TextColumn --lang es --output ./mp3s

# Specific rows
.venv/bin/python batch_process.py data.xlsx TextColumn --rows "0-49"
.venv/bin/python batch_process.py data.xlsx TextColumn --rows "0,2,5"

# With voice cloning
.venv/bin/python batch_process.py data.xlsx TextColumn --speaker-wav voice.wav
```

## Testing

```bash
# Full suite with coverage
.venv/bin/python -m pytest tests/ -v --cov=core --cov-report=term-missing

# Single test file
.venv/bin/python -m pytest tests/test_backends.py -v
```

## TypeScript & Lint Checks

```bash
cd frontend
npx tsc --noEmit
npx eslint src/
```

## Debugging WebSocket

```bash
# Install websocat: brew install websocat
websocat ws://localhost:8000/ws/jobs/<job-id>
```

## Cleaning Up Jobs

Job outputs are stored in `./jobs/` and evicted after 24h (in-memory).
Files on disk persist until manually removed:

```bash
rm -rf ./jobs/*.mp3 ./jobs/*.zip
```

## Common Issues

**`ffmpeg not found`** — Install via `brew install ffmpeg` (macOS) or `apt install ffmpeg` (Linux).

**Model download hangs** — `HF_HUB_OFFLINE=1` is set by bootstrap after first download.
On a fresh machine, unset it temporarily: `HF_HUB_OFFLINE=0 .venv/bin/python run_api.py`

**CUDA OOM** — The executor is `max_workers=1` intentionally.
If you still get OOM, force CPU: `CUDA_VISIBLE_DEVICES="" .venv/bin/python run_api.py`

**Port already in use** — `lsof -i :8000 | grep LISTEN` then `kill <PID>`.
