import { Component, useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { sceneConfig } from './scene/config';
import { WarehouseScene } from './scene/WarehouseScene';

function RenderError() {
  return (
    <div className="render-error" role="alert">
      The 3D scene could not start. Please use a desktop browser with WebGL 2 enabled.
    </div>
  );
}

class RenderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <RenderError /> : this.props.children;
  }
}

export function App() {
  const [ready, setReady] = useState(false);
  const markReady = useCallback(() => setReady(true), []);

  return (
    <main
      className="warehouse"
      aria-label="STEM warehouse demo"
      data-testid="warehouse"
      data-scene-ready={ready}
    >
      <RenderBoundary>
        <Canvas
          orthographic
          camera={sceneConfig.camera}
          dpr={[1, 1.5]}
          frameloop="always"
          fallback={<RenderError />}
        >
          <WarehouseScene onReady={markReady} />
        </Canvas>
      </RenderBoundary>
    </main>
  );
}
