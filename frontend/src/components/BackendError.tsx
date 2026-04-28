// filepath: frontend/src/components/BackendError.tsx
import { AlertCircle } from "lucide-react";

interface Props {
  onRetry: () => void;
}

export function BackendError({ onRetry }: Props) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-subtle p-8">
      <div className="max-w-sm w-full bg-error-50 border border-error-600/20 rounded-lg p-6 text-center">
        <AlertCircle className="text-error-600 mx-auto mb-3" size={32} />
        <h2 className="text-base font-semibold text-error-600 mb-1">
          Backend unavailable
        </h2>
        <p className="text-sm text-error-600/70 mb-4">
          Could not reach the Echo API. Make sure <code>run_api.py</code> is running.
        </p>
        <button
          onClick={onRetry}
          className="px-4 py-2 rounded-md bg-error-600 text-white text-sm hover:bg-error-600/90"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
