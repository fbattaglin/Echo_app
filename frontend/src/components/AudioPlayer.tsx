// filepath: frontend/src/components/AudioPlayer.tsx
import { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause } from "lucide-react";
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

  const url = audioUrl(jobId);

  useEffect(() => {
    if (!containerRef.current) return;

    setReady(false);
    setPlaying(false);
    setError(false);

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: theme.primary100,
      progressColor: theme.primary600,
      height: 56,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      cursorColor: theme.primary700,
      url,
    });

    wsRef.current = ws;

    ws.on("ready", () => setReady(true));
    ws.on("play", () => setPlaying(true));
    ws.on("pause", () => setPlaying(false));
    ws.on("finish", () => setPlaying(false));

    // Throttle audioprocess to avoid excessive re-renders
    let lastUpdate = 0;
    ws.on("audioprocess", () => {
      const now = Date.now();
      if (now - lastUpdate >= 100) {
        lastUpdate = now;
      }
    });

    ws.on("error", (err) => {
      // Ignore AbortError from React Strict Mode double-mount cleanup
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
  }, [url]);

  const togglePlay = () => {
    wsRef.current?.playPause();
  };

  if (error) {
    return (
      <div className="flex items-center gap-3 p-3 bg-error-50 rounded-lg border border-error-600/20">
        <p className="text-sm text-error-600 flex-1">Failed to load audio</p>
        <RetryButton onClick={() => setError(false)} />
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-lg border border-border p-4 shadow-subtle">
      <div className="flex items-center gap-3">
        <button
          onClick={togglePlay}
          disabled={!ready}
          className="flex-shrink-0 w-9 h-9 flex items-center justify-center
                     rounded-full bg-primary-600 text-white
                     hover:bg-primary-700 disabled:opacity-40 transition-colors"
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <div ref={containerRef} className="flex-1 min-w-0" />
      </div>
      <a
        href={url}
        download={`echo_${jobId}.mp3`}
        className="mt-2 text-xs text-primary-600 hover:underline block"
      >
        Download MP3
      </a>
    </div>
  );
}
