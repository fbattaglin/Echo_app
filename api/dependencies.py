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
def get_executor() -> ThreadPoolExecutor:
    # max_workers=1: Qwen3-TTS holds the model in MPS/CUDA VRAM; concurrent inference causes OOM.
    return ThreadPoolExecutor(max_workers=1, thread_name_prefix="tts")
