# filepath: api/dependencies.py
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

from api.job_store import JobStore
from tts_core import EchoCore


@lru_cache(maxsize=1)
def get_core() -> EchoCore:
    return EchoCore()


@lru_cache(maxsize=1)
def get_store() -> JobStore:
    return JobStore()


@lru_cache(maxsize=1)
def get_tts_executor() -> ThreadPoolExecutor:
    # max_workers=1: Qwen3-TTS holds the model in MPS/CUDA VRAM; concurrent inference causes OOM.
    return ThreadPoolExecutor(max_workers=1, thread_name_prefix="tts")


@lru_cache(maxsize=1)
def get_io_executor() -> ThreadPoolExecutor:
    # Dedicated thread pool for FFmpeg subprocesses, ZIP creation, and disk I/O.
    # Frees up the TTS thread for ML inference.
    return ThreadPoolExecutor(thread_name_prefix="io_worker")
