// filepath: frontend/src/hooks/useFormJob.ts
import { useState } from "react";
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

  const job = useJob(jobId);

  const submit = async (handler: () => Promise<JobCreatedResponse>) => {
    setLoading(true);
    setSubmitError(null);
    setJobId(null);
    try {
      const response = await handler();
      setJobId(response.job_id);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setJobId(null);
    setLoading(false);
    setSubmitError(null);
  };

  return { jobId, loading, submitError, job, submit, reset };
}
