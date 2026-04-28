# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Echo is a production-grade Text-to-Speech web application. Users paste text (up to 10,000 chars), pick a built-in speaker or upload a voice sample for cloning, and synthesize MP3 audio with real-time WebSocket progress. A batch mode accepts `.xlsx` files and produces a ZIP of MP3s. The backend uses Coqui XTTS v2 (~1.7 GB model) on CPU or CUDA. The spec is `echo_project_spec.md`.

## Commands

```bash
# Install Python deps
uv sync --frozen

# Install frontend deps
cd frontend && npm install

# Run backend (uvicorn on :8000)
.venv/bin/python run_api.py

# Run frontend dev server (Vite on :5173, proxies /api and /ws to :8000)
cd frontend && npm run dev

# Run both together
./dev.sh

# Run tests
.venv/bin/python -m pytest tests/ -v --cov=core --cov-report=term-missing

# TypeScript check
cd frontend && npx tsc --noEmit

# Lint
cd frontend && npx eslint src/

# Batch CLI
.venv/bin/python batch_process.py <xlsx_path> <column> [--lang en] [--speaker default] [--output dir]
```

## Architecture

### Build Order (implement in this sequence)
1. `pyproject.toml` + `frontend/package.json` + Vite/Tailwind/TS config
2. `bootstrap.py` — must exist before any TTS/torch code
3. `core/` modules
4. `api/` — start with `job_store.py`, then workers, then routes
5. `frontend/src/`
6. `tests/`

### Backend

**bootstrap.py** — most critical file. Must be `import bootstrap` as line 1 of every entry point (`run_api.py`, `echo.py`, `batch_process.py`). Sets env vars (`TTS_HOME`, `HF_HOME`, `TORCH_HOME`, etc.), monkeypatches `os.makedirs`/`os.path.exists`/`builtins.open` to redirect `/root/...` paths, patches `torch.load` to force `weights_only=False`, and patches Coqui internals.

**core/** — domain logic, no FastAPI:
- `text_extractor.py`: Spanish-first date normalization (`_MESES` dict), PDF (PyMuPDF), EPUB (BeautifulSoup)
- `audio_converter.py`: `prepare_speaker_wav` resamples to 22050 Hz mono WAV (XTTS format); `to_mp3` at 44100 Hz / 128 kbps; `temp_speaker_wav` context manager (always use this, never bare `prepare_speaker_wav`)
- `backends.py`: `TTSBackend` Protocol, `XTTSv2Backend` (language-aware, speaker_wav and speaker are mutually exclusive), `GenericBackend`; `get_backend(model_name)` selects by string match
- `batch_processor.py`: `process_to_zip` — per-row error isolation, empty rows silently skipped, monotonic `on_progress(done, total)`

**tts_core.py** (`EchoCore`) — facade: lazy `load_model`, `get_speakers` (tries 4 attribute paths, cached), `generate_audio` (normalizes text, auto-picks speaker for multi-speaker, delegates to backend).

**api/** — FastAPI layer:
- `dependencies.py`: `@lru_cache(maxsize=1)` singletons for `get_core`, `get_store`, `get_executor`. Never instantiate elsewhere. Executor is `ThreadPoolExecutor(max_workers=1)`.
- `job_store.py`: in-memory `dict[str, JobRecord]` with `threading.Lock`; thread→asyncio bridge via `loop.call_soon_threadsafe(queue.put_nowait, msg)`
- `tts_worker.py`: `run_synthesize_job` (progress bands: 0.05→0.10→0.15→0.20→0.90→1.00) and `run_batch_job` (bands 0.10–0.95)
- `app.py`: lifespan sets event loop on store, starts cleanup task; CORS from env `CORS_ORIGINS`; static `/` → `frontend/app.html`
- Routes under `/api/`; WebSocket routes under `/ws/` (Vite proxy assumption); WS sends `{"type":"ping"}` keepalive every 15s — frontend must filter

### Frontend

- `main.tsx`: `QueryClientProvider` with `retry: 1, staleTime: 30_000`
- `App.tsx`: `BackendGate` polls `/api/health` every 2s up to 30 attempts (60s); pages are **always mounted**, hidden via Tailwind `hidden` — NOT unmounted (preserves WaveSurfer and job state)
- `src/api/client.ts`: typed fetch wrappers; `audioUrl(id)` appends `?t=Date.now()` for cache-busting; `connectJobWs` filters pings
- `useSpeakers`: `staleTime: Infinity, retry: 8, retryDelay: 15_000` (model cold-load takes 30–60s)
- `useJob`: subscribes WS, sets `done=true` on terminal status or unexpected close
- Design tokens flow: `styles/variables.css` (CSS vars) → `tailwind.config.ts` (refs `var(--*)`) → `theme.ts` (typed JS exports for WaveSurfer). Never hardcode hex values in components.

### Data Flow

```
POST /api/synthesize → 202 {job_id}
  └─ ThreadPoolExecutor → run_synthesize_job
       └─ EchoCore.generate_audio → XTTS → WAV → MP3
            └─ store.update_progress → loop.call_soon_threadsafe → WS queue → frontend
```

## Critical Constraints (non-negotiable)

1. **`import bootstrap` must be line 1** of every entry point — skipping silently breaks model loading.
2. **PyTorch pinned to 2.4.1** — 2.5+ breaks XTTS; pin `torchaudio` and `TTS` to compatible versions.
3. **`ThreadPoolExecutor(max_workers=1)`** — concurrent XTTS inference causes OOM/CUDA corruption.
4. **`uvicorn workers=1`** — each worker loads a separate model copy.
5. **`speaker_wav` and `speaker` are mutually exclusive** in XTTS API — passing both raises an error.
6. **Always use `temp_speaker_wav` context manager** — never call `prepare_speaker_wav` directly.
7. **Never expose absolute paths to clients** — return basenames only (`output_filename` field).
8. **UUID v4 regex validation** on `job_id` path param (path-traversal protection).
9. **WS: subscribe before reading state** — events between read+subscribe are lost.
10. **React pages stay mounted** — use `hidden`, not conditional rendering.
11. **ffmpeg is a hard system dep** (`brew install ffmpeg` / `apt install ffmpeg`).
12. **`torch.load(weights_only=False)`** — bootstrap monkeypatches this automatically.

## Verification Checklist

After implementation, all 12 must pass before declaring done:
1. `uv sync --frozen` succeeds
2. `cd frontend && npm install` succeeds
3. All pytest tests pass, coverage > 80%
4. `curl localhost:8000/api/health` → `model_loaded: false`
5. `curl localhost:8000/api/speakers` returns non-empty list within 60s; second call is instant
6. `npm run dev` → BackendGate clears within 60s at `localhost:5173`
7. Synthesize 200 chars English → progress 0.05→0.20→0.90 → WaveSurfer plays
8. Voice clone with 6s WAV → audio sounds like the uploaded voice
9. Batch: 3-row xlsx → preview correct → ZIP has 3 MP3s
10. `npx tsc --noEmit && npx eslint src/` — zero errors
11. Restart backend → completed jobs still listed (disk fallback in `GET /api/jobs/{id}`)
12. WS disconnect mid-job → frontend marks done, no infinite spinner
