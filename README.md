# Echo

A local, production-grade Text-to-Speech application powered by [Coqui XTTS v2](https://github.com/coqui-ai/TTS). Runs entirely on your machine — no cloud, no API keys, no usage limits.

**Synthesize** text in 16 languages with a built-in voice library or clone any voice from a 6–10 second audio sample. **Batch-process** spreadsheets into ZIP archives of MP3s, one file per row. Everything streams in real time over WebSocket.

---

## Features

- **16 languages** — English, Spanish, French, German, Italian, Portuguese, Polish, Turkish, Russian, Dutch, Czech, Arabic, Chinese (Simplified), Hungarian, Korean, Japanese
- **Voice cloning** — upload a WAV or MP3 sample; XTTS replicates the voice
- **Real-time progress** — WebSocket streaming with a WaveSurfer waveform player
- **Batch mode** — upload `.xlsx`, pick a column, optionally filter rows, download a ZIP of MP3s
- **Text extraction** — paste text directly or extract from PDF / EPUB files
- **Spanish date normalization** — `15/03/2024` → `15 de marzo de 2024` before synthesis
- **CPU and CUDA** — auto-detected; no config needed
- **Fully offline after first run** — model cached at `~/.local/share/tts/`

---

## Requirements

| Dependency | Version | Notes |
|-----------|---------|-------|
| Python | 3.11 | Managed via `uv` |
| PyTorch | 2.4.1 | **Pinned** — 2.5+ breaks XTTS |
| Node.js | 18+ | For the React frontend |
| ffmpeg | any | **Required** — `brew install ffmpeg` / `apt install ffmpeg` |
| Disk space | ~2 GB | XTTS model cache |

---

## Installation

```bash
# 1. Clone
git clone https://github.com/fbattaglin/Echo_app.git
cd Echo_app

# 2. Install ffmpeg (if not already installed)
brew install ffmpeg          # macOS
sudo apt install ffmpeg      # Ubuntu / Debian

# 3. Python dependencies
pip install uv               # if you don't have uv yet
uv sync --frozen

# 4. Frontend dependencies
cd frontend && npm install && cd ..
```

> On the first run, `GET /api/speakers` downloads the XTTS v2 model (~1.7 GB). This takes a few minutes once; subsequent loads are instant. The UI displays a warm-up indicator during this phase.

---

## Running

### Development (recommended)

```bash
./dev.sh
```

Opens two servers in parallel:
- **Backend** — `http://localhost:8000` (FastAPI + uvicorn)
- **Frontend** — `http://localhost:5173` (Vite + React)

### Separately

```bash
# Backend only
.venv/bin/python run_api.py

# Frontend only
cd frontend && npm run dev
```

### Legacy Streamlit UI

```bash
.venv/bin/streamlit run echo.py
```

---

## Batch CLI

Process an Excel file without the browser:

```bash
# All rows
.venv/bin/python batch_process.py data.xlsx "Text Column" --lang es --output ./mp3s

# Row range or comma list
.venv/bin/python batch_process.py data.xlsx "Text Column" --rows "0-49"
.venv/bin/python batch_process.py data.xlsx "Text Column" --rows "0,2,5"

# Voice cloning
.venv/bin/python batch_process.py data.xlsx "Text Column" --speaker-wav voice.wav
```

---

## Configuration

| Environment variable | Default | Description |
|---------------------|---------|-------------|
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:8501` | Allowed origins (comma-separated) |
| `CUDA_VISIBLE_DEVICES` | *(auto)* | Set to `""` to force CPU |

---

## API

The FastAPI backend exposes an OpenAPI spec at `http://localhost:8000/docs`.

| Endpoint | Description |
|----------|-------------|
| `GET /api/health` | Liveness check; returns `model_loaded` flag |
| `GET /api/speakers` | List of built-in XTTS speakers (triggers cold load) |
| `POST /api/synthesize` | Enqueue a synthesis job → returns `job_id` |
| `POST /api/batch/preview` | Preview columns and rows of an `.xlsx` file |
| `POST /api/batch` | Enqueue a batch job → returns `job_id` |
| `GET /api/jobs/{id}` | Job status; falls back to disk after restart |
| `GET /api/jobs/{id}/audio` | Stream the finished MP3 or ZIP (supports range requests) |
| `WS /ws/jobs/{id}` | Real-time progress (15 s keepalive pings) |

---

## Architecture

```
Echo/
├── bootstrap.py          # Must be first import in every entry point
├── tts_core.py           # EchoCore — lazy model load, speaker lookup, generate_audio
├── core/
│   ├── backends.py       # Strategy: XTTSv2Backend | GenericBackend
│   ├── audio_converter.py # WAV ↔ MP3, speaker WAV prep (22050 Hz mono)
│   ├── text_extractor.py # PDF / EPUB / text + Spanish date normalisation
│   └── batch_processor.py # Row-by-row synthesis with per-row error isolation
├── api/
│   ├── job_store.py      # In-memory jobs + thread→asyncio bridge
│   ├── tts_worker.py     # Synthesis and batch workers (ThreadPoolExecutor)
│   ├── dependencies.py   # @lru_cache singletons (core, store, executor)
│   └── routes/           # FastAPI routers: health, speakers, synthesize, batch, jobs, ws
└── frontend/src/
    ├── api/client.ts     # Typed fetch + WebSocket helpers
    ├── hooks/            # useJob, useFormJob, useSpeakers, useExcelPreview, useElapsedSeconds, useToast
    ├── components/       # AudioPlayer (WaveSurfer), JobProgress, VoiceConfig, BackendGate, Toast
    └── pages/            # SynthesizePage, BatchPage
```

**Key constraints** — each one is load-bearing:

- `import bootstrap` must be line 1 of every entry point — it patches `torch.load` and sets model cache paths before any TTS import.
- `ThreadPoolExecutor(max_workers=1)` — XTTS holds ~1.7 GB; concurrent inference causes OOM or CUDA corruption.
- `uvicorn workers=1` — each worker loads a separate model copy.
- `speaker_wav` and `speaker` are mutually exclusive in the XTTS API.
- React pages stay **always mounted** (hidden via Tailwind `hidden`) to preserve WaveSurfer instances across tab switches.
- `AudioPlayer` memoizes the audio URL with `useMemo` — `audioUrl()` embeds `Date.now()` for cache-busting, so without memoization every re-render produces a new URL, triggering an infinite WaveSurfer re-init loop that prevents playback.

---

## Development

```bash
# Run tests with coverage
.venv/bin/python -m pytest tests/ -v --cov=core --cov-report=term-missing

# TypeScript type check
cd frontend && npx tsc --noEmit

# Lint
cd frontend && npx eslint src/
```

---

## Supported Languages

`en` `es` `fr` `de` `it` `pt` `pl` `tr` `ru` `nl` `cs` `ar` `zh-cn` `hu` `ko` `ja`

---

## License

MIT
