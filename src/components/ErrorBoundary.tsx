import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  State
> {
  state: State = {hasError: false, message: ''};

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Beklenmeyen bir hata oluştu.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F7F8FA] p-6 text-center text-slate-900 dark:bg-[#0D0F12] dark:text-[#F1F3F5]">
          <h1 className="font-display text-xl font-semibold">
            Bir şeyler ters gitti
          </h1>
          <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 min-h-[44px] rounded-xl bg-[#2556E8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1D47C4] dark:bg-[#4F7CFF]"
          >
            Yeniden Yükle
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
