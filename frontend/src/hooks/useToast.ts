// filepath: frontend/src/hooks/useToast.ts
import { createContext, useContext } from "react";

export type ToastType = "info" | "success" | "error";

export interface ToastContextValue {
  addToast: (message: string, type?: ToastType) => void;
}

export const ToastContext = createContext<ToastContextValue>({ addToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}
