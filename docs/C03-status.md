# C03 — Complete fifteen-part asset pack

Implementation delivered; full automated and visual acceptance pending.

## Asset pack

Five groups, three designs each: all 15 stable asset IDs in the catalog now have real procedural geometry. The classic assets were refined as well as the ten alternatives.

| Group | Three designs |
| --- | --- |
| Wheels | Workhorse: industrial lug hubs; Mud Munchers: chunky layered tread detailing; Neon Rollers: luminous rims and spokes. |
| Forks | Steel Twins: reinforced steel; Robo Claws: segmented robot-inspired ribs; Brick Lifts: toy-like molded side panels. |
| Cabin | Workshop Cage: safety cage motif and seat; Bubble Pilot: rounded glossy pod with visor; Bot Head: robot face and ear caps. |
| Body | Yard Worker: industrial service panels; Block Builder: colored molded panels and studs; Space Tug: rounded shell with side pods. |
| Rear | Counterweight: industrial cap and marker lights; Power Cell: decorative battery charge display; Turbo Buddy: twin cosmetic booster nozzles. |

All geometry and materials are original repository-authored procedural descriptors, with no imported third-party models, texture files, external asset URLs or extra dependencies. The assets are illustrative and do not claim affiliation with any third-party toy brand. See catalog provenance records.

## Compatibility

- All variants use the original C02 mount coordinates and the original wheel radius, tire width and hub allowance. No physics/controller/collider code changed.
- All fork variants retain full-length, full-width flat upper and lower contact slabs and the same working envelope. Decorations remain inside the tine envelope. The claw motif is visual, not articulated.
- Body and rear share the original seam; cabin, mast and visual wheel bounds retain the physical dimensions. Glossy cockpit is an opaque stylized visor/pod, not a fully transparent glass simulation.
- Asset meshes use boxes, cylinders and ellipsoids. Mesh details are layered within the original physical bounds; artist review for cosmetic seams, readability and lighting remains open.
- Workshop cards show shaded SVG projections calculated from the actual asset descriptors. These are small, simplified mesh illustrations, not photorealistic renders or additional WebGL canvases.
- All selections use the existing C02 build state and actual mounted visual signature. The catalog checks slot identity and availability. C04 persistence is not implemented.
- Provisional mesh-count budget: <=24 meshes per part instance and <=140 meshes per complete forklift (including the four wheels, two tines and common mast). Current worst-case descriptor count is 127. This is a geometry complexity check, not an FPS or draw-call benchmark.

## Evidence

A dependency-free probe evaluated the authored descriptor functions with TypeScript annotations removed, using the existing config and mount coordinates. It checked all 15 variants, including both sides of wheels/tines (21 instances), 5,365 generated vertices, unique geometric definitions and 243 unique catalog combinations. The checked vertices fit their assigned envelopes. This probe does not replace the project's TypeScript compiler, actual Three.js geometry tests, or runtime rendering.

| ID | Coverage | Status |
| --- | --- | --- |
| C03-T01 | Exactly 15 renderable IDs; all 243 independent selections, no fallback or cross-slot mutation. | Permanent unit tests added; Vitest pending |
| C03-T02 | Actual Three geometry vertices, radial wheel bounds, tine surfaces, body/rear seams, geometry uniqueness and mesh budget. | Permanent unit tests added; Vitest pending |
| C03-T03 | Cycle all 15 cards, mounted signature, actual preview screenshot differences, retain other choices, in-memory gameplay and return. | Playwright added; pending execution |
| C03-T04 | Review screenshots and actual combinations at multiple angles, lift and wheel motion. | Manual visual review pending |
| C03-T05 | Procedural asset provenance and no new dependencies. | Source review recorded |

The environment cannot resolve GitHub or the npm registry for a local dependency install. No full TypeScript build, Vitest, Rapier or Playwright pass is claimed. The last confirmed full green baseline predates C01–C03 and must be rerun. Use `make dev` and open `/#/workshop` for hands-on art review; run `make validate PROJECT=stemgame` in fl-validator for regression. No Actions dispatch. C04 is durable persistence and gameplay integration.
