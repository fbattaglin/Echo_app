// filepath: frontend/src/api/client.ts

export interface JobCreatedResponse {
  job_id: string;
  status: string;
}

export interface JobStatusResponse {
  job_id: string;
  type: "synthesize" | "batch";
  status: "pending" | "running" | "done" | "error";
  progress: number;
  message: string | null;
  output_filename: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface WsProgressMessage {
  job_id: string;
  status: "pending" | "running" | "done" | "error";
  progress: number;
  message?: string | null;
  output_filename?: string | null;
  error_message?: string | null;
}

export interface BatchPreviewResponse {
  columns: string[];
  row_count: number;
  preview: Record<string, string>[];
  all_rows: Record<string, string>[] | null;
}

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export const fetchHealth = (): Promise<{ status: string; model_loaded: boolean }> =>
  apiFetch("/api/health");

export const fetchSpeakers = (): Promise<string[]> =>
  apiFetch("/api/speakers");

export const fetchJob = (id: string): Promise<JobStatusResponse> =>
  apiFetch(`/api/jobs/${id}`);

export const enqueueSynthesize = (fd: FormData): Promise<JobCreatedResponse> =>
  apiFetch("/api/synthesize", { method: "POST", body: fd });

export const previewBatch = (file: File): Promise<BatchPreviewResponse> => {
  const fd = new FormData();
  fd.append("file", file);
  return apiFetch("/api/batch/preview", { method: "POST", body: fd });
};

export const enqueueBatch = (fd: FormData): Promise<JobCreatedResponse> =>
  apiFetch("/api/batch", { method: "POST", body: fd });

export const audioUrl = (id: string): string =>
  `${BASE}/api/jobs/${id}/audio?t=${Date.now()}`;

export const connectJobWs = (
  id: string,
  onMessage: (msg: WsProgressMessage) => void,
  onClose?: () => void,
): (() => void) => {
  const wsBase = BASE.replace(/^http/, "ws") || `ws://${window.location.host}`;
  const ws = new WebSocket(`${wsBase}/ws/jobs/${id}`);

  ws.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data as string);
      if ((data as { type?: string }).type === "ping") return; // filter keepalive
      onMessage(data as WsProgressMessage);
    } catch {
      // ignore malformed frames
    }
  };

  ws.onclose = () => onClose?.();
  ws.onerror = () => ws.close();

  return () => ws.close();
};
