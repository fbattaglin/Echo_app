// filepath: frontend/src/hooks/useSpeakers.ts
import { useQuery } from "@tanstack/react-query";
import { fetchSpeakers } from "../api/client";

export function useSpeakers() {
  return useQuery({
    queryKey: ["speakers"],
    queryFn: fetchSpeakers,
    staleTime: Infinity,   // speakers list never goes stale during a session
    retry: (failureCount, error) => {
      // Don't retry if the backend explicitly failed to load the model (e.g. 401/500)
      if (error instanceof Error && error.message.includes("500")) return false;
      return failureCount < 3;
    },
    retryDelay: 5000,
  });
}
