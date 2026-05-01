# filepath: api/routes/batch.py
import io
import uuid
from concurrent.futures import ThreadPoolExecutor

import pandas as pd
from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile, BackgroundTasks

from api import JOBS_ROOT
from api.dependencies import get_core, get_tts_executor, get_io_executor, get_store
from api.job_store import JobStore
from api.schemas import (
    BatchPreviewResponse,
    JobCreatedResponse,
    JobStatus,
    JobType,
)
from api.tts_worker import run_batch_job
from tts_core import EchoCore

router = APIRouter()


@router.post("/batch/preview")
async def batch_preview(file: UploadFile) -> BatchPreviewResponse:
    contents = await file.read()
    try:
        df = pd.read_excel(io.BytesIO(contents))
    except Exception as exc:
        raise HTTPException(422, f"Could not parse Excel file: {exc}") from exc

    columns = list(df.columns)
    row_count = len(df)
    preview = df.head(5).fillna("").astype(str).to_dict(orient="records")
    all_rows = None
    if row_count <= 50:
        all_rows = df.fillna("").astype(str).to_dict(orient="records")

    return BatchPreviewResponse(
        columns=columns,
        row_count=row_count,
        preview=preview,
        all_rows=all_rows,
    )


@router.post("/batch", status_code=202)
async def batch(
    file: UploadFile,
    column: str = Form(...),
    language: str = Form("en"),
    speaker: str | None = Form(None),
    speaker_wav: UploadFile | None = None,
    voice_prompt: str | None = Form(None, max_length=200),
    row_indices: str | None = Form(None),
    core: EchoCore = Depends(get_core),
    store: JobStore = Depends(get_store),
    tts_executor: ThreadPoolExecutor = Depends(get_tts_executor),
    io_executor: ThreadPoolExecutor = Depends(get_io_executor),
    background_tasks: BackgroundTasks = BackgroundTasks(),
) -> JobCreatedResponse:
    file_bytes = await file.read()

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
    output_path = str(JOBS_ROOT / f"{job_id}.zip")
    store.create_job(job_id, JobType.BATCH)

    background_tasks.add_task(
        run_batch_job,
        core,
        store,
        job_id,
        file_bytes,
        column,
        language,
        speaker or None,
        speaker_wav_bytes,
        speaker_wav_suffix,
        voice_prompt,
        row_indices or None,
        output_path,
        tts_executor,
        io_executor,
    )

    return JobCreatedResponse(job_id=job_id, status=JobStatus.PENDING)
