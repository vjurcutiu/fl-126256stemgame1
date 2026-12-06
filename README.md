# STEM Warehouse — forklift demo

A responsive browser technical demonstration for a prospective educational mini-game project. See [REQUIREMENTS.md](REQUIREMENTS.md) for the agreed scope and development batches, and [customization requirements](docs/customization-requirements.md) for the next module (C01–C06).

## Current state

D01–D06 add the React/Vite/TypeScript foundation, warehouse blockout, four-angle orthographic camera, Rapier simulation, physical forklift driving, motorized forks, stackable palletized cargo, an elevated loading platform and full-scene reset. Drive into a pallet at the lowest fork setting, lift it, carry it above the second pallet or loading platform, lower until the load is supported, then reverse with clearance under the load. Loose crates can be pushed but are not designed for floor-level fork pickup. The owner has accepted the gameplay module after hands-on play and authorized customization development. The last recorded green regression predates the final camera and lift refinements, so a fresh full run remains required for formal acceptance. C01–C05 add the customization workshop, five-slot visual assembly, all 15 selectable procedural assets, geometry-derived thumbnails, versioned local build persistence, and a polished studio with shadows, drag/button rotation, visual fork demonstration and Classic/Monster/Robot presets. The root URL and `/#/workshop` open the workshop by default; `/#/play` opens the warehouse directly with the saved build. Use the Workshop link to return, change parts, or explicitly Reset build. All selections use the same physical mounts; R resets the scene and camera without resetting the chosen appearance. Returning to gameplay creates a fresh physics scene. If browser storage is unavailable, the build remains usable for the current session. The preview renders only on demand while moving or changing, with keyboard alternatives and reduced-motion support. See [C05 status](docs/C05-status.md). M01–M03 add phone/tablet touch input and responsive workshop/game layouts, preserving all keyboard controls and physics. Owner hands-on workshop approval is recorded; mobile device and full regression acceptance remain pending. See [mobile requirements](docs/mobile-requirements.md).

## Controls

| Key | Action |
| --- | --- |
| W / Up arrow | Accelerate forward |
| S / Down arrow | Reverse (brakes first when moving forward) |
| A / Left arrow | Steer left |
| D / Right arrow | Steer right |
| Space | Brake |
| Shift (hold) | Precision driving and slower fork positioning |
| Z | Raise forks (hold) |
| X | Lower forks (hold) |
| Q | Rotate one quarter-turn toward the previous angle |
| E | Rotate one quarter-turn toward the next angle |
| V | Cycle isometric, third-person and first-person view |
| R | Reset the scene and active camera rig, retaining the chosen visual build and camera mode |

Driving is vehicle-relative and independent of camera angle. Releasing the controls slows the forklift; opposing direction keys cancel, and losing window focus or hiding the page clears held keys. Steering reverses naturally in reverse. Hold Shift to cap driving speed at 0.6 m/s and lift speed at 0.20 m/s for accurate placement; release it for normal speeds. Z/X adjust the lift motor's target; releasing both keys holds the selected height. Q/E request smooth 90° turns; holding a key does not repeat it. Two quick presses extend the same continuous animation to 180° without a pause at the intermediate angle. At most two quarter-turns of travel can be outstanding, so further rapid presses are ignored while the buffer is full. An opposite press first cancels the extra buffered turn, then reverses active motion. The camera automatically frames the warehouse at desktop window sizes. R releases all held movement/lift commands, restores the initial camera and reconstructs the physical scene; release and press a control again after reset.

## Camera modes (G01–G02)

The original four-angle orthographic isometric view is still the default. Press V (or use the camera-view button) to cycle to a smooth third-person chase and a first-person driver cutaway. Q/E rotate only the overview, retaining its angle when returning. The driver view hides the opaque cabin and common mast for visibility, without replacing the chosen assets or colliders. R resets the current rig and simulation, preserving the mode and selected parts; returning from the workshop starts in the overview. All three views use the same canvas and physical world. The chase camera retracts inside the warehouse boundaries and around static obstacles and live cargo, recovering smoothly when clear. Driver aiming follows actual fork lift height. The driver view remains a cutaway, not a fully modeled cockpit; G03 adds a textured industrial warehouse with perspective-only tall walls, windows, loading door and overhead fixtures. The overview shows the two far full-height walls and original low foreground walls, switching with the live camera heading; its roof stays cut away. Unusually high chase cameras also cut away the roof. G04 adds balanced ambient/daylight illumination, real dynamic shadows from the existing forklift and cargo, glowing fixtures and local overhead lights. The desktop/touch lighting profiles use one 2048²/1024² shadow map and four/two non-shadowing local lights respectively. G05 adds two forklift-relative spotlights, soft ground-contact shading, static illumination baked procedurally into the floor atlas, local prefiltered environment reflections (direct-light fallback on unsupported hardware) and ACES filmic exposure. These use lightweight approximations rather than a full-screen AO or ray-tracing pass. G07 adds an accessible Graphics selector in gameplay: Auto (High on desktop, Medium on touch/narrow layouts), Low, Medium and High. The choice is saved locally, can be changed while driving, and never resets the scene. Low renders at 0.85 DPR with no dynamic shadow map, local lights, headlights or reflection target; Medium and High retain the existing touch/desktop lighting budgets. Soft contact shading and baked illumination remain in every preset. Foreground frame cadence and resource counters are available in the Canvas data attributes for G08 profiling. Final polish P01 adds translucent forklift bodywork in chase view (forks remain solid), translucent nearby working cargo in driver view, animated rear-wheel steering, a persistent desktop keyboard guide below the viewport in all three camera modes, and a Reset level button in every desktop view. Cargo-only upper perimeter colliders prevent lifted boxes passing over the lowered visible walls in any camera mode; exceptional numerical escape triggers the existing level recovery. Measured graphics performance, actual simulation/browser regression and device acceptance remain pending. See [graphics plan](docs/graphics-requirements.md).

