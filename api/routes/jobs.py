# filepath: api/routes/jobs.py
import os
import re
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from api import JOBS_ROOT
from api.dependencies import get_store
from api.job_store import JobStore
from api.schemas import JobRecord, JobStatus, JobStatusResponse, JobType

router = APIRouter()

# UUID v4 regex — path-traversal protection
_UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"
)


def _to_response(record: JobRecord) -> JobStatusResponse:
    return JobStatusResponse(
        job_id=record.job_id,
        type=record.type,
        status=record.status,
        progress=record.progress,
        message=record.message,
        output_filename=(
            os.path.basename(record.output_file) if record.output_file else None
        ),
        error_message=record.error_message,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def _synthetic_done_record(job_id: str, path: str) -> JobStatusResponse:
    job_type = JobType.BATCH if path.endswith(".zip") else JobType.SYNTHESIZE
    now = datetime.utcnow()
    return JobStatusResponse(
        job_id=job_id,
        type=job_type,
        status=JobStatus.DONE,
        progress=1.0,
        message="Done",
        output_filename=os.path.basename(path),
        error_message=None,
        created_at=now,
        updated_at=now,
    )


@router.get("/jobs/{job_id}", response_model=JobStatusResponse)
async def get_job(
    job_id: str,
    store: JobStore = Depends(get_store),
) -> JobStatusResponse:
    if not _UUID_RE.match(job_id):
        raise HTTPException(400, "Invalid job ID")

    record = store.get(job_id)
    if record is not None:
        return _to_response(record)

    # Disk fallback: in-memory store is cleared on restart but files persist.
    for ext in ("mp3", "zip"):
        path = JOBS_ROOT / f"{job_id}.{ext}"
        if path.exists():
            return _synthetic_done_record(job_id, str(path))

    raise HTTPException(404, "Job not found")


@router.get("/jobs/{job_id}/audio")
@router.head("/jobs/{job_id}/audio")
async def get_audio(
    job_id: str,
    store: JobStore = Depends(get_store),
) -> FileResponse:
    if not _UUID_RE.match(job_id):
        raise HTTPException(400, "Invalid job ID")

    record = store.get(job_id)

    # Determine file path
    if record is not None:
        if record.status != JobStatus.DONE:
            raise HTTPException(409, "Job not finished yet")
        if not record.output_file:
            raise HTTPException(404, "Output file not recorded")
        file_path = record.output_file
    else:
        # Disk fallback
        file_path = None
        for ext in ("mp3", "zip"):
            candidate = JOBS_ROOT / f"{job_id}.{ext}"
            if candidate.exists():
                file_path = str(candidate)
                break
        if file_path is None:
            raise HTTPException(404, "Job not found")

    if not os.path.exists(file_path):
        raise HTTPException(404, "Output file missing")

    media_type = "audio/mpeg" if file_path.endswith(".mp3") else "application/zip"
    return FileResponse(file_path, media_type=media_type)
