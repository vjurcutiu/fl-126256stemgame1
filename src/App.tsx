import { useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { sceneConfig } from './scene/config';
import { WarehouseScene } from './scene/WarehouseScene';
import { RenderBoundary, RenderError } from './scene/RenderBoundary';
import { screenFromHash } from './navigation';
import { WorkshopScreen } from './workshop/WorkshopScreen';
import { DEFAULT_BUILD, selectAsset } from './vehicle/assets/catalog';
import type { ForkliftBuildV1, ForkliftSlot } from './vehicle/assets/catalog';
import './workshop/workshop.css';

function WarehouseScreen({ build }: { build: ForkliftBuildV1 }) {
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
          <WarehouseScene onReady={markReady} build={build} />
        </Canvas>
      </RenderBoundary>
      <a className="warehouse-workshop-link" href="#/workshop">Workshop</a>
    </main>
  );
}

export function App() {
  const [screen, setScreen] = useState(() => screenFromHash(window.location.hash));
  const [build, setBuild] = useState<ForkliftBuildV1>(DEFAULT_BUILD);
  const chooseAsset = useCallback((slot: ForkliftSlot, id: string) => {
    setBuild((previous) => selectAsset(previous, slot, id));
  }, []);

  useEffect(() => {
    const sync = () => setScreen(screenFromHash(window.location.hash));
    window.addEventListener('hashchange', sync);
    sync();
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  // Different component trees ensure only the active scene owns a canvas,
  // readiness flag and input listeners. Returning to play mounts fresh physics.
  return screen === 'workshop'
    ? <WorkshopScreen build={build} onSelect={chooseAsset} />
    : <WarehouseScreen build={build} />;
}
