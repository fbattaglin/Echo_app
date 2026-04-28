// filepath: frontend/src/components/RetryButton.tsx
import { RefreshCw } from "lucide-react";

interface Props {
  onClick: () => void;
  label?: string;
}

export function RetryButton({ onClick, label = "Retry" }: Props) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md
                 bg-primary-50 text-primary-600 hover:bg-primary-100
                 border border-primary-100 transition-colors"
    >
      <RefreshCw size={14} />
      {label}
    </button>
  );
}
