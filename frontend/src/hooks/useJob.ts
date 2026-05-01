// filepath: frontend/src/hooks/useJob.ts
import { useEffect, useRef, useState } from "react";
import { connectJobWs, type WsProgressMessage } from "../api/client";

export interface JobState {
  status: WsProgressMessage["status"] | null;
  progress: number;
  message: string | null;
  output_filename: string | null;
  error_message: string | null;
  done: boolean;
}

const TERMINAL = new Set(["done", "error"]);

// Reconnect with exponential backoff: 1s → 2s → 4s → 8s → 16s → 30s (cap).
// Stops reconnecting once a terminal status is received via a WS message —
// distinguishes "job finished cleanly" from "connection dropped mid-job".
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 30_000;

export function useJob(jobId: string | null): JobState {
  const [state, setState] = useState<JobState>({
    status: null,
    progress: 0,
    message: null,
    output_filename: null,
    error_message: null,
    done: false,
  });

  const terminalRef = useRef(false);
  const attemptRef = useRef(0);

  useEffect(() => {
    if (!jobId) return;

    // Reset on new job
    terminalRef.current = false;
    attemptRef.current = 0;
    setState({
      status: null,
      progress: 0,
      message: null,
      output_filename: null,
      error_message: null,
      done: false,
    });

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let closeWs: (() => void) | null = null;

    const connect = () => {
      if (cancelled) return;

      let rAF: number | null = null;
      let lastMsg: WsProgressMessage | null = null;

      closeWs = connectJobWs(
        jobId,
        (msg) => {
          lastMsg = msg;
          if (rAF === null) {
            rAF = requestAnimationFrame(() => {
              rAF = null;
              if (!lastMsg) return;
              setState({
                status: lastMsg.status,
                progress: lastMsg.progress,
                message: lastMsg.message ?? null,
                output_filename: lastMsg.output_filename ?? null,
                error_message: lastMsg.error_message ?? null,
                done: TERMINAL.has(lastMsg.status),
              });
              if (TERMINAL.has(lastMsg.status)) {
                terminalRef.current = true;
              }
            });
          }
        },
        // onClose: reconnect unless a terminal status was already received
        () => {
          if (cancelled || terminalRef.current) return;
          const delay = Math.min(
            RECONNECT_BASE_MS * 2 ** attemptRef.current,
            RECONNECT_MAX_MS,
          );
          attemptRef.current += 1;
          timer = setTimeout(connect, delay);
        },
      );
    };

    connect();

    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      closeWs?.();
    };
  }, [jobId]);

  return state;
}
