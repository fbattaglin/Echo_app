<div align="center">
  <img src="frontend/public/echo_logo.png" alt="Echo Logo" width="120" />
  <h1>Echo TTS</h1>
  <p><b>Speak volumes. Locally, privately, and blisteringly fast.</b></p>
</div>

<br/>

Echo is a production-grade, local Text-to-Speech web application that refuses to compromise on speed or UX. 

Powered by the **Qwen3-TTS (0.6B/1.7B)** architecture, Echo delivers mind-blowing audio quality and voice cloning capabilities right from your developer workstation. No cloud dependencies, no expensive API keys, no subscriptions, and absolutely no data privacy concerns.

## ✨ Why You'll Love Echo

- ⚡️ **Blisteringly Fast**: With a highly optimized asynchronous backend, Echo decouples GPU inference from disk I/O. Experience near-instant generation with **<100ms Time-To-First-Byte (TTFB)**.
- 🎨 **Prompt-to-Voice Design**: Don't waste time scrolling through generic voices. Ask for a *"deep, raspy, dramatic male voice"* and let the engine synthesize the perfect speaker from scratch.
- 👯 **Zero-Shot Voice Cloning**: Got a 3-second audio clip? That’s all you need. Upload a snippet and Echo will clone the voice with stunning accuracy.
- 🍏 **Hardware Aware**: **NVIDIA (CUDA)** runs inference in float16 for maximum GPU throughput. On **Apple Silicon and CPU-only** machines, Echo uses PyTorch CPU with float32 — Qwen3-TTS is uniquely efficient on CPU and delivers great quality without needing a discrete GPU.
- 🗂️ **Excel Batch Processing**: Need to generate 500 audio files for a marketing campaign? Drop an `.xlsx` file into the UI, grab a coffee, and download a `.zip` archive containing your MP3s.
- 💅 **Premium React UI**: A sleek, minimal React + Vite frontend that feels like a high-end enterprise tool, complete with real-time WebSocket progress bars and interactive waveforms.

---

## 🚀 Getting Started (Zero to Hero)

We use `uv` as our blazingly fast package manager to keep dependency management sane.

### 1. Prerequisites
You need `ffmpeg` installed on your OS for native audio transcoding.
```bash
# macOS (Homebrew)
brew install ffmpeg

# Ubuntu / Debian
sudo apt install ffmpeg
```

### 2. Install & Run
```bash
# Clone the repository
git clone https://github.com/fbattaglin/Echo_app.git
cd Echo_app

# Sync Python dependencies instantly using uv
uv sync --frozen

# Install Frontend dependencies
cd frontend && npm install && cd ..

# Fire it up!
./dev.sh
```

That's it. `./dev.sh` spins up both the FastAPI backend (`http://localhost:8000`) and the Vite frontend (`http://localhost:5173`) in parallel. 

> [!NOTE]
> On the very first run, the app will download the Qwen3-TTS weights to your local cache. It might take a minute, but subsequent loads are instant!

---

## 🤓 Architecture & Optimizations

Echo is built for performance and stability under the hood:

- **Asynchronous Execution:** Heavy disk I/O (`ffmpeg` audio conversions and ZIP bundling) are strictly offloaded to a dedicated `io_executor`, ensuring the `tts_executor` (your GPU thread) never sits idle waiting for a hard drive.
- **VRAM Safety (OOM Protection):** We strictly enforce `ThreadPoolExecutor(max_workers=1)` for the LLM inference. TTS models are memory-hungry; we queue your jobs gracefully so your machine doesn't violently explode.
- **Smooth Frontend State:** Real-time WebSocket updates are throttled via `requestAnimationFrame` on the React side to guarantee 60FPS UI smoothness during rapid batch generations.
- **Smart Chunking:** The Vite build output is meticulously code-split, ensuring `wavesurfer.js` and `react-dom` load asynchronously for immediate Time-To-Interactive (TTI).

### Supported Languages
Echo currently speaks 16 languages flawlessly:
`English`, `Spanish`, `French`, `German`, `Italian`, `Portuguese`, `Russian`, `Chinese`, `Korean`, `Japanese`, `Polish`, `Turkish`, `Dutch`, `Czech`, `Arabic`, and `Hungarian`.

---

## License
MIT
