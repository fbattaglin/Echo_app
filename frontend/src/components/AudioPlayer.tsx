// filepath: frontend/src/components/AudioPlayer.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause, Download, Loader2 } from "lucide-react";
import { theme } from "../theme";
import { audioUrl } from "../api/client";
import { RetryButton } from "./RetryButton";

interface Props {
  jobId: string;
}

export function AudioPlayer({ jobId }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);

  // ⚠️ CRITICAL: memoize so the URL is stable across re-renders.
  // audioUrl() embeds Date.now() for cache-busting. Without useMemo, every render
  // produces a new string, the useEffect dependency fires, WaveSurfer is destroyed
  // and re-created in an infinite loop before audio ever plays.
  const stableUrl = useMemo(() => audioUrl(jobId), [jobId]);

  useEffect(() => {
    if (!containerRef.current) return;

    setReady(false);
    setPlaying(false);
    setError(false);

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: theme.primary100,
      progressColor: theme.primary600,
      height: 52,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      cursorColor: theme.primary700,
      url: stableUrl,
    });

    wsRef.current = ws;

    ws.on("ready", () => setReady(true));
    ws.on("play", () => setPlaying(true));
    ws.on("pause", () => setPlaying(false));
    ws.on("finish", () => setPlaying(false));

    ws.on("error", (err) => {
      // AbortError is thrown by WaveSurfer's own cleanup in React Strict Mode
      // double-mount — safe to ignore.
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("WaveSurfer error:", err);
      setError(true);
    });

    return () => {
      try {
        ws.destroy();
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
      wsRef.current = null;
    };
  }, [stableUrl]); // stableUrl only changes when jobId changes — not on every render

  if (error) {
    return (
      <div className="flex items-center gap-3 p-3 bg-error-50 rounded-lg border border-error-600/20">
        <p className="text-sm text-error-600 flex-1">Failed to load audio</p>
        <RetryButton onClick={() => setError(false)} />
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-lg border border-border p-4 shadow-subtle space-y-3">
      <div className="flex items-center gap-3">
        {/* Play / pause */}
        <button
          onClick={() => wsRef.current?.playPause()}
          disabled={!ready}
          aria-label={playing ? "Pause" : "Play"}
          className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-full
                     bg-primary-600 text-white
                     hover:bg-primary-700 active:bg-primary-900
                     disabled:opacity-40 disabled:cursor-not-allowed
                     transition-all duration-200
                     focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        >
          {!ready ? (
            <Loader2 size={15} className="animate-spin" aria-hidden />
          ) : playing ? (
            <Pause size={15} aria-hidden />
          ) : (
            <Play size={15} aria-hidden />
          )}
        </button>

        {/* WaveSurfer mount point — explicit block width, min-height reserves space */}
        <div className="relative flex-1 min-w-0">
          {/* Skeleton shown while WaveSurfer decodes; absolute so it doesn't push layout */}
          {!ready && (
            <div
              className="absolute inset-0 flex items-end gap-px pointer-events-none"
              style={{ height: 52 }}
              aria-hidden
            >
              {Array.from({ length: 48 }).map((_, i) => {
                const h = 6 + Math.abs(Math.sin(i * 0.55 + 1) * 24);
                return (
                  <div
                    key={i}
                    className="flex-1 bg-border rounded-sm animate-pulse"
                    style={{ height: `${h}px`, animationDelay: `${i * 25}ms` }}
                  />
                );
              })}
            </div>
          )}
          {/* Container div — block width from parent, height set by WaveSurfer */}
          <div
            ref={containerRef}
            className="w-full"
            style={{ minHeight: 52, opacity: ready ? 1 : 0, transition: "opacity 0.3s" }}
          />
        </div>
      </div>

      {/* Download — fresh URL on click for cache-busting */}
      <a
        href={audioUrl(jobId)}
        download={`echo_${jobId}.mp3`}
        className="flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-700
                   hover:underline transition-colors w-fit
                   focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded"
      >
        <Download size={12} aria-hidden />
        Download MP3
      </a>
    </div>
  );
}
