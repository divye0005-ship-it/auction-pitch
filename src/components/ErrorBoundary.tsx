import React, { ErrorInfo, ReactNode } from 'react';
import { isChunkLoadError, safeRemoveItem, triggerGuardedChunkReload } from '../lib/safeRuntime';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: Readonly<ErrorBoundaryProps>;
  declare state: ErrorBoundaryState;
  declare setState: (state: Partial<ErrorBoundaryState>) => void;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[Auction Pitch ErrorBoundary]', error, errorInfo);
    if (isChunkLoadError(error)) {
      triggerGuardedChunkReload();
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndGoHome = () => {
    safeRemoveItem('activeRoomId');
    this.setState({ hasError: false, errorMessage: '' });
    if (window.location.pathname !== '/') {
      window.location.assign('/');
    } else {
      window.location.reload();
    }
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07090e] text-white flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl bg-[#0c1017] border border-cyan-500/30 p-8 text-center shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center mx-auto mb-5 text-2xl font-black text-cyan-400">
              !
            </div>
            <h1 className="text-2xl font-black uppercase tracking-tight mb-3">
              Quick Recovery Needed
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Auction Pitch ran into an unexpected screen hiccup or a freshly deployed update. Reloading restores your session safely.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-black font-black text-xs uppercase tracking-widest hover:opacity-95 transition-all cursor-pointer"
              >
                Reload Now
              </button>
              <button
                type="button"
                onClick={this.handleResetAndGoHome}
                className="flex-1 py-3.5 px-5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-xs uppercase tracking-widest transition-all cursor-pointer"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
