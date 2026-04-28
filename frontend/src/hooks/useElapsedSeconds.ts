// filepath: frontend/src/hooks/useElapsedSeconds.ts
import { useEffect, useRef, useState } from "react";

interface Options {
  preserveOnStop?: boolean;
}

export function useElapsedSeconds(
  running: boolean,
  { preserveOnStop = false }: Options = {},
): number {
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (running) {
      setElapsed(0);
      intervalRef.current = setInterval(() => {
        setElapsed((s) => s + 1);
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (!preserveOnStop) {
        setElapsed(0);
      }
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running, preserveOnStop]);

  return elapsed;
}
