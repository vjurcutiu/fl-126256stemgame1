import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { RenderBoundary } from '../scene/RenderBoundary';
import { workshopCategories } from './categories';
import type { WorkshopCategoryId } from './categories';
import { WorkshopPreview } from './WorkshopPreview';
import { PREVIEW_STEP, PREVIEW_DRAG_RADIANS_PER_PIXEL } from './previewMath';
import { workshopPresets, matchingPreset } from './presets';
import { AssetThumbnail } from './AssetThumbnail';
import { resolveAsset } from '../vehicle/assets/catalog';
import type { ForkliftBuildV1, ForkliftSlot } from '../vehicle/assets/catalog';

const designCounts = workshopCategories.map(({ options }) => options.filter((option) => option.status === 'ready').length);
const partCount = designCounts.reduce((sum, count) => sum + count, 0);
const buildCount = designCounts.reduce((product, count) => product * count, 1);

function PartIllustration({ slot }: { slot: WorkshopCategoryId }) {
  // Compact category icons; individual part cards use mesh miniatures.
  return (
    <svg viewBox="0 0 64 48" aria-hidden="true" focusable="false">
      {slot === 'wheels' ? (
        <><circle cx="32" cy="24" r="18" fill="currentColor"/><circle cx="32" cy="24" r="9" fill="#e2eceb"/><circle cx="32" cy="24" r="4" fill="currentColor"/></>
      ) : slot === 'forks' ? (
        <><path d="M18 5v27h31v7H11V5zM35 5v16h20v7H28V5z" fill="currentColor"/></>
      ) : slot === 'cabin' ? (
        <><path d="M10 40V7h44v33h-7V14H17v26z" fill="currentColor"/><rect x="22" y="27" width="20" height="13" rx="3" fill="currentColor"/></>
      ) : slot === 'body' ? (
        <><rect x="7" y="11" width="50" height="27" rx="8" fill="currentColor"/><rect x="16" y="18" width="20" height="6" rx="2" fill="#e2eceb"/></>
      ) : (
        <><rect x="16" y="8" width="32" height="32" rx="8" fill="currentColor"/><path d="M24 24h16M32 16v16" stroke="#e2eceb" strokeWidth="4" strokeLinecap="round"/></>
      )}
    </svg>
  );
}

function PreviewFallback() {
  return <div className="workshop-preview-error" role="alert"><strong>Preview unavailable</strong><span>Enable WebGL 2 to inspect your machine in 3D. You can still choose and save parts.</span></div>;
}

