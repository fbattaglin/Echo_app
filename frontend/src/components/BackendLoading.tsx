// filepath: frontend/src/components/BackendLoading.tsx
import { useEffect, useState } from "react";

export function BackendLoading() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const isWarmup = elapsed >= 5;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-surface-subtle gap-10 px-6">
      {/* Breathing logo — the animation signals the app is alive, not frozen */}
      <img
        src="/echo_logo.png"
        alt="Echo"
        className="w-52 object-contain animate-breathe select-none"
        style={{ filter: "drop-shadow(0 6px 20px rgba(37, 99, 235, 0.18))" }}
        draggable={false}
      />

      {/* Status copy transitions between messages as time passes */}
      <div className="text-center space-y-2 max-w-xs">
        <p className="text-sm font-medium text-[var(--color-text)] transition-all duration-700">
          {isWarmup ? "Warming up the AI engine…" : "Starting Echo…"}
        </p>
        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed transition-all duration-700">
          {isWarmup
            ? "Loading the XTTS model — this may take a minute on the first run."
            : "Connecting to the backend…"}
        </p>
        {elapsed > 1 && (
          <p className="text-xs text-[var(--color-text-muted)] opacity-40 tabular-nums">
            {elapsed}s
          </p>
        )}
      </div>
    </div>
  );
}
