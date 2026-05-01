# filepath: api/routes/ws.py
import asyncio
import os
import re

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect

from api.dependencies import get_store
from api.job_store import JobStore
from api.schemas import JobStatus, WsProgressMessage

router = APIRouter()

_UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"
)

_TERMINAL = {JobStatus.DONE, JobStatus.ERROR}
_KEEPALIVE_SECONDS = 15.0


@router.websocket("/ws/jobs/{job_id}")
async def ws_job(
    ws: WebSocket,
    job_id: str,
    store: JobStore = Depends(get_store),
) -> None:
    if not _UUID_RE.match(job_id):
        await ws.close(code=4000)
        return

    await ws.accept()

    # Subscribe BEFORE reading state — prevents missing events between read and subscribe.
    q = store.subscribe(job_id)
    try:
        record = store.get(job_id)
        if record is not None:
            # Always emit the current snapshot so the client syncs immediately,
            # regardless of whether the job is pending, running, or finished.
            # Without this, progress updates fired before the WS handshake are
            # lost and the client shows nothing until the next queued update.
            snapshot = WsProgressMessage(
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
            await ws.send_text(snapshot.model_dump_json())
            if record.status in _TERMINAL:
                return  # Already finished — nothing more to stream

        # Stream progress until terminal status or disconnect
        while True:
            try:
                msg: WsProgressMessage = await asyncio.wait_for(
                    q.get(), timeout=_KEEPALIVE_SECONDS
                )
                await ws.send_text(msg.model_dump_json())
                if msg.status in _TERMINAL:
                    break
            except asyncio.TimeoutError:
                # Keepalive ping — frontend filters {"type":"ping"}
                try:
                    await ws.send_text('{"type":"ping"}')
                except WebSocketDisconnect:
                    break
            except WebSocketDisconnect:
                break

    finally:
        store.unsubscribe(job_id, q)
        try:
            await ws.close()
        except Exception:
            pass
