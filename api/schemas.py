# filepath: api/schemas.py
from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class JobStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    DONE = "done"
    ERROR = "error"


class JobType(str, Enum):
    SYNTHESIZE = "synthesize"
    BATCH = "batch"


class JobCreatedResponse(BaseModel):
    job_id: str
    status: JobStatus


class JobStatusResponse(BaseModel):
    job_id: str
    type: JobType
    status: JobStatus
    progress: float
    message: str | None = None
    output_filename: str | None = None  # basename only — never absolute path
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime


class BatchPreviewResponse(BaseModel):
    columns: list[str]
    row_count: int
    preview: list[dict[str, Any]]
    all_rows: list[dict[str, Any]] | None = None  # populated only if row_count <= 50


class WsProgressMessage(BaseModel):
    job_id: str
    status: JobStatus
    progress: float
    message: str | None = None
    output_filename: str | None = None  # basename only
    error_message: str | None = None


class JobRecord(BaseModel):
    """Internal job record — never serialised directly to clients."""

    job_id: str
    type: JobType
    status: JobStatus = JobStatus.PENDING
    progress: float = 0.0
    message: str | None = None
    output_file: str | None = None  # absolute path — internal only
    error_message: str | None = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
