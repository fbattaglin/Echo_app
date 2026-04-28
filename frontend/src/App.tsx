// filepath: frontend/src/App.tsx
import { useRef, useState } from "react";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { BackendGate } from "./components/BackendGate";
import { SynthesizePage } from "./pages/SynthesizePage";
import { BatchPage } from "./pages/BatchPage";

type Tab = "synthesize" | "batch";
const TABS: Tab[] = ["synthesize", "batch"];

function TabButton({
  active,
  onClick,
  onKeyDown,
  children,
}: {
  active: boolean;
  onClick: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      role="tab"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`px-4 py-2 text-sm font-medium rounded-md
                  transition-all duration-200
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500
                  ${
                    active
                      ? "bg-primary-600 text-white shadow-sm"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-primary-50"
                  }`}
    >
      {children}
    </button>
  );
}

function Shell() {
  const [tab, setTab] = useState<Tab>("synthesize");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let next = idx;
    if (e.key === "ArrowRight") next = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + TABS.length) % TABS.length;
    else return;
    e.preventDefault();
    setTab(TABS[next]);
    tabRefs.current[next]?.focus();
  };

  const tabLabels: Record<Tab, string> = { synthesize: "Synthesize", batch: "Batch" };

  return (
    <div className="min-h-screen bg-surface-subtle">
      {/* Header */}
      <header className="bg-surface border-b border-border shadow-subtle sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-6">
          {/* Logo + wordmark */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <img
              src="/echo_logo.png"
              alt="Echo"
              className="h-8 object-contain"
              draggable={false}
            />
          </div>

          {/* Tab navigation */}
          <nav role="tablist" aria-label="Application sections" className="flex gap-1">
            {TABS.map((t, idx) => (
              <TabButton
                key={t}
                active={tab === t}
                onClick={() => setTab(t)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
              >
                {tabLabels[t]}
              </TabButton>
            ))}
          </nav>
        </div>
      </header>

      {/* Main — pages always mounted, hidden via Tailwind to preserve WaveSurfer state */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div role="tabpanel" className={tab === "synthesize" ? "" : "hidden"}>
          <SynthesizePage />
        </div>
        <div role="tabpanel" className={tab === "batch" ? "" : "hidden"}>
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
