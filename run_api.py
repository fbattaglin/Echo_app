# filepath: run_api.py
import bootstrap  # noqa: F401 — MUST be first import

import uvicorn

from api.app import create_app

if __name__ == "__main__":
    # workers=1 — each worker loads a separate ~1.7 GB copy of the TTS model.
    uvicorn.run(
        create_app(),
        host="0.0.0.0",
        port=8000,
        workers=1,
        log_level="info",
    )
