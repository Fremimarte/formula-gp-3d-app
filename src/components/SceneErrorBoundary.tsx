import { Component, ErrorInfo, ReactNode } from 'react';

interface SceneErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle: string;
  backLabel: string;
  onReset: () => void;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
}

export class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  public state: SceneErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('3D scene boundary caught error:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-[#090b10] text-white p-6 text-center">
          <p className="font-display text-lg font-bold tracking-wide">{this.props.fallbackTitle}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onReset();
            }}
            className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 font-display text-sm font-bold tracking-wider text-white transition-colors"
          >
            {this.props.backLabel}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