## Phone and tablet controls

Touch controls appear automatically on coarse-pointer devices (including touch laptops) or narrow windows. On phones/tablets, drag the movement thumbstick up/down for forward/reverse speed and left/right for proportional steering. Diagonal positions combine both axes. The center 12% is a dead zone; the remaining travel follows a progressive 1.5-power response for slow alignment and full speed at the edge. Release to recenter and coast to a stop. Hold Brake for faster stopping, and hold Raise/Lower to move the forks independently. Precision toggles the existing slower handling/lift mode, so a separate third finger is unnecessary. Tap the two curved arrows to rotate the same four-angle overview; tap ISO/CHASE/CAB between them to switch views. Reset restores the warehouse and camera, retaining the chosen build. The Workshop link returns to customization. Portrait places controls beneath the scene; landscape places them beside it. Landscape is recommended for smaller phones because the whole warehouse remains framed. Touch holds are independent per pointer and are released on cancellation, focus loss, orientation change, reset or navigation. Hardware keyboards still work.

To test on a real device on the same trusted Wi-Fi/LAN:

```powershell
make dev-lan
ipconfig
```

Open `http://<PC-local-IPv4>:5173/` on the phone or tablet, using the active network adapter's IPv4 address (Vite also prints its network URL). Allow Node/Vite through the Windows firewall for the private network only if prompted. Stop with Ctrl+C when finished; do not expose this development server to the public internet. The ordinary `make dev` remains loopback-only.

## Codex asset-generation skill

The repository includes [game-asset-creator](.agents/skills/game-asset-creator/SKILL.md) under `.agents/skills/`. In Codex, invoke `$game-asset-creator` when creating or refining forklift parts or warehouse assets. The skill uses current geometry, mounting, art and performance contracts; it includes an optional offline Blender GLB candidate exporter. The game still uses procedural descriptors until a separate GLB integration is implemented. No Blender installation or runtime dependency is required for the default workflow.

Run `make asset-check` for focused TypeScript and asset contract validation. Run the existing full regression and actual visual/device review before release.

## Local development

Prerequisites: Node.js 22 LTS (or newer compatible Node), npm, GNU Make, and a desktop Chromium browser with WebGL 2 support. Commands work from PowerShell with Make on PATH.

```powershell
make dev
```

This prepares dependencies when needed, runs the TypeScript/Vite production build, and starts the hot-reloading Vite development server. Open http://127.0.0.1:5173. If setup or build fails, the server does not start. Stop with Ctrl+C. There is no backend, database, API key or environment file to configure.

To run the entire local validation suite from a fresh checkout:

```powershell
make test
```

This prepares dependencies, runs unit and headless simulation tests, then builds and runs Playwright against the production preview. Playwright installs its Chromium browser when needed. The command stops at the first failing stage and returns a nonzero exit code; individual test targets are available below. Neither command starts GitHub Actions.

Without Make: run `npm run setup:deps`, `npm run build`, then `npm run dev`. For tests, prepare dependencies and run `npm test`.

The initial dependency installation generates `package-lock.json`. Direct dependencies are pinned; commit the generated lockfile after successful installation to freeze transitive versions. The setup helper skips installation when the manifest, lockfile, Node version and local installed dependencies are unchanged. On a clean checkout it uses `npm ci` with a matching lockfile, or `npm install` when the lockfile is missing or its root dependency declarations have changed. To force a fresh dependency setup, use `npm run setup:deps -- --force`. On Linux, if browser system libraries are missing, install them with `npm exec -- playwright install --with-deps chromium`.

## Commands

GitHub Actions is manual-only at the owner's request. Do not dispatch the workflow during development without approval. Use local commands for incremental testing.

