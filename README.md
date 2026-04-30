# Echo
*Speak volumes. Locally.*

Echo is a production-grade, local Text-to-Speech web application that refuses to compromise on speed or UX. 

We recently ripped out the legacy Coqui engine and upgraded the core to the lightning-fast **Qwen3-TTS (0.6B)** architecture. The result? Mind-blowing audio quality delivered with a blistering **~97ms Time-To-First-Byte (TTFB)**. All running entirely on your machine—no cloud, no API keys, no subscriptions, and absolutely no limits.

---

## ✨ Why You'll Love It

- 🎨 **Voice Design**: Forget endless scrolling for the right voice. Just prompt it. Ask for a "deep, raspy, dramatic male voice" and let the engine generate it from scratch.
- ⚡️ **Lightning Voice Cloning**: Have a 3-second audio clip? That's all you need to clone any voice with stunning accuracy.
- 🍏 **Apple Silicon Ready**: First-class citizen support. Echo dynamically detects and offloads tensors natively to Apple's MPS (Metal Performance Shaders). NVIDIA folks, don't worry—CUDA is fully supported too.
- 💅 **Premium UI**: A sleek, minimal React frontend that looks like a high-end enterprise tool and gets completely out of your way.

---

## 🚀 Getting Started (Zero to Hero)

We use `uv` as our blazingly fast package manager. Let's get you set up.

### 1. The Hard Dependency
Yes, you still need `ffmpeg` installed on your OS. We aren't wizards.
```bash
# macOS
brew install ffmpeg

# Ubuntu / Debian
sudo apt install ffmpeg
```

### 2. Install & Run
```bash
# Clone the repository
git clone https://github.com/fbattaglin/Echo_app.git
cd Echo_app

# Sync Python dependencies (say hello to uv!)
uv sync --frozen

# Install Frontend dependencies
cd frontend && npm install && cd ..

# Fire it up!
./dev.sh
```

That's it. `./dev.sh` spins up both the backend (`http://localhost:8000`) and the frontend (`http://localhost:5173`) in parallel. 

> [!NOTE]
> On the very first run, the app will download the Qwen3-TTS 0.6B model. It might take a minute, but subsequent loads are instant!

---

## 🤓 Under the Hood (For the Nerds)

Curious about how we keep things stable?

- **The `max_workers=1` rule**: In `api/dependencies.py`, we enforce a `ThreadPoolExecutor` with exactly one worker. Why? Because LLM-based TTS models are VRAM hungry. Concurrent inference requests would cause your GPU memory to violently explode. We queue jobs gracefully so your machine doesn't melt.
- **The Great Migration**: We finally killed `bootstrap.py`. If you remember the dark days of globally patching `torch.load` just to get Coqui XTTS to boot, those days are over. The dependency tree is clean, PyTorch is unpinned, and the architecture is incredibly lean.

### Supported Languages
Echo currently speaks 10 languages flawlessly:
`English`, `Spanish`, `French`, `German`, `Italian`, `Portuguese`, `Russian`, `Chinese`, `Korean`, `Japanese`.

---

## License

MIT
