# D04 — forklift movement and steering

Implementation added. Build, automated acceptance and hands-on driving/tuning pending local execution.

| Check | Evidence | Status |
| --- | --- | --- |
| D04-T01 | Unit tests for key mapping, acceleration, braking, reverse and steering; headless Rapier body motion, wheel phase, stopping, and turning. | Not executed |
| D04-T02 | Perimeter and shelf collision scenarios; pushing a dynamic crate via actual rigid-body contact. | Not executed |
| D04-T03 | Production-browser keyboard sequences including concurrent steering, brake, camera rotation, release and simulated window-blur event. | Not executed |
| D04-T04 | Human/Codex playtest of handling, clearance, stopping and driving from all four angles. | Pending |
| D03 regression | Previous cargo tests updated for the additional dynamic body and compound colliders; reset and render cadence checks retained. | Not executed |

## Implementation decisions

- W/S or up/down for forward and reverse, A/D or left/right for steering, Space for braking. Q/E remain dedicated to camera rotation.
- Vehicle-relative driving with reverse steering response; no camera-relative input remapping. Releasing the controls slows the forklift. Opposing keys cancel and window blur, page hide and visibility loss clear held inputs.
- The forklift is a dynamic Rapier compound body. Local +X is forward and +Y is up. Horizontal translation and yaw are enabled; vertical movement, pitch and roll are deliberately constrained. This is forgiving arcade handling, not a fully simulated suspension, tipping or tire model.
- The controller uses measured linear/angular velocity each 60 Hz simulation step to ramp motor commands. Collision response and cargo motion are computed by Rapier. Body transforms drive the rendered model, and signed physical displacement drives wheel spin.
- Chassis, cab, mast, two fixed-height fork shapes and four wheel shapes share dimensions with visual geometry. Vehicle mass is concentrated in the horizontally centered chassis; other colliders do not add mass.
- Initial maximum forward speed 3.2 m/s, reverse 1.8 m/s, acceleration 3.5 m/s², braking 8 m/s², maximum yaw rate 1.65 rad/s. These are provisional tuning values, not measured handling results.
- The runtime rebuilds vehicle/cargo bodies and clears input and wheel phase on reset. The user-facing reset key is still D06.
- Fork lifting, carrying/releasing cargo and final stacking stability are D05–D06. Current forks are fixed and can push objects by contact only. No menus, objectives, free-play mode, customization, asset framework or playground added.

## Validation commands

Run locally:

    make init
    make test-unit
    make test-simulation
    make test-e2e
    make dev

Do not start GitHub Actions without explicit owner approval. Automatic triggers remain removed; no workflow dispatched for this batch.

Local npm registry DNS resolution was unavailable in the authoring environment, so dependencies, the lockfile, typecheck, actual Rapier and browser tests remain unverified. Prior dependency audit findings remain open. Numerical collision tolerances are proposed acceptance thresholds. Before D07 polish, validate the physics and vehicle tests and manually tune the driving experience as part of the D06 gameplay gate.
