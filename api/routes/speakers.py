# filepath: api/routes/speakers.py
import asyncio
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, Depends

from api.dependencies import get_core, get_tts_executor
from tts_core import EchoCore

router = APIRouter()


@router.get("/speakers")
async def speakers(
    core: EchoCore = Depends(get_core),
    executor: ThreadPoolExecutor = Depends(get_tts_executor),
) -> list[str]:
    if core.tts is None:
        # Cold load — dispatch to the TTS executor (~30-60s on first call).
        loop = asyncio.get_running_loop()
        try:
            await loop.run_in_executor(executor, core.load_model)
        except Exception as e:
            from fastapi import HTTPException
            raise HTTPException(status_code=500, detail=f"Model failed to load: {str(e)}")
    # If already loaded, call directly (avoids queueing behind an active synthesis job).
    return core.get_speakers()
