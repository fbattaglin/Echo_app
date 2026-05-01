# filepath: api/routes/health.py
from fastapi import APIRouter, Depends

from api.dependencies import get_core
from tts_core import EchoCore

router = APIRouter()


@router.get("/health")
async def health(core: EchoCore = Depends(get_core)) -> dict:
    # get_core returns the singleton without loading the model — stays fast.
    return {
        "status": "ok",
        "model_loaded": core.tts is not None,
        "model_name": core._active_model_name,
    }
