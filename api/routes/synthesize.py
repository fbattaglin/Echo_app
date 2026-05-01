# filepath: api/routes/synthesize.py
import uuid
from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile, BackgroundTasks

from api import JOBS_ROOT
from api.dependencies import get_core, get_tts_executor, get_io_executor, get_store
from api.job_store import JobStore
from api.schemas import JobCreatedResponse, JobStatus, JobType
from api.tts_worker import run_synthesize_job
from tts_core import EchoCore

router = APIRouter()

SUPPORTED_LANGUAGES = {
    "en", "es", "fr", "de", "it", "pt",
    "ru", "zh-cn", "ko", "ja",
}


@router.post("/synthesize", status_code=202)
async def synthesize(
    text: str = Form(...),
    language: str = Form("en"),
    speaker: str | None = Form(None),
    speaker_wav: UploadFile | None = None,
    voice_prompt: str | None = Form(None, max_length=200),
    core: EchoCore = Depends(get_core),
    store: JobStore = Depends(get_store),
    tts_executor: ThreadPoolExecutor = Depends(get_tts_executor),
    io_executor: ThreadPoolExecutor = Depends(get_io_executor),
    background_tasks: BackgroundTasks = BackgroundTasks(),
) -> JobCreatedResponse:
    if len(text) > 10_000:
        raise HTTPException(422, "Text exceeds 10,000 characters")
    if language not in SUPPORTED_LANGUAGES:
        raise HTTPException(422, f"Unsupported language: {language}")

    provided = sum(1 for x in (speaker, speaker_wav, voice_prompt) if x)
    if provided > 1:
        raise HTTPException(422, "Provide only one of: speaker, speaker_wav, or voice_prompt")

    speaker_wav_bytes: bytes | None = None
    speaker_wav_suffix: str | None = None
    if speaker_wav is not None:
        speaker_wav_bytes = await speaker_wav.read()
        suffix = (speaker_wav.filename or "audio.wav").rsplit(".", 1)[-1]
        speaker_wav_suffix = f".{suffix}"

    job_id = str(uuid.uuid4())
    output_path = str(JOBS_ROOT / f"{job_id}.mp3")
    store.create_job(job_id, JobType.SYNTHESIZE)

    background_tasks.add_task(
        run_synthesize_job,
        core,
        store,
        job_id,
        text,
        speaker or None,
        speaker_wav_bytes,
        speaker_wav_suffix,
        voice_prompt,
        language,
        output_path,
        tts_executor,
        io_executor,
    )

    return JobCreatedResponse(job_id=job_id, status=JobStatus.PENDING)
