import { useCallback, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { RenderBoundary, RenderError } from '../scene/RenderBoundary';
import { workshopCategories } from './categories';
import type { WorkshopCategoryId } from './categories';
import { PREVIEW_STEP, WorkshopPreview } from './WorkshopPreview';
import { AssetThumbnail } from './AssetThumbnail';
import { buildSignature, DEFAULT_BUILD } from '../vehicle/assets/catalog';
import type { ForkliftBuildV1, ForkliftSlot } from '../vehicle/assets/catalog';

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

export function WorkshopScreen({ build, onSelect, onReset, savedLocally }: {
  build: ForkliftBuildV1;
  onSelect: (slot: ForkliftSlot, id: string) => void;
  onReset: () => void;
  savedLocally: boolean | null;
}) {
  const [category, setCategory] = useState<WorkshopCategoryId>('wheels');
  const [view, setView] = useState(0);
  const [ready, setReady] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
  const active = workshopCategories.find((item) => item.id === category)!;
  const readyCount = active.options.filter((option) => option.status === 'ready').length;
  const isClassic = buildSignature(build) === buildSignature(DEFAULT_BUILD);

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
          <p>Pick your parts. Make it yours. Then take it for a spin.</p>
        </div>
        <span className="workshop-module-note">15 PARTS · 243 BUILDS</span>
      </section>
      <div className="workshop-grid">
        <section className="workshop-preview" aria-label="Live forklift preview">
          <div className="workshop-preview-label"><span className="workshop-live-dot" aria-hidden="true"/>{ready ? 'LIVE 3D PREVIEW' : 'LOADING PREVIEW'}</div>
          <div className="workshop-canvas" data-testid="workshop-preview">
            <RenderBoundary>
              <Canvas
                camera={{ position: [4.5, 3.2, 4.5], fov: 42, near: 0.1, far: 60 }}
                dpr={[1, 1.5]}
                fallback={<RenderError />}
              >
                <WorkshopPreview view={view} onReady={markReady} build={build} />
              </Canvas>
            </RenderBoundary>
          </div>
          <div className="workshop-viewbar">
            <button type="button" className="workshop-icon-button" aria-label="Rotate preview left" onClick={() => setView((angle) => angle - PREVIEW_STEP)}>↶</button>
            <div><strong>{isClassic ? 'Classic build' : 'Your build'}</strong><span>Inspect from every side</span></div>
            <button type="button" className="workshop-icon-button" aria-label="Rotate preview right" onClick={() => setView((angle) => angle + PREVIEW_STEP)}>↷</button>
            <button type="button" className="workshop-text-button" onClick={() => setView(0)}>Reset view</button>
          </div>
        </section>

        <section className="workshop-panel" aria-label="Part categories">
          <div className="workshop-panel-heading"><span className="workshop-eyebrow">ASSEMBLY BENCH</span><h2>Choose your parts</h2></div>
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
            <div className="workshop-options-heading"><h3>{active.label}</h3><span>{readyCount} of {active.options.length} ready</span></div>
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
                  <span className="workshop-option-status">{fitted ? 'FITTED' : planned ? 'PLANNED' : 'FIT'}</span>
                </button>
              );
            })}
          </div>
          <div className="workshop-build-actions">
            <span className="workshop-save-status" role="status" data-testid="build-save-status">
              {savedLocally === null ? 'Preparing build…' : savedLocally ? 'Saved on this device' : 'Session only · local storage unavailable'}
            </span>
            <button type="button" className="workshop-reset-build" onClick={onReset}>Reset build</button>
          </div>
          <p className="workshop-hint">{readyCount === active.options.length ? 'Try another part or take your build into the warehouse.' : 'More swappable designs are in development.'}</p>
          <a className="workshop-play" href="#/play"><span>Play in the warehouse</span><span aria-hidden="true">▶</span></a>
        </section>
      </div>
      <footer className="workshop-footer"><span>BUILD • TEST • PLAY</span><span>Five part groups · One working machine</span></footer>
    </main>
  );
}
