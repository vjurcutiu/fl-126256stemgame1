import { useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { sceneConfig } from './scene/config';
import { WarehouseScene } from './scene/WarehouseScene';
import { RenderBoundary, RenderError } from './scene/RenderBoundary';
import { screenFromHash } from './navigation';
import { WorkshopScreen } from './workshop/WorkshopScreen';
import { DEFAULT_BUILD, sanitizeBuild, selectAsset } from './vehicle/assets/catalog';
import { loadBuild, saveBuild } from './vehicle/assets/storage';
import type { ForkliftBuildV1, ForkliftSlot } from './vehicle/assets/catalog';
import { useSceneReset } from './scene/reset';
import { CameraTurnSignal } from './scene/cameraTurnSignal';
import { CAMERA_LABELS, nextCameraMode } from './scene/cameraViews';
import type { CameraMode } from './scene/cameraViews';
import { useTouchInput } from './touch/useTouchInput';
import { TouchToolbar, TouchDrivingControls } from './touch/TouchControls';
import { GraphicsQualitySelect } from './scene/GraphicsQualitySelect';
import { DesktopControlGuide } from './scene/DesktopControlGuide';
import { graphicsBudget, graphicsDpr, resolveGraphicsQuality, loadGraphicsPreference, saveGraphicsPreference } from './scene/graphicsQuality';
import type { GraphicsPreference } from './scene/graphicsQuality';
import './workshop/workshop.css';
import './touch/touch.css';

function WarehouseScreen({ build, graphics, onGraphics }: {
  build: ForkliftBuildV1;
  graphics: GraphicsPreference;
  onGraphics: (preference: GraphicsPreference) => void;
}) {
  const [ready, setReady] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
  const reset = useSceneReset();
  const [camera] = useState(() => new CameraTurnSignal());
  const [mode, setMode] = useState<CameraMode>('isometric');
  const cycleCamera = useCallback(() => setMode(nextCameraMode), []);
  const touch = useTouchInput();
  const quality = resolveGraphicsQuality(graphics, touch.enabled);
  const budget = graphicsBudget(quality);
  const markFailed = useCallback(() => { touch.input.clear(); setReady(false); }, [touch.input]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (!ready || event.code !== 'KeyV' || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
      event.preventDefault();
      cycleCamera();
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [ready, cycleCamera]);

  return (
    <main
      className={'warehouse' + (touch.enabled ? ' is-touch' : ' is-desktop') + (mode === 'isometric' ? ' is-overview' : '')}
      aria-label="STEM warehouse demo"
      data-testid="warehouse"
      data-scene-ready={ready}
      data-graphics-preference={graphics}
      data-graphics-quality={quality}
    >
      {touch.enabled && <TouchToolbar input={touch.input} camera={camera} reset={reset} ready={ready} mode={mode} onCycleCamera={cycleCamera}
        graphics={graphics} quality={quality} onGraphics={onGraphics} />}
      <div className="warehouse-stage">
        <RenderBoundary onFailure={markFailed}>
          <Canvas
            orthographic
            shadows={budget.shadowMapSize > 0}
            camera={sceneConfig.camera}
            dpr={graphicsDpr(quality)}
            frameloop="always"
            fallback={<RenderError />}
          >
            <WarehouseScene onReady={markReady} build={build} reset={reset} camera={camera} touch={touch.input} mode={mode} lightingProfile={budget.lightingProfile} quality={quality} graphics={graphics} />
          </Canvas>
        </RenderBoundary>
      </div>
      {touch.enabled
        ? <TouchDrivingControls input={touch.input} ready={ready} />
        : <>
          <div className="warehouse-view-actions">
            <button type="button" className="warehouse-camera-switch" aria-label="Switch camera view"
              title="Switch camera view (V)" disabled={!ready} onClick={cycleCamera}
              onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') event.stopPropagation(); }}>
              <span>{CAMERA_LABELS[mode].name}</span><kbd>V</kbd>
            </button>
            <GraphicsQualitySelect preference={graphics} quality={quality} onChange={onGraphics} disabled={!ready} />
            <button type="button" className="warehouse-reset-button" aria-label="Reset level"
              title="Reset level (R)" disabled={!ready}
              onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') event.stopPropagation(); }}
              onClick={() => { touch.input.clear(); reset.request('manual'); }}>Reset <kbd>R</kbd></button>
            <a className="warehouse-workshop-link" href="#/workshop">Workshop</a>
          </div>
          {mode === 'isometric' && <DesktopControlGuide />}
        </>}
    </main>
  );
}

export function App() {
  const [screen, setScreen] = useState(() => screenFromHash(window.location.hash));
  const [build, setBuild] = useState<ForkliftBuildV1>(() => loadBuild());
  const [graphics, setGraphics] = useState<GraphicsPreference>(loadGraphicsPreference);
  const [savedLocally, setSavedLocally] = useState<boolean | null>(null);
  const chooseAsset = useCallback((slot: ForkliftSlot, id: string) => {
    setBuild((previous) => selectAsset(previous, slot, id));
  }, []);
  const resetBuild = useCallback(() => setBuild(DEFAULT_BUILD), []);
  const choosePreset = useCallback((preset: ForkliftBuildV1) => setBuild(sanitizeBuild(preset)), []);

  // Save committed state, not inside a React updater. Storage failures
  // never block preview, selection, navigation or gameplay.
  useEffect(() => {
    setSavedLocally(saveBuild(build));
  }, [build]);
  useEffect(() => { saveGraphicsPreference(graphics); }, [graphics]);

  useEffect(() => {
    const sync = () => setScreen(screenFromHash(window.location.hash));
    window.addEventListener('hashchange', sync);
    sync();
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  // Different component trees ensure only the active scene owns a canvas,
  // readiness flag and input listeners. Returning to play mounts fresh physics.
  return screen === 'workshop'
    ? <WorkshopScreen build={build} onSelect={chooseAsset} onReset={resetBuild} onPreset={choosePreset} savedLocally={savedLocally} />
    : <WarehouseScreen build={build} graphics={graphics} onGraphics={setGraphics} />;
}
