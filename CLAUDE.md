# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Python deps
uv sync --frozen

# Frontend deps
cd frontend && npm install

# Run both servers (backend :8000, frontend :5173)
./dev.sh

# Backend only
.venv/bin/python run_api.py

# Frontend only
cd frontend && npm run dev

# Tests (full suite + coverage)
.venv/bin/python -m pytest tests/ -v --cov=core --cov-report=term-missing

# Single test file
.venv/bin/python -m pytest tests/test_backends.py -v

# TypeScript check
cd frontend && npx tsc --noEmit

# Lint
cd frontend && npx eslint src/

# Batch CLI
.venv/bin/python batch_process.py <xlsx> <column> [--lang en] [--speaker name] [--rows 0-49] [--output dir]
```

## Architecture

### Entry points

Every entry point (`run_api.py`, `echo.py`, `batch_process.py`) must start with `import bootstrap` as the **very first statement**. `bootstrap.py` sets TTS/HF/Torch cache env vars, monkeypatches `os.makedirs`/`os.path.exists`/`builtins.open` to redirect `/root/…` paths, forces `torch.load(weights_only=False)`, and patches Coqui internals — all before any TTS or torch import. Skipping it breaks model loading silently.

`bootstrap.py` also sets `COQUI_TOS_AGREED=1` to bypass the interactive stdin prompt that Coqui TTS shows on first download. Without this, the server hangs with `EOFError` in a non-TTY context. `HF_HUB_OFFLINE` and `TRANSFORMERS_OFFLINE` must **not** be set unconditionally — XTTS needs a network fetch for transformers tokenizers on first run.

### Backend layers

**`core/`** — pure domain logic, no FastAPI:
- `text_extractor.py` — Spanish-first date normalisation (`_MESES` dict → `dd de <mes> de yyyy`); also extracts PDF (PyMuPDF) and EPUB (BeautifulSoup).
- `audio_converter.py` — `prepare_speaker_wav` resamples uploaded audio to 22050 Hz mono WAV (XTTS requirement); `to_mp3` converts to 44100 Hz / 128 kbps. **Always use `temp_speaker_wav(bytes, suffix)` context manager** — never call `prepare_speaker_wav` directly, it doesn't clean up on exceptions.
- `backends.py` — `TTSBackend` Protocol; `XTTSv2Backend` enforces `speaker_wav ↔ speaker` mutual exclusivity (passing both raises a TTS error); `GenericBackend` drops both. `get_backend(model_name)` selects by `"xtts_v2" in model_name`.
- `batch_processor.py` — per-row error isolation (one failure doesn't abort the batch), empty/None rows silently skipped, monotonic `on_progress(done, total)` callback.

**`tts_core.py` (`EchoCore`)** — facade over the TTS library:
- Lazy `load_model()` — only downloads/loads on first call; safe to call repeatedly.
- `get_speakers()` — tries 4 attribute paths on the TTS object; result is cached; cache cleared on model swap.
- `generate_audio()` — normalises text, truncates at 10 000 chars, auto-selects first speaker for multi-speaker models when none supplied, delegates to the backend.

**`api/`** — FastAPI application:
- `dependencies.py` — `@lru_cache(maxsize=1)` singletons: `get_core()`, `get_store()`, `get_executor()`. Never instantiate these outside of `Depends()`.
- `job_store.py` — in-memory `dict[str, JobRecord]` guarded by `threading.Lock`. Thread→asyncio bridge: `update_progress()` calls `loop.call_soon_threadsafe(queue.put_nowait, msg)` — the only safe way to push from a worker thread into the event loop.
- `tts_worker.py` — `run_synthesize_job` (progress bands 0.05 → 0.10 → 0.15 → 0.20 → 0.90 → 1.00) and `run_batch_job` (0.10–0.95). Both run inside the single-worker executor.
- `routes/ws.py` — **subscribe before reading state** (the queue is created first, then current state is checked) to avoid losing events in the window between read and subscribe. Keepalive: `{"type":"ping"}` every 15s.
- Routes registered under `/api/`; WebSocket under `/ws/` (no prefix — Vite proxy relies on this).
- `app.py` lifespan: sets event loop on store, starts TTL cleanup task (24 h), shuts down executor with `cancel_futures=False` (never interrupt mid-synthesis).

### Frontend

- `App.tsx` — `BackendGate` polls `/api/health` every 2s up to 30 attempts. Pages (`SynthesizePage`, `BatchPage`) are **always mounted** and toggled with Tailwind `hidden` — never conditional-rendered. This preserves WaveSurfer instances and job state across tab switches.
- `src/api/client.ts` — typed fetch wrappers; `audioUrl(id)` appends `?t=Date.now()` to bust cache on download. `connectJobWs` filters `{"type":"ping"}` frames silently.
- `useSpeakers` — `staleTime: Infinity, retry: 8, retryDelay: 15_000`. XTTS cold-load takes 30–60s; the hook must stay patient.
- `useJob` — marks `done: true` on both terminal status **and** unexpected WebSocket close, so the UI never hangs on a dropped connection.
- `useToast` / `Toast.tsx` — lightweight context-based notification system. `useToast` lives in `hooks/useToast.ts` (hook only); `Toast.tsx` exports `ToastProvider` (component only). Kept separate because ESLint's `react-refresh/only-export-components` rule forbids mixing hooks and components in one file.
- Design tokens: `styles/variables.css` (CSS custom properties) → `tailwind.config.ts` (`var(--*)` references) → `theme.ts` (typed JS exports for WaveSurfer). Never hardcode hex values in components.
- `AudioPlayer.tsx` — **critical**: the audio URL must be memoized with `useMemo(() => audioUrl(jobId), [jobId])`. `audioUrl()` embeds `Date.now()`, so every render produces a new string. Without `useMemo`, the `useEffect([url])` dependency fires on every render, WaveSurfer is destroyed and re-created in an infinite loop, and audio never plays. The download `<a href>` calls `audioUrl(jobId)` directly (not the memoized value) so it always gets a fresh cache-busting timestamp. Also ignore `AbortError` in WaveSurfer cleanup — React Strict Mode double-mount fires `destroy()` on the first instance before it finishes loading.
- `BackendLoading.tsx` — uses a breathing animation (`animate-breathe` keyframe) on the logo and transitions messaging at 5 s from "Connecting…" to "Warming up the AI engine…" to set user expectations during cold start.

### Data flow

```
POST /api/synthesize → 202 {job_id}
  └─ executor.submit(run_synthesize_job)           # worker thread
       └─ EchoCore.generate_audio → XTTS → WAV
            └─ AudioConverter.to_mp3
                 └─ store.update_progress()
                      └─ call_soon_threadsafe → asyncio queue → WS → frontend
