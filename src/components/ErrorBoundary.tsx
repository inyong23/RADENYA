import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center p-8 bg-black/40 backdrop-blur-xl border border-red-500/20 rounded-3xl m-4 md:m-8 text-center min-h-[400px]">
          <AlertTriangle className="w-16 h-16 text-red-500 mb-6 mx-auto" />
          <h2 className="text-2xl font-display font-bold text-white mb-2 tracking-tight">Component Error</h2>
          <p className="text-slate-400 text-sm mb-6 max-w-md mx-auto">
            A safe fallback was activated to prevent a crash. The core application remains online.
          </p>
          <div className="bg-black/50 p-4 rounded-xl border border-white/5 max-w-lg w-full overflow-auto text-left">
            <p className="text-red-400 font-mono text-xs break-words">
              {this.state.error?.toString()}
            </p>
          </div>
          <button 
            onClick={() => this.setState({ hasError: false, error: null })}
            className="mt-8 px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-colors font-bold text-xs uppercase tracking-widest"
          >
            Attempt Recovery
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
