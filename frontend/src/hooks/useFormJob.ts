// filepath: frontend/src/hooks/useFormJob.ts
import { useCallback, useRef, useState } from "react";
import { type JobCreatedResponse } from "../api/client";
import { useJob, type JobState } from "./useJob";

export interface FormJobState {
  jobId: string | null;
  loading: boolean;
  submitError: string | null;
  job: JobState;
  submit: (handler: () => Promise<JobCreatedResponse>) => Promise<void>;
  reset: () => void;
}

export function useFormJob(): FormJobState {
  const [jobId, setJobId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const job = useJob(jobId);

  const submit = useCallback(
    async (handler: () => Promise<JobCreatedResponse>) => {
      // Guard: reject concurrent submissions. This prevents the race condition
      // where a double-click tears down the active WebSocket connection.
      if (submittingRef.current) return;
      submittingRef.current = true;

      setLoading(true);
      setSubmitError(null);
      // Do NOT null jobId here — that would destroy the active WS connection.
      // The new jobId atomically replaces the old one after the POST succeeds.
      try {
        const response = await handler();
        setJobId(response.job_id);
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setLoading(false);
        submittingRef.current = false;
      }
    },
    [],
  );

  const reset = useCallback(() => {
    setJobId(null);
    setLoading(false);
    setSubmitError(null);
  }, []);

  return { jobId, loading, submitError, job, submit, reset };
}
