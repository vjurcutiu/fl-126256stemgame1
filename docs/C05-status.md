# C05 — Workshop visual and interaction polish

Implementation delivered; full automated and human visual acceptance pending.

## Delivered

- Dark industrial display bay with adaptive orthographic framing, lit pedestal, key/fill lights and preview-local shadows. The warehouse retains its existing renderer and all physical parameters.
- Responsive desktop assembly panel with clearer typography, colored preset choices, mesh thumbnails, selected-state check marks, visible focus, fitted-part summary, and prominent Play control. The original 15 parts and 243 combinations are unchanged.
- Classic, Monster and Robot presets are ordinary validated build selections using the existing C04 storage path. Selecting a different part leaves the preset and becomes a custom build.
- Drag-to-rotate, accessible left/right rotation buttons, shortest-path damped preview rotation, visual-only fork elevation (0.65 m), and Reset view. The lift demonstration does not affect the gameplay scene or saved configuration.
- Reduced-motion preference snaps preview motion and disables CSS transitions; changes to that preference invalidate the preview. A transient, unattached WebGL 2 support probe releases its context before mounting the live preview. The WebGL fallback leaves part selection and saving available, disables unavailable preview controls and keeps navigation accessible.
- One demand-rendered preview canvas, invalidated on model/size/input/preference changes and while animation is active. Memoized SVG thumbnails avoid repeated DOM generation during drag. No extra dependencies or assets. No changes to the game physics/controller/colliders.

## Rendering budgets and measurement method

Provisional automated studio budgets: maximum 140 forklift meshes (C03 current maximum 127); <=320 draw calls and <=200,000 triangles as reported by Three for a completed preview frame; <=180 resident geometries and <=8 textures after idle disposal. After repeated preset changes returning to Classic, allow at most 20 extra geometries and 2 extra textures versus the first Classic measurement, accounting for deferred renderer disposal. Settled preview should render at most one extra frame during a 500 ms idle observation after a 500 ms settling window.

Browser test captures active animation frame intervals, median and p95, plus draw calls, triangles, resident resources, viewport and user agent in a JSON attachment. Frame intervals measure browser render cadence, not GPU execution time. Record measurements on a representative physical desktop browser with WebGL 2 acceleration enabled; target median <=16.7 ms and p95 <=33.3 ms during preview motion. These targets are provisional, not verified or asserted against software-rendered CI. Review screenshots and actual perceived responsiveness, especially at 900x600, 1280x800 and 1920x1080. Do not advertise performance or accessibility certification without evidence.

## Regression coverage

| ID | Coverage | Status |
| --- | --- | --- |
| C05-T01 | Camera envelope, shortest-path motion, bounded delta, visual lift; desktop preset screenshots, drag and reset. | Unit and browser tests added; pending execution |
| C05-T02 | Valid presets and custom state, keyboard selection/navigation, reduced motion and preference changes, WebGL-disabled fallback and persistence. | Unit and browser tests added; pending execution |
| C05-T03 | One canvas, idle rendering, repeated preset swaps, bounded resources, active frame intervals and JSON evidence. Existing C01/C04 navigation lifecycle tests retained. | Browser tests added; pending execution |
| C05-T04 | Owner/Codex exploratory review of all designs, studio readability, accessibility, interaction and game handoff. | Pending manual review |

A dependency-free execution probe of the staged preview math and preset definitions (TypeScript annotations removed for execution) passed 2,649 numerical and catalog assertions: bounded rotation at 30/60/144 Hz, wraparound, visual lift, reduced-motion snapping, studio framing at six canvas sizes and three valid matching presets. This is not a full TypeScript compilation or browser/rendering test.

The previous recorded green validator run (47633939746) predates the customization module and final gameplay refinements. New C01–C05 tests and the original full gameplay regression still require a fresh execution. No full TypeScript, Vite, Three.js, Rapier or Playwright pass is claimed by this implementation record. No Actions dispatch. C06 is the next module batch: execute regression, inspect screenshots, record exploratory results and fix blockers before final environment art.
