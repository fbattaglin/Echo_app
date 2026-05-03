import os
import warnings
import uvicorn

# Suppress a known-benign Python multiprocessing warning that fires when uvicorn's
# --reload subprocess is killed via SIGTERM during Ctrl+C. The OS reclaims the
# semaphores; this warning is cosmetic noise. See: python/cpython#90549
warnings.filterwarnings(
    "ignore",
    message="resource_tracker: There appear to be",
    category=UserWarning,
)

if __name__ == "__main__":
    # Enable reload only in development mode
    is_dev = os.environ.get("ENV") != "production"
    
    # workers=1 — each worker loads a separate copy of the TTS model.
    uvicorn.run(
        "api.app:create_app",
        factory=True,
        host="0.0.0.0",
        port=8000,
        workers=1,
        reload=is_dev,
        log_level="info",
    )
