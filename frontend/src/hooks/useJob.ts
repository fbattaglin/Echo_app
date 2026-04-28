// filepath: frontend/src/hooks/useJob.ts
import { useEffect, useState } from "react";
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

export function useJob(jobId: string | null): JobState {
  const [state, setState] = useState<JobState>({
    status: null,
    progress: 0,
    message: null,
    output_filename: null,
    error_message: null,
    done: false,
  });

  useEffect(() => {
    if (!jobId) return;

    // Reset on new job
    setState({
      status: null,
      progress: 0,
      message: null,
      output_filename: null,
      error_message: null,
      done: false,
    });

    const close = connectJobWs(
      jobId,
      (msg) => {
        setState({
          status: msg.status,
          progress: msg.progress,
          message: msg.message ?? null,
          output_filename: msg.output_filename ?? null,
          error_message: msg.error_message ?? null,
          done: TERMINAL.has(msg.status),
        });
      },
      // Unexpected WebSocket close → mark done so UI doesn't spin forever
      () => {
        setState((prev) => ({
          ...prev,
          done: true,
          error_message: prev.error_message ?? "Connection lost",
        }));
      },
    );

    return close;
  }, [jobId]);

  return state;
}
