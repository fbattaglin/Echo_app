// filepath: frontend/src/hooks/useSpeakers.ts
import { useQuery } from "@tanstack/react-query";
import { fetchSpeakers } from "../api/client";

export function useSpeakers() {
  return useQuery({
    queryKey: ["speakers"],
    queryFn: fetchSpeakers,
    staleTime: Infinity,   // speakers list never goes stale during a session
    retry: 8,
    retryDelay: 15_000,    // Qwen3-TTS cold-load may take 30-60s; backend retries up to 2 min
  });
}
