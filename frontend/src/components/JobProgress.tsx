// filepath: frontend/src/components/JobProgress.tsx
import type { JobState } from "../hooks/useJob";
import { useElapsedSeconds } from "../hooks/useElapsedSeconds";

interface Props {
  job: JobState;
}

export function JobProgress({ job }: Props) {
  const running = job.status === "running" || job.status === "pending";
  const elapsed = useElapsedSeconds(running, { preserveOnStop: true });

  const barColor =
    job.status === "done"
      ? "bg-success-600"
      : job.status === "error"
        ? "bg-error-600"
        : "bg-primary-600";

  const pct = Math.round(job.progress * 100);

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs text-[var(--color-text-muted)]">
        <span>{job.message ?? "Processing…"}</span>
        <span>{elapsed > 0 ? `${elapsed}s` : ""}</span>
      </div>
      <div className="h-2 rounded-full bg-primary-50 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {job.error_message && (
        <p className="text-xs text-error-600">{job.error_message}</p>
      )}
    </div>
  );
}
