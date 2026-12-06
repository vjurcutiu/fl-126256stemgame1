# STEM forklift demo — requirements and implementation batches

Status: D01–D06 implemented. Central validation on 2026-12-06 passed build, 40/40 unit, 32/32 simulation and 10/10 browser tests. Hands-on play revealed over-lowering can trap the tines against a support; pressure-relief remediation and regression cases are added, rerun pending. D07–D09 remain planned; the D06 gameplay gate is not passed. See [physics remediation](docs/physics-remediation.md).
Scope: pre-contract, single-level desktop browser demonstration, not the finished client product.
Source: [KUBOT educational mini-games brief](https://www.upwork.com/jobs/~022129308350915270462).
Process: [fl-prod project instructions](https://github.com/vjurcutiu/fl-prod/blob/main/project-instructions.md).

## Demo goal

Open the browser directly into a polished, stylized 3D warehouse with one controllable forklift. Demonstrate enjoyable driving, functional lifting, physical cargo handling and stacking, and an isometric camera that rotates between four angles. There are no objectives or formal game modes: the single interactive scene is the entire demo.

The original client brief also discusses short educational mini-games, possible free play, and tablet/kiosk use. Those product requirements are not being delivered or claimed as accepted by this desktop technical demo.

## Feature register

| ID | Feature | Description |
| --- | --- | --- |
| F01 | 3D warehouse | One visually polished warehouse containing floor, walls, shelving, pallets and crates. |
| F02 | Forklift model | One visually detailed forklift with animated wheels and functional forks. |
| F03 | Isometric camera | Orthographic elevated view of the 3D scene, with four orientations. |
| F04 | Camera rotation | Smooth 90-degree rotation in either direction, without interrupting gameplay. |
| F05 | Vehicle movement | Acceleration, braking, reversing and steering with responsive arcade-style handling. |
| F06 | Fork mechanism | Raise and lower the forks within defined travel limits. |
| F07 | Cargo interaction | Pick up, transport and release crates and pallets. |
| F08 | Rigid body physics | Gravity, mass, inertia and friction for physical objects. |
| F09 | Collisions | Physical interactions between forklift, cargo, floor and surrounding obstacles. |
| F10 | Stacking | Physically simulated stable stacks and collapse of unstable stacks. |
| F11 | Lighting | Cohesive materials, ambient lighting and shadows. |
| F12 | Keyboard controls | Drive, steer, operate forks, rotate the camera and reset the level. |
| F13 | Level reset | Restore the scene, vehicle, cargo and camera to their initial state. |

## Technical direction

- React, Vite and TypeScript application shell.
- Three.js and React Three Fiber for actual 3D rendering; orthographic camera with four 90-degree-separated azimuths.
- Rapier for 3D rigid-body physics with a fixed simulation timestep.
- Zustand for application/input state where needed; keep physics state in the physics runtime rather than duplicating it each frame.
- Vitest for logic and headless simulation tests, Playwright for browser integration and screenshots.
- Use procedural or authored assets as appropriate; no interchangeable-asset framework. Start with simple geometry, then polish the same single scene.
- Keep ordinary code boundaries and physics parameters maintainable, without building a general-purpose game engine.
- Static frontend only; no backend, database or external AI service.

## Implementation batches

Complete the batches in order. D03–D06 are the highest-risk systems and require incremental simulation and hands-on gameplay validation before moving on. Test IDs below are planned acceptance checks, not claims that tests already exist or pass.

### D01 — Project initialization and rendering foundation

**Testing complexity: Low.** Dependencies: none. Supports all features.

- [x] Initialize the TypeScript/Vite application, React Three Fiber canvas and project structure.
- [x] Establish a minimal render loop, configuration, local development and production build.
- [x] Establish Vitest and Playwright entry points plus reproducible Makefile commands for setup, development, build and test execution; document prerequisites.
- [x] Browser opens directly into the scene, with no menus or loading flow beyond necessary asset initialization.

Implementation items are present in the repository. Acceptance remains pending a successful validation run; see [D01 status](docs/D01-status.md).

Acceptance checks:
- D01-T01 (smoke): application starts and renders the initial scene without uncaught errors.
- D01-T02 (build): production build succeeds and serves correctly.
- D01-T03 (tooling): documented test commands run and return meaningful exit statuses.

### D02 — Camera and rotation system

**Testing complexity: Moderate.** Depends on D01. Features: F03, F04, F12.

- [x] Set up a simple warehouse blockout and orthographic isometric camera.
- [x] Implement four orientations and clockwise/counterclockwise rotation with smooth transitions.
- [x] Maintain the scene framing and consistent camera behavior during rotation.
- [x] Define and document the keyboard mapping.

Implementation added; acceptance pending. See [D02 status](docs/D02-status.md).

Acceptance checks:
- D02-T01 (unit): four 90-degree rotations return to the initial orientation; reverse rotation is consistent.
- D02-T02 (integration): rotation commands work during play; two quick presses produce a continuous 180-degree turn, rapid bursts cannot queue more than two quarter-turns ahead of the camera, opposite input cancels buffered travel or reverses the active transition, and fresh input works after settling.
- D02-T03 (visual): inspect all four orientations; warehouse and forklift remain legible and framing is sensible.

### D03 — Physics runtime and collisions

**Testing complexity: Very high.** Depends on D01–D02. Features: F08, F09, F13.

- [x] Initialize Rapier with a fixed timestep, gravity, static warehouse colliders and dynamic cargo bodies.
- [x] Configure mass, friction, restitution and collision geometry.
- [x] Handle initialization and reset cleanly; avoid duplicated or orphaned bodies.
- [x] Add programmatic test fixtures and simulation stepping for automated tests only (no developer playground or runtime debug UI).

Implementation added; local acceptance pending. See [D03 status](docs/D03-status.md). Automatic GitHub Actions triggers have been removed at the owner's request.

Acceptance checks:
- D03-T01 (simulation): unsupported cargo falls and settles on the floor.
- D03-T02 (simulation): cargo cannot pass through ordinary walls, floor or solid obstacles under expected gameplay conditions.
- D03-T03 (simulation): gravity, friction and mass produce the intended physical response.
- D03-T04 (simulation): repeated stepping and resets produce finite transforms and no leaked bodies.
- D03-T05 (simulation/browser): varying render cadence does not substantially change fixed-step behavior within documented tolerances.

### D04 — Forklift movement and steering

**Testing complexity: Very high.** Depends on D03. Features: F02, F05, F09, F12.

- [x] Implement keyboard driving, acceleration, braking, reversing and steering.
- [x] Make handling responsive and forgiving for an arcade-style demo.
- [x] Synchronize vehicle transform and basic wheel motion with the physical controller.
- [x] Handle combined input, released keys, focus loss and camera changes without stuck movement.
- [ ] Tune speed, steering and braking in the actual scene (initial values implemented; hands-on tuning pending).

Implementation added; local acceptance and handling tuning pending. See [D04 status](docs/D04-status.md).

Acceptance checks:
- D04-T01 (simulation): scripted forward, reverse, brake and steering sequences produce expected motion and stopping behavior.
- D04-T02 (simulation): collision with walls and obstacles prevents unreasonable penetration or escape from the scene.
- D04-T03 (integration): combined keyboard inputs, key release, focus loss and camera rotation do not leave controls stuck.
- D04-T04 (exploratory): drive from all four viewing angles and navigate typical warehouse spaces; assess responsiveness, predictability and ease of control.

### D05 — Fork mechanics and cargo interaction

**Testing complexity: Very high.** Depends on D03–D04. Features: F02, F06, F07, F09, F12.

- [x] Implement visible fork lifting and lowering with bounded travel.
- [x] Synchronize fork visuals and collision/contact behavior.
- [x] Support cargo pickup, transport and release using physical interactions and limited gameplay assists if needed.
- [ ] Validate lifting and cargo stability during driving and turning (motor and contact mechanics implemented; testing and tuning pending).

Implementation added; local acceptance and handling tuning pending. See [D05 status](docs/D05-status.md).

Acceptance checks:
- D05-T01 (simulation): forks obey upper and lower travel limits.
- D05-T02 (simulation/browser): approach a pallet or compatible crate, lift it, transport it, lower it and withdraw the forks.
- D05-T03 (simulation): loaded movement, turning and braking do not cause unexpected body penetration, teleportation or invalid transforms.
- D05-T04 (integration): repeated pickup and release cycles remain reliable.
- D05-T05 (exploratory): assess pickup alignment, ease of control and visual consistency.

### D06 — Stacking and physics stability

**Testing complexity: Very high.** Depends on D05. Features: F07–F10, F13.

- [x] Enable dynamic stacking with appropriate cargo dimensions, masses and friction.
- [ ] Tune resting contacts and collision behavior for stable stacks and believable collapse (initial solver and material settings implemented; execution and tuning pending).
- [x] Support placing cargo at elevated heights within the scene's intended geometry.
- [x] Finish the keyboard level reset; restore all initial bodies, fork position, motion and camera orientation.

Implementation added; local acceptance and tuning pending. See [D06 status](docs/D06-status.md) and [gameplay gate checklist](docs/gameplay-gate.md).

Acceptance checks:
- D06-T01 (simulation/browser): centered cargo can be placed into a stable stack and remain resting.
- D06-T02 (simulation): an adequately unsupported or unbalanced stack falls and settles rather than remaining suspended.
- D06-T03 (simulation): cargo placement and collisions do not introduce persistent jitter, runaway velocity or non-finite transforms.
- D06-T04 (stress): repeated stacking, collisions and resets do not accumulate physics state or bodies.
- D06-T05 (integration): reset restores the initial scene even while the vehicle or cargo is moving.
- D06-T06 (exploratory): confirm that stacking is intuitive, convincing and enjoyable.

**Gameplay gate:** Do not proceed to final visual polish until driving, lifting and stacking work reliably with the blockout assets.

### D07 — High-quality forklift and warehouse assets

**Testing complexity: Moderate (physics regression is mandatory).** Depends on D06. Features: F01, F02, F06, F07.

- [ ] Create or source one cohesive forklift, warehouse, shelving, pallet and crate asset set.
- [ ] Use stylized, commercially presentable 3D geometry with sufficient detail to communicate the showroom concept.
- [ ] Refine wheel and fork animations and environmental details.
- [ ] Keep visual dimensions aligned with the established physics geometry. Record third-party asset licenses where applicable.
- [ ] Do not implement customization, an asset registry or a replacement system.

Acceptance checks:
- D07-T01 (visual): inspect the scene from all four camera orientations; check scale, materials and visual cohesion.
- D07-T02 (integration): wheel and fork visuals follow actual movement and lifting.
- D07-T03 (regression): rerun movement, collision, cargo and stacking tests with the polished models.
- D07-T04 (review): verify asset provenance and license compatibility with public demo distribution.

### D08 — Lighting, materials and visual polish

**Testing complexity: Moderate.** Depends on D07. Features: F01, F02, F03, F11, F12.

- [ ] Refine ambient and directional lighting, shadows, color palette and materials.
- [ ] Ensure vehicle, forks, cargo and surrounding obstacles are easily distinguishable.
- [ ] Polish camera transitions and animations without compromising input or physics.
- [ ] Add at most a minimal unobtrusive keyboard-control legend if necessary; no menus or gameplay HUD.
- [ ] Tune rendering performance for desktop browsers.

Acceptance checks:
- D08-T01 (visual): capture screenshots at all four camera orientations and inspect for clipping, shadow artifacts and visual readability.
- D08-T02 (browser): measure frame rate and frame times during driving and cargo stacking on a representative desktop; record device/browser and results.
- D08-T03 (exploratory): assess overall visual quality and playability.
- D08-T04 (regression): confirm that lighting and animation changes do not break physics or controls.

### D09 — Deployment and acceptance testing

**Testing complexity: Moderate for deployment; cumulative high-risk gameplay validation.** Depends on D01–D08. Features: F01–F13.

- [ ] Prepare documented, portable static frontend production deployment; Docker/Caddy configuration if needed for the established hosting workflow.
- [ ] Keep client-portable production configuration independent from the optional portfolio deployment overlay.
- [ ] Deploy the portfolio demo to its own subdomain under vladjurcutiu.com using the approved fl-prod hosting approach. Do not hardcode a portfolio hostname in the application.
- [ ] Run unit, simulation, integration, visual and Codex/Playwright exploratory suites; use fl-validator for formal end-of-development acceptance.
- [ ] Record results, remaining defects, performance evidence and deployment validation; maintain feature-to-test traceability and prepare the handoff feature/test matrix PDF when appropriate.

Acceptance checks:
- D09-T01 (build/deployment): portable production build serves the complete scene and assets.
- D09-T02 (live smoke): public URL loads directly into the warehouse over HTTPS; keyboard controls, reset and camera rotation work.
- D09-T03 (live E2E): drive, lift, carry, place and stack cargo in the deployed scene.
- D09-T04 (validation): complete applicable automated suites and exploratory review, document failures and do not claim unverified acceptance.
- D09-T05 (review): verify excluded features remain excluded and the demo is accurately described as a desktop technical preview.

## Testing strategy

| Layer | Scope |
| --- | --- |
| Unit | Input/state logic, camera arithmetic and parameter limits. |
| Headless simulation | Fixed-step vehicle and cargo scenarios, contact behavior, repeated actions and resets. |
| Integration | Real browser keyboard sequences, scene lifecycle and synchronization of physics and rendering. |
| Visual | Screenshots from all four camera orientations; model alignment, lighting and readability. |
| Exploratory | Codex/Playwright and human playtesting of driving, lifting, stacking and handling quality. |
| Performance | Recorded frame times, memory behavior and continuous-play stability on a representative desktop. |

Use behavioral invariants and documented numeric tolerances for physics assertions rather than exact floating-point coordinate equality. Capture initial scene state and scripted inputs so failures can be reproduced. Establish concrete physics tolerances and performance targets against the implemented blockout and record them in the tests; do not claim a target has been met without evidence.

The fl-prod formal fl-validator run remains at the end of development. Incremental high-risk physics and movement tests are intentionally run during D03–D06 (and after asset changes) so late visual work does not mask foundational defects.

## Explicitly out of scope

- Additional levels, free-play mode, tutorials, missions, objective tracking, scoring, progression, achievements or result screens.
- Menus, welcome screens, staff dashboards, player accounts, analytics or databases.
- Player-facing customization, asset interchangeability frameworks, general game engine/SDK or level editor.
- Developer playground or physics inspector UI (headless test fixtures are allowed).
- Tablet/touchscreen and kiosk-specific compatibility; desktop keyboard only for this demo.
- Audio system, multiplayer, backend or external integrations.
- Full client-product acceptance: tablet/kiosk support, educational objectives and other product requirements can be scoped after feedback.

## Demo readiness

A desktop visitor can open the URL, immediately see a polished warehouse, drive a forklift, rotate the camera between four angles, lift and move cargo, build stacks that respond to gravity and collisions, and reset the scene. The core workflows pass the applicable tests and have been playtested. No unimplemented product features are advertised.
