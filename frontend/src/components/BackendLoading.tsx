// filepath: frontend/src/components/BackendLoading.tsx
export function BackendLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-subtle">
      <div className="text-center space-y-4">
        <div className="w-12 h-12 border-4 border-primary-100 border-t-primary-600
                        rounded-full animate-spin mx-auto" />
        <p className="text-text-muted text-sm">Loading Echo model…</p>
        <p className="text-text-muted text-xs opacity-60">First load may take up to 60 s</p>
      </div>
    </div>
  );
}
