// filepath: frontend/src/components/JobProgress.tsx
import type { JobState } from "../hooks/useJob";
import { useElapsedSeconds } from "../hooks/useElapsedSeconds";

interface Props {
  job: JobState;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Queued…",
  running: "Processing…",
  done: "Complete",
  error: "Failed",
};

export function JobProgress({ job }: Props) {
  const running = job.status === "running" || job.status === "pending";
  const elapsed = useElapsedSeconds(running, { preserveOnStop: true });

  const barColor =
    job.status === "done"
      ? "bg-success-600"
      : job.status === "error"
        ? "bg-error-600"
        : "bg-primary-600";

  // Pulse the bar when stuck in early download phase to signal "still working"
  const downloading = running && job.progress <= 0.10;
  const pct = Math.round(job.progress * 100);
  const statusLabel = job.status ? STATUS_LABELS[job.status] ?? "Processing…" : "Processing…";

  return (
    <div className="space-y-2">
      {/* Label row */}
      <div className="flex justify-between items-center text-xs">
        <span className="text-[var(--color-text-muted)]">
          {job.message ?? statusLabel}
        </span>
        <span className="text-[var(--color-text-muted)] tabular-nums opacity-70">
          {elapsed > 0 ? `${elapsed}s` : ""}
        </span>
      </div>

      {/* Progress track */}
      <div
        className="h-1.5 rounded-full bg-primary-50 overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Job progress"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${barColor} ${downloading ? "animate-pulse" : ""}`}
          style={{ width: `${Math.max(pct, downloading ? 8 : 0)}%` }}
        />
      </div>

      {/* Percentage */}
      <div className="flex justify-end">
        <span className="text-xs text-[var(--color-text-muted)] tabular-nums opacity-60">
          {pct}%
        </span>
      </div>
    </div>
  );
}
