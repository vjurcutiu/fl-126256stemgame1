# D06 — stacking, stability and reset

Implementation added; the D06 gameplay gate is NOT PASSED. Compile, simulation, browser and hands-on validation are pending.

| Check | Evidence | Status |
| --- | --- | --- |
| D06-T01 | Centered pallet drop, forklift-driven pallet stacking and elevated placement; browser keyboard stacking and screenshot. | Not executed |
| D06-T02 | Unbalanced stack falls and settles under gravity. | Not executed |
| D06-T03 | Resting velocity/angular velocity bounds, repeat impacts, finite-state and runaway checks. | Not executed |
| D06-T04 | Repeated active resets, body/collider counts and lift-joint count; unit recovery checks. | Not executed |
| D06-T05 | R during motion/lifting/camera transition, reset epoch, initial pose and held-key cleanup. | Not executed |
| D06-T06 | [Hands-on gameplay gate](gameplay-gate.md). | Pending |

## Implementation decisions

- Add a second palletized crate at x=3.45, z=0.8, directly ahead of the first pickup lane, plus a 0.65 m loading platform. Move the blue demonstration crate out of the stacking lane. Widen the palletized crate top within its existing pallet footprint for better centered support. Update the camera bounds to cover raised cargo.
- Keep all loads dynamic. No stack snapping, scripted collapse, invisible cargo attachment or objective system.
- Increase the world solver iteration count to eight and add modest cargo damping and per-body solver iterations. These are provisional tuning settings, not measured stability or performance results.
- R resets the physical world and camera in the same render cycle, clears movement and lift input, and skips simulation for that frame. A shared generation signal avoids remounting the canvas or adding duplicate listeners. Subsequent fixed steps resume from the reconstructed state.
- A conservative recovery guard checks the rendered physics state before and after each frame's fixed steps. Nonfinite transforms, invalid quaternion magnitude, severe out-of-bounds positions and runaway speed trigger a full scene rebuild and input/camera reset. Normal tipping and collapse do not. This guard is not a guarantee of immunity from every possible WASM exception or solver failure.
- Counts in repeated resets check retained active bodies/colliders/joints, not native heap leak measurements. Native memory/performance profiling remains outstanding.

## Validation

Local Node/npm are available, but npm registry DNS resolution was unavailable in the authoring environment. No dependency installation, typecheck, WASM tests or browser tests were executed. Existing dependency audit and lockfile issues remain open. No GitHub Actions run dispatched; automatic triggers remain disabled. Test thresholds and solver settings require real execution and tuning.

Complete the [gameplay gate](gameplay-gate.md) before moving to D07/D08 visual work. Formal fl-validator acceptance remains D09.
