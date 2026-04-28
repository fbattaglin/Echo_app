// filepath: frontend/src/components/Toast.tsx
import {
  useCallback,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle, Info, X } from "lucide-react";
import { ToastContext, type ToastType } from "../hooks/useToast";

// ── Types ──────────────────────────────────────────────────────────────────

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

// ── Single toast card ──────────────────────────────────────────────────────

const ICONS: Record<ToastType, typeof Info> = {
  info: Info,
  success: CheckCircle,
  error: AlertCircle,
};

const CARD_STYLES: Record<ToastType, string> = {
  info: "bg-surface border-border text-[var(--color-text)]",
  success: "bg-success-50 border-success-600/20 text-success-600",
  error: "bg-error-50 border-error-600/20 text-error-600",
};

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: () => void;
}) {
  const Icon = ICONS[toast.type];
  return (
    <div
      className={`animate-toast flex items-start gap-3 px-4 py-3 rounded-lg border
                  shadow-depth text-sm max-w-xs w-full ${CARD_STYLES[toast.type]}`}
      role="alert"
    >
      <Icon size={16} className="flex-shrink-0 mt-0.5" aria-hidden />
      <span className="flex-1 leading-snug">{toast.message}</span>
      <button
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="flex-shrink-0 opacity-50 hover:opacity-100 transition-opacity
                   focus:outline-none focus-visible:ring-2 focus-visible:ring-current rounded"
      >
        <X size={14} />
      </button>
    </div>
  );
}

// ── Provider ───────────────────────────────────────────────────────────────

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastType = "info") => {
      const id = ++nextId.current;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastCard toast={toast} onDismiss={() => dismiss(toast.id)} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