export function WorkshopScreen({ build, onSelect, onReset, onPreset, savedLocally }: {
  build: ForkliftBuildV1;
  onSelect: (slot: ForkliftSlot, id: string) => void;
  onReset: () => void;
  onPreset: (build: ForkliftBuildV1) => void;
  savedLocally: boolean | null;
}) {
  const [category, setCategory] = useState<WorkshopCategoryId>('wheels');
  const [view, setView] = useState(0);
  const [raised, setRaised] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ pointer: number; x: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [previewSupported, setPreviewSupported] = useState<boolean | null>(null);
  const checkedSupport = useRef(false);
  const markReady = useCallback(() => setReady(true), []);
  const markUnavailable = useCallback(() => {
    setReady(false);
    setPreviewFailed(true);
  }, []);

  useEffect(() => {
    if (checkedSupport.current) return;
    checkedSupport.current = true;
    // Probe on an unattached canvas, then immediately release the context.
    // Avoid mounting an async R3F renderer on a browser without WebGL 2.
    // The fallback DOM itself must remain pure: Canvas may mount its HTML
    // fallback children even when the real WebGL renderer is available.
    let context: WebGL2RenderingContext | null = null;
    try {
      context = document.createElement('canvas').getContext('webgl2');
      setPreviewSupported(context !== null);
      if (!context) markUnavailable();
    } catch {
      setPreviewSupported(false);
      markUnavailable();
    } finally {
      try { context?.getExtension('WEBGL_lose_context')?.loseContext(); }
      catch { /* The probe never becomes a live renderer. */ }
    }
  }, [markUnavailable]);
  const active = workshopCategories.find((item) => item.id === category)!;
  const readyCount = active.options.filter((option) => option.status === 'ready').length;
  const preset = matchingPreset(build);

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (previewFailed || !ready || !event.isPrimary || event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, x: event.clientX };
    setDragging(true);
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const activeDrag = drag.current;
    if (!activeDrag || activeDrag.pointer !== event.pointerId) return;
    const movement = event.clientX - activeDrag.x;
    activeDrag.x = event.clientX;
    setView((angle) => angle + movement * PREVIEW_DRAG_RADIANS_PER_PIXEL);
  }
  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function selectByKeyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = workshopCategories.length;
    const next = event.key === 'ArrowRight' ? (index + 1) % count :
      event.key === 'ArrowLeft' ? (index + count - 1) % count :
      event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : null;
    if (next === null) return;
    event.preventDefault();
    const id = workshopCategories[next].id;
    setCategory(id);
    document.getElementById('workshop-tab-' + id)?.focus();
  }

  return (
    <main className="workshop" aria-label="Forklift workshop" data-testid="workshop" data-preview-ready={ready}>
      <header className="workshop-header">
        <div className="workshop-brand">
          <span className="workshop-brand-mark" aria-hidden="true">K</span>
          <div><span className="workshop-brand-name">KUBOT</span><span className="workshop-brand-label">BUILD LAB</span></div>
        </div>
        <a href="#/play" className="workshop-header-link">Go to warehouse <span aria-hidden="true">→</span></a>
      </header>
      <section className="workshop-heading">
        <div>
          <p className="workshop-eyebrow">01 / YOUR MACHINE</p>
          <h1>Build your forklift.</h1>
          <p>Mix five modules. Build something brilliant. Put it to work.</p>
        </div>
        <span className="workshop-module-note">{partCount} PARTS · {buildCount.toLocaleString('en-US')} BUILDS</span>
      </section>
      <div className="workshop-grid">
        <section className="workshop-preview" aria-label="Live forklift preview">
          <div className="workshop-preview-label"><span className="workshop-live-dot" aria-hidden="true"/>{previewFailed ? 'PREVIEW UNAVAILABLE' : ready ? 'LIVE 3D PREVIEW' : 'LOADING PREVIEW'}</div>
          <div className="workshop-stage-number" aria-hidden="true">01<span> / BUILD BAY</span></div>
          <div className={'workshop-canvas' + (dragging ? ' is-dragging' : '')} data-testid="workshop-preview"
            onPointerDown={beginDrag} onPointerMove={moveDrag} onPointerUp={endDrag}
            onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
            {previewFailed ? <PreviewFallback /> : previewSupported && (
              <RenderBoundary fallback={<PreviewFallback />} onFailure={markUnavailable}>
                <Canvas orthographic shadows frameloop="demand"
                  camera={{ position: [4.5, 3.2, 4.5], zoom: 100, near: 0.1, far: 60 }}
                  dpr={[1, 1.5]} fallback={<PreviewFallback />}
                >
                  <WorkshopPreview view={view} raised={raised} onReady={markReady} build={build} />
                </Canvas>
              </RenderBoundary>
            )}
            {!previewFailed && <span className="workshop-drag-hint" aria-hidden="true">↔ &nbsp; DRAG TO ROTATE</span>}
          </div>
          <div className="workshop-viewbar">
            <button type="button" className="workshop-icon-button" disabled={!ready || previewFailed} aria-label="Rotate preview left" onClick={() => setView((angle) => angle - PREVIEW_STEP)}>↶</button>
            <div><strong>{preset ? preset.label + ' build' : 'Your custom build'}</strong><span>Inspect from every side</span></div>
            <button type="button" className="workshop-icon-button" disabled={!ready || previewFailed} aria-label="Rotate preview right" onClick={() => setView((angle) => angle + PREVIEW_STEP)}>↷</button>
            <button type="button" className="workshop-text-button" disabled={!ready || previewFailed} onClick={() => { setView(0); setRaised(false); }}>Reset view</button>
            <button type="button" className="workshop-lift-demo" disabled={!ready || previewFailed} aria-pressed={raised} onClick={() => setRaised((value) => !value)}>{raised ? 'Lower forks' : 'Raise forks'}</button>
          </div>
          <dl className="workshop-build-summary" aria-label="Fitted parts">
            {workshopCategories.map((item) => <div key={item.id}><dt>{item.label}</dt><dd>{resolveAsset(item.id, build.slots[item.id]).name}</dd></div>)}
          </dl>
        </section>

        <section className="workshop-panel" aria-label="Part categories">
          <div className="workshop-panel-heading"><span className="workshop-eyebrow">02 / ASSEMBLY BENCH</span><h2>Choose your parts</h2></div>
          <div className="workshop-presets" role="group" aria-label="Build presets">
            {workshopPresets.map((choice) => (
              <button key={choice.id} type="button" aria-label={choice.label + ' preset'}
                aria-pressed={preset?.id === choice.id} onClick={() => onPreset(choice.build)}>
                <span className="workshop-preset-dot" style={{ backgroundColor: choice.color }} aria-hidden="true"/>
                <span><strong>{choice.label}</strong><small>{choice.description}</small></span>
              </button>
            ))}
          </div>
          <div className="workshop-tabs" role="tablist" aria-label="Part groups">
            {workshopCategories.map((item, index) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={'workshop-tab-' + item.id}
                aria-selected={category === item.id}
                aria-controls="workshop-options"
                tabIndex={category === item.id ? 0 : -1}
                onClick={() => setCategory(item.id)}
                onKeyDown={(event) => selectByKeyboard(event, index)}
              >
                <PartIllustration slot={item.id}/><span>{item.label}</span>
              </button>
            ))}
          </div>
          <div className="workshop-options" id="workshop-options" role="tabpanel" aria-labelledby={'workshop-tab-' + category}>
            <div className="workshop-options-heading"><h3>{active.label}</h3><span>{readyCount} designs available</span></div>
            <div className="workshop-option-list" key={category}>
              {active.options.map((option) => {
                const fitted = option.id === build.slots[category];
                const planned = option.status !== 'ready';
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={'workshop-option' + (fitted ? ' is-selected' : planned ? ' is-upcoming' : '')}
                    disabled={planned}
                    aria-pressed={fitted}
                    data-asset-id={option.id}
                    onClick={() => onSelect(category, option.id)}
                  >
                    <span className="workshop-option-art"><AssetThumbnail asset={option}/></span>
                    <span className="workshop-option-text"><strong>{option.name}</strong><span>{option.subtitle}</span></span>
                    <span className="workshop-option-status">{fitted && <span aria-hidden="true" className="workshop-fitted-check">✓ </span>}<span>{fitted ? 'FITTED' : planned ? 'PLANNED' : 'FIT'}</span></span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="workshop-build-actions">
            <span className="workshop-save-status" role="status" data-testid="build-save-status">
              {savedLocally === null ? 'Preparing build…' : savedLocally ? 'Saved on this device' : 'Session only · local storage unavailable'}
            </span>
            <button type="button" className="workshop-reset-build" onClick={onReset}>Reset build</button>
          </div>
          <p className="workshop-hint">{readyCount === active.options.length ? 'Mix any parts. Driving controls stay the same.' : 'More swappable designs are in development.'}</p>
          <a className="workshop-play" href="#/play"><span>Play in the warehouse</span><span aria-hidden="true">▶</span></a>
        </section>
      </div>
      <footer className="workshop-footer"><span>BUILD • TEST • PLAY</span><span>Five part groups · One working machine</span></footer>
    </main>
  );
}
