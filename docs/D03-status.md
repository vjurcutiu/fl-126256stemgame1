# D03 — physics runtime and collisions

Implementation added. Automated simulation, build, browser and gameplay acceptance pending local execution.

| Check | Evidence in repository | Result at authoring |
| --- | --- | --- |
| D03-T01 | Real Rapier falling-cargo simulation and browser mesh-settling assertion. | Not executed |
| D03-T02 | Four perimeter collision scenarios and elevated shelf contact. | Not executed |
| D03-T03 | Mass/impulse, gravity and differential friction scenarios. | Not executed |
| D03-T04 | Finite transforms, repeated world rebuilds, exact active body/collider counts, reset clock, duplicate ID rejection and idempotent disposal. | Not executed |
| D03-T05 | Fixed-step clock tests and real simulation comparisons at 30, 60, 120 and 144 FPS; browser physics continues during rotation. | Not executed |

## Implementation decisions

- Use pinned Rapier 3D compatibility package 0.19.3 with embedded WASM; initialize it asynchronously. No dependency on React in the simulation layer.
- Fixed 1/60 s simulation step, eight-step catch-up cap, gravity -9.81 m/s², cargo mass/friction/restitution and CCD. Excess time after a long render stall is discarded deliberately.
- Visible static warehouse boxes and their physical colliders share the same layout definitions; dynamic meshes use body positions and quaternions.
- Floor, four low perimeter walls and seven shelf components are static colliders. Three crates are dynamic. One starts 0.8 m above its resting position to make gravity visible.
- Forklift remains a static visual placeholder with no vehicle collider until D04. Lifting, gameplay reset key and robust stacking interactions are later batches. The headless reset method replaces and frees the WASM world; active body counts are checked but this is not a native-memory leak measurement.
- Numeric tolerances in the tests are initial engineering targets, not measured results. Physics tuning and actual desktop playtesting are outstanding.

## Validation instructions

Run locally after pulling the commit:

    make init
    make test-unit
    make test-simulation
    make test-e2e

Automatic push and pull-request GitHub Actions triggers have been removed. The workflow is manual-dispatch only, and no workflow has been dispatched for D03. Do not run Actions without explicit owner approval.

This authoring environment cannot resolve the npm registry; the new package, dependency lockfile, typecheck, simulation tests and browser tests have not been verified by execution. The dependency audit findings from D01 remain unresolved; capture the updated audit locally. Formal fl-validator acceptance remains deferred to D09.
