// filepath: frontend/src/hooks/useExcelPreview.ts
import { useMutation } from "@tanstack/react-query";
import { previewBatch, type BatchPreviewResponse } from "../api/client";

export function useExcelPreview() {
  return useMutation<BatchPreviewResponse, Error, File>({
    mutationFn: previewBatch,
  });
}
