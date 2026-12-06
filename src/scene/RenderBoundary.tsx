import { Component } from 'react';
import type { ReactNode } from 'react';

export function RenderError() {
  return (
    <div className="render-error" role="alert">
      The 3D scene could not start. Please use a desktop browser with WebGL 2 enabled.
    </div>
  );
}

export class RenderBoundary extends Component<{ children: ReactNode; fallback?: ReactNode; onFailure?: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure?.();
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? <RenderError />) : this.props.children;
  }
}
