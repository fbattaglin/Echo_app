// filepath: frontend/src/components/AppErrorBoundary.tsx
import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("AppErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center p-8">
          <div className="max-w-md w-full bg-error-50 border border-error-600/20 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-error-600 mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-error-600/80 font-mono break-all">
              {this.state.error.message}
            </p>
            <button
              className="mt-4 px-4 py-2 rounded-md bg-error-600 text-white text-sm"
              onClick={() => this.setState({ error: null })}
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
