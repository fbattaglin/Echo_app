// filepath: frontend/src/components/BackendGate.tsx
import { type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchHealth } from "../api/client";
import { BackendLoading } from "./BackendLoading";
import { BackendError } from "./BackendError";

interface Props {
  children: ReactNode;
}

export function BackendGate({ children }: Props) {
  const { isSuccess, isError, refetch } = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
    refetchInterval: 2_000,
    retry: 30,
    retryDelay: 2_000,
  });

  if (isError) return <BackendError onRetry={() => void refetch()} />;
  if (!isSuccess) return <BackendLoading />;
  return <>{children}</>;
}
