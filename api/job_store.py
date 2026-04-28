# filepath: api/job_store.py
import asyncio
import logging
import os
import threading
from datetime import datetime, timedelta
from typing import Optional

from api.schemas import (
    JobRecord,
    JobStatus,
    JobType,
    WsProgressMessage,
)

logger = logging.getLogger(__name__)

JOB_TTL_HOURS = 24


class JobStore:
    def __init__(self) -> None:
        self._jobs: dict[str, JobRecord] = {}
        self._lock = threading.Lock()
        self._subscribers: dict[str, set[asyncio.Queue]] = {}  # type: ignore[type-arg]
        self._loop: Optional[asyncio.AbstractEventLoop] = None
        self._cleanup_task: Optional[asyncio.Task] = None  # type: ignore[type-arg]

    def set_event_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    # ------------------------------------------------------------------
    # Job lifecycle
    # ------------------------------------------------------------------

    def create_job(self, job_id: str, job_type: JobType) -> JobRecord:
        record = JobRecord(job_id=job_id, type=job_type)
        with self._lock:
            self._jobs[job_id] = record
        return record

    def get(self, job_id: str) -> Optional[JobRecord]:
        with self._lock:
            return self._jobs.get(job_id)

    def update_progress(self, job_id: str, **kwargs: object) -> None:
        with self._lock:
            record = self._jobs.get(job_id)
            if record is None:
                return
            for k, v in kwargs.items():
                setattr(record, k, v)
            record.updated_at = datetime.utcnow()
            msg = WsProgressMessage(
                job_id=job_id,
                status=record.status,
                progress=record.progress,
                message=record.message,
                output_filename=(
                    os.path.basename(record.output_file)
                    if record.output_file
                    else None
                ),
                error_message=record.error_message,
            )
            queues = list(self._subscribers.get(job_id, set()))

        # Bridge: push from worker thread into the asyncio event loop.
        # call_soon_threadsafe is the only safe way to enqueue from a thread.
        if self._loop and queues:
            for q in queues:
                self._loop.call_soon_threadsafe(q.put_nowait, msg)

    # ------------------------------------------------------------------
    # WebSocket pub/sub
    # ------------------------------------------------------------------

    def subscribe(self, job_id: str) -> "asyncio.Queue[WsProgressMessage]":
        q: asyncio.Queue[WsProgressMessage] = asyncio.Queue()
        with self._lock:
            self._subscribers.setdefault(job_id, set()).add(q)
        return q

    def unsubscribe(self, job_id: str, q: "asyncio.Queue[WsProgressMessage]") -> None:
        with self._lock:
            self._subscribers.get(job_id, set()).discard(q)

    # ------------------------------------------------------------------
    # TTL cleanup
    # ------------------------------------------------------------------

    async def _cleanup_loop(self) -> None:
        while True:
            await asyncio.sleep(3600)
            cutoff = datetime.utcnow() - timedelta(hours=JOB_TTL_HOURS)
            with self._lock:
                expired = [
                    jid
                    for jid, rec in self._jobs.items()
                    if rec.updated_at < cutoff
                ]
                for jid in expired:
                    del self._jobs[jid]
                    self._subscribers.pop(jid, None)
            if expired:
                logger.info("Evicted %d expired jobs", len(expired))

    def start_cleanup_task(self) -> None:
        if self._loop is None:
            return
        self._cleanup_task = self._loop.create_task(self._cleanup_loop())

    async def stop_cleanup_task(self) -> None:
        if self._cleanup_task:
            self._cleanup_task.cancel()
            try:
                await self._cleanup_task
            except asyncio.CancelledError:
                pass
