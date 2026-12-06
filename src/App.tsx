import { useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { sceneConfig } from './scene/config';
import { WarehouseScene } from './scene/WarehouseScene';
import { RenderBoundary, RenderError } from './scene/RenderBoundary';
import { screenFromHash } from './navigation';
import { WorkshopScreen } from './workshop/WorkshopScreen';
import './workshop/workshop.css';

function WarehouseScreen() {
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
      <a className="warehouse-workshop-link" href="#/workshop">Workshop</a>
    </main>
  );
}

export function App() {
  const [screen, setScreen] = useState(() => screenFromHash(window.location.hash));

  useEffect(() => {
    const sync = () => setScreen(screenFromHash(window.location.hash));
    window.addEventListener('hashchange', sync);
    sync();
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  // Different component trees ensure only the active scene owns a canvas,
  // readiness flag and input listeners. Returning to play mounts fresh physics.
  return screen === 'workshop' ? <WorkshopScreen /> : <WarehouseScreen />;
}
