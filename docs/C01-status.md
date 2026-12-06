# C01 — Workshop foundation

Implementation added; acceptance pending execution.

## Delivered

- Static-host-compatible hash navigation: root and /#/play remain warehouse; /#/workshop opens the new workshop. An unobtrusive Workshop link is the only addition to gameplay UI.
- Separate WorkshopScreen and WarehouseScreen component lifetimes. Switching screen unmounts the previous canvas and associated handlers; entering gameplay mounts the existing warehouse from its original spawn and readiness state.
- One render-only preview using the existing ForkliftModel and ForkCarriageModel, a simple pedestal, studio lighting, explicit left/right 45-degree rotation and reset view. Preview has no Rapier instance, no warehouse driving/camera/reset listeners and no per-option canvas.
- A responsive desktop assembly bench, five accessible tabs with left/right/Home/End keyboard navigation and a visible focus outline. One fitted default plus two clearly labeled planned designs per category. Placeholder illustrations identify the group, not a finished design. No inert asset-selection controls or claims that the 15 models exist.
- Shared renderer fallback/error boundary and separate readiness marker; respects reduced-motion preference for preview rotation. Play and return remain available if preview fails.
- No changes to the existing vehicle model, physics, camera, inputs, scene geometry or dependencies. C02/C03 will create actual asset slots and meshes; C04 persistence and default-entry switch are not included.

## Evidence and gate

The last available completed central regression is [47633939746](https://github.com/vjurcutiu/fl-validator/actions/runs/47633939746), passed 40 unit, 32 simulation, 10 browser tests and production build. It predates the pressure-relief and camera-buffer follow-ups. The owner accepted the current gameplay during hands-on play. No newer automated baseline was found, so the exact current gameplay baseline remains open; run it before proceeding to C02 visual integration. This foundation patch deliberately leaves all physics/model code unchanged.

| Check | Coverage | Status |
| --- | --- | --- |
| C01-T01 | Real browser workshop preview, all five categories, original model rotation/reset, Play/return. | Added; not executed |
| C01-T02 | Scene transitions, one canvas, input listener cleanup, fresh gameplay, back/forward, refresh. | Added; not executed |
| C01-T03 | Keyboard tabs, screenshots and horizontal overflow checks at 900×600, 1280×800 and 1920×1080; manual visual review. | Added; execution and visual review pending |
| C01-T04 | Original smoke/direct-play route plus full existing gameplay regression. Route parsing/category metadata unit checks. | Added/preserved; not executed |

Local authoring environment has previously been unable to install npm dependencies. No full TypeScript/Vite, Vitest, Rapier or Playwright execution is claimed for this revision. Run from the game directory: git pull, make dev, open http://127.0.0.1:5173/#/workshop. Use make test-unit, make test-simulation and make test-e2e (or the full make test) after stopping any conflicting preview. Use make validate PROJECT=stemgame from fl-validator for central regression. No Actions dispatch. Formal acceptance remains D09.