| Command | Purpose |
| --- | --- |
| `make init` | Install dependencies and the Playwright Chromium browser |
| `make dev` | Prepare dependencies, typecheck/build, then start the development server |
| `make typecheck` | Strict TypeScript checks |
| `make build` | Typecheck and production bundle into dist/ |
| `make preview` | Serve the built production bundle on port 4173 |
| `make test-unit` | Vitest unit tests |
| `make test-simulation` | Headless Rapier fixed-step and collision tests |
| `make test-e2e` | Build, prepare Chromium and run Playwright against the production preview |
| `make smoke` | Build and run the tagged browser smoke test |
| `make test` | Prepare dependencies and run unit, simulation, build and browser validation |

Stop any local preview server before browser tests; Playwright starts its own production preview on port 4173. Tests return nonzero exit codes on failures. The Chromium test project uses software WebGL to permit CI on machines without a dedicated GPU. Interactive desktop GPU performance must still be measured separately in later batches.

## Central local validation

The demo is registered in the [fl-validator](https://github.com/vjurcutiu/fl-validator) project registry as `stemgame`. From the validator checkout, pull its latest main and run:

```powershell
make validate PROJECT=stemgame
```

This runs unit tests and the Rapier simulation suite separately, builds the frontend and runs the Chromium browser suite against a validator-assigned loopback port. The validator owns its checkout, dependencies, browser setup and JUnit results. No Python application backend, Docker or GitHub Actions are needed for functional regression. For individual suites use `SUITE=frontend` or `SUITE=e2e`. Manual gameplay acceptance remains separate.

## Layout

- `src/App.tsx`: canvas host and renderer failure handling.
- `src/scene/`: warehouse blockout, camera configuration, rotation math and camera controller.
- `src/physics/`: Rapier initialization, fixed-step clock and warehouse physics runtime.
- `src/vehicle/`: keyboard input, drive math, physical forklift controller, shared primitive dimensions and model.
- `tests/unit/`: deterministic tests.
- `tests/simulation/`: headless physics acceptance scenarios.
- `tests/e2e/`: production-browser smoke tests and screenshots.
- `docs/D01-status.md`, `docs/D02-status.md`, `docs/D03-status.md`, `docs/D04-status.md`, `docs/D05-status.md`, `docs/D06-status.md`: implementation and validation records.
- `docs/gameplay-gate.md`: required hands-on checks before D07.

## Physics

The warehouse uses metres, kilograms and seconds, with +Y up. The runtime steps at 60 Hz and limits catch-up to eight fixed steps per rendered frame. It intentionally drops excess elapsed time after long stalls instead of producing unstable large integration steps. Render meshes read Rapier positions and quaternions; React does not own mutable simulation state. One crate starts above the floor so gravity is immediately visible. All warehouse box dimensions and cargo properties are in `src/scene/layout.ts`. `PhysicsRuntime.reset()` rebuilds the simulation and frees the previous world; the R key now restores all bodies, controls, lift target and camera together. The vehicle is a dynamic compound rigid body with horizontal movement and yaw enabled, and vertical movement, pitch and roll constrained for forgiving arcade driving. Its velocity motor uses the actual post-contact velocity at each fixed step, rather than teleporting it. Wheel spin follows physical displacement. Because the chassis is constrained at floor height and uses a velocity motor, chassis/wheel contacts with the ground plane are filtered out to avoid double-applying ground friction. Walls, shelves, platforms, cargo and fork contact remain physical. Both tines belong to a separate dynamic carriage linked to the chassis by a force-based motorized prismatic joint. The empty carriage is hydraulically counterbalanced; payload gravity remains active. A downward pressure-relief controller limits the commanded lead when physical contact blocks descent, so holding X after placing a pallet does not keep forcing the tines into the support. Back out with S (Shift for fine control); if genuinely wedged sideways, raise slightly and realign. Lift target travel is 0–1.25 m at 0.65 m/s. Cargo remains dynamic: the pallet has three runners, a deck and a crate made of shared collision and render pieces. No snap-to-fork attachment, forced cargo teleportation or invisible carrying constraint is used. The world uses eight constraint-solver iterations and modest cargo damping as provisional stability settings. Normal collapse stays physical. A recovery guard rebuilds the scene only for clearly pathological states (nonfinite transforms, invalid quaternion, extreme velocities or bodies far outside the warehouse). No developer playground or runtime debug UI is provided.

## Production

Run `make build` and serve `dist/` from any static web server. The Vite preview command is for local verification, not production hosting. A portable Caddy production stack and optional Hedge portfolio overlay are provided. Run `make prod` for independent local production on port 8086, or `make deploy` to build and upload the portfolio frontend using the existing Hetzner SSH/Doppler setup. For first-time DNS and Hedge routing, see [deployment guide](docs/deployment.md). Use `make deploy-smoke` after the route is active. Actual deployment and final acceptance remain pending.

The formal fl-validator acceptance run is deferred until the end of development, per fl-prod. The next module is [C01–C06 customization](docs/customization-requirements.md); keep the gameplay regression checks and [D06 gameplay checklist](docs/gameplay-gate.md) as the baseline for visual integration. Complete final D07–D09 after C06.
