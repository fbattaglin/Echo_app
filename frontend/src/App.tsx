// filepath: frontend/src/App.tsx
import { useState } from "react";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { BackendGate } from "./components/BackendGate";
import { SynthesizePage } from "./pages/SynthesizePage";
import { BatchPage } from "./pages/BatchPage";

type Tab = "synthesize" | "batch";

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors
                  ${active
                    ? "bg-primary-600 text-white"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-primary-50"
                  }`}
    >
      {children}
    </button>
  );
}

function Shell() {
  const [tab, setTab] = useState<Tab>("synthesize");

  return (
    <div className="min-h-screen bg-surface-subtle">
      {/* Header */}
      <header className="bg-surface border-b border-border shadow-subtle">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-6">
          <div className="flex items-center gap-2">
            <img
              src="/logo_echo_64.png"
              alt="Echo"
              className="w-8 h-8 object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
            <span className="font-semibold text-[var(--color-text)]">Echo</span>
          </div>
          <nav className="flex gap-1">
            <TabButton active={tab === "synthesize"} onClick={() => setTab("synthesize")}>
              Synthesize
            </TabButton>
            <TabButton active={tab === "batch"} onClick={() => setTab("batch")}>
              Batch
            </TabButton>
          </nav>
        </div>
      </header>

      {/* Main — pages always mounted, hidden via Tailwind to preserve WaveSurfer state */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        <div className={tab === "synthesize" ? "" : "hidden"}>
          <SynthesizePage />
        </div>
        <div className={tab === "batch" ? "" : "hidden"}>
          <BatchPage />
        </div>
      </main>
    </div>
  );
}

export function App() {
  return (
    <AppErrorBoundary>
      <BackendGate>
        <Shell />
      </BackendGate>
    </AppErrorBoundary>
  );
}