```

## Non-negotiable constraints

| Constraint | Reason |
|-----------|--------|
| `import bootstrap` first in every entry point | Patches torch/Coqui before import; skipping breaks model loading silently |
| `COQUI_TOS_AGREED=1` in bootstrap | Prevents `EOFError` from `input()` call in non-TTY server context |
| Do NOT set `HF_HUB_OFFLINE` unconditionally | XTTS transformers tokenizers need network on first run |
| `torch==2.4.1` pinned | 2.5+ breaks XTTS; do not upgrade |
| `ThreadPoolExecutor(max_workers=1)` | XTTS holds ~1.7 GB; concurrent inference causes OOM or CUDA corruption |
| `uvicorn workers=1` | Each worker loads a separate model copy |
| `speaker_wav` ↔ `speaker` mutually exclusive | Passing both raises an error in the TTS API |
| `temp_speaker_wav` context manager only | Guarantees cleanup; bare `prepare_speaker_wav` does not |
| Return basenames only to clients | `output_filename` field must never be an absolute path |
| UUID v4 regex on job routes | Path-traversal protection |
| Pages always mounted (`hidden`) | Unmounting destroys WaveSurfer and loses in-flight job state |
| `useMemo` for `audioUrl` in `AudioPlayer` | Without it, every render produces a new URL → infinite WaveSurfer re-init loop → audio never plays |
| `useToast` in `hooks/`, `ToastProvider` in `components/` | ESLint `react-refresh/only-export-components` forbids mixing hooks and components in one file |
| ffmpeg system dep required | `brew install ffmpeg` / `apt install ffmpeg` — no Python fallback |
