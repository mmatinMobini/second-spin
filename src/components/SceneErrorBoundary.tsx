import { Component, type ErrorInfo, type ReactNode } from 'react';

interface SceneErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
  onError?: () => void;
}

interface SceneErrorBoundaryState {
  failed: boolean;
}

/**
 * Keeps a WebGL hiccup from taking down the page: if a 3D scene cannot start,
 * the marketplace falls back to its 2D presentation.
 */
export class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  state: SceneErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn('[second-spin] 3D scene unavailable, using the 2D fallback.', error.message, info.componentStack);
    this.props.onError?.();
  }

  render(): ReactNode {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}
