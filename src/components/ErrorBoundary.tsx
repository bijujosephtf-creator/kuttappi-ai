import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[KUTTAPPI ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F8F6] p-6">
          <div className="max-w-md w-full bg-white border border-[#E1EAE4] rounded-3xl p-6 text-center shadow-sm">
            <h1 className="text-lg font-bold text-[#0B1F3A]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#4B5F54] leading-relaxed">
              KUTTAPPI AI encountered an issue loading this view. Your conversation and account data
              remain safe.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-sm font-semibold transition-colors"
            >
              Reload KUTTAPPI AI
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
