# First integrated validation — physics remediation

Run: [fl-validator 47629751539](https://github.com/vjurcutiu/fl-validator/actions/runs/47629751539), 2026-12-06.
Game revision at the start of this remediation: 63e4837b8652b1b8e02815fe393eb30d370b2cb2.

| Stage | Observed result |
| --- | --- |
| Unit | 34/34 passed |
| Rapier simulation | 19/31 passed |
| Production build | Passed |
| Desktop Chromium | 3/10 passed |

The failed forward simulation moved only about 0.0011 m over 48 steps rather than the required 0.55 m. Both steering directions failed. The unloaded lift reached about 0.989 m instead of its commanded 1.25 m. Pickup, loaded turns, release and forklift-driven stacking failed at approach. The blue crate settled about 0.125 m away from its expected floor-level center. Browser failures repeated these same symptoms.

## Corrective changes

1. **Both fork tines on the carriage:** the previous right fork omitted the moving-carriage flag. That made one tine a fixed chassis collider and left the dynamic carriage asymmetrical. Both are now assigned to the lift group and have equal mass. A regression test asserts both physical collider heights change together.
2. **Remove redundant floor/chassis contacts:** the chassis already has constrained vertical position and explicit grip/braking. Exactly tangent wheel colliders against the floor can create solver friction opposing the velocity motor. Give floor, obstacle, cargo, chassis and carriage explicit bilateral collision groups. Only the floor/chassis and internal vehicle contacts are excluded; floor/cargo, floor/fork, all obstacle/vehicle and cargo/vehicle contacts remain active.
3. **Lift servo:** counterbalance the empty carriage and explicitly use a force-based prismatic position motor. Initial stiffness 16000 N/m, damping 1100 N·s/m. The payload retains gravity, inertia and contact friction. The travel target, speed, hard limits and cargo interactions are unchanged. These parameters need measured tuning.
4. **Blue crate:** move the drop to x=1.8, z=2.6. Its old footprint overlapped the raised platform, preventing a clean landing. A geometric regression test verifies the drop area is clear.

No failing test has been deleted or had its existing numeric acceptance threshold relaxed. New tests cover collision policy, floor-drop clearance and both moving fork colliders.

## Rerun

From the validator directory:

    git pull
    make validate PROJECT=stemgame

For a quicker headless iteration:

    make validate PROJECT=stemgame SUITE=frontend

From the application directory: git pull, make test-simulation, make dev.

The changes above are based on the observed logs and source inspection; the authoring environment cannot resolve the npm registry, so the amended simulation/build/browser suites have not been executed. The fixes are hypotheses pending a fresh run, not a passed acceptance gate. In particular, loaded braking, turning, stack placement and collision alignment may need further iterations.

Do not trigger Actions automatically. The previously reported npm audit findings remain separate and unresolved. Complete the D06 gameplay gate before D07 visual polish.

## Second validation and targeted follow-up

[Run 47631699636](https://github.com/vjurcutiu/fl-validator/actions/runs/47631699636) on 2026-12-06: build passed; unit 36/36, Rapier simulation 30/31, desktop Chromium 8/10, total 74/77. The prior broad driving, steering, collision, lift, cargo handling and settling failures no longer reproduce. The three remaining failures were:

- Simulation D06-T01: stable stack and load-settling assertions passed, but fixed-duration reverse ended with 1.698 m separation instead of >1.9 m.
- Browser D04-T03: after braking at x=0.37436, reverse position remained unchanged. The source motor discarded the entire step when opposing velocity was present, even if braking to zero used only a tiny fraction of the timestep. Solver/contact residual velocity can repeatedly trigger this branch.
- Browser D06-T01: the final alignment error was 1.11039 m (target <0.23 m). External browser polling and braking latency at ordinary travel speed can overshoot; actual load slip/contact may also contribute. The absolute error alone does not establish which cause dominated.

Follow-up implementation:

1. Split a reversing timestep at zero speed; spend the unused fraction on bounded acceleration in the requested direction. Preserve full braking for meaningful opposing motion. Add signed-residual unit cases and a real production-layout brake/reverse test.
2. Add optional hold-Shift precision mode (0.6 m/s travel, 0.20 m/s lift). Normal speed, steering, contact physics and reset behavior remain unchanged. Unit tests cover the limits and key aliases.
3. Exercise real browser keyboard input at precision speed, verify brake/reverse input telemetry and negative velocity, and use bounded feedback-based corrections for physical stacking alignment. Require the previous alignment, elevation, settled load and no-reset assertions. No direct state writes, retries of the full test, or cargo snapping.
4. Replace fixed 75-step stack withdrawal with a bounded real reverse action until the physical tine reach plus pallet half-width and margin has been cleared. Keep the prior 1.9 m requirement and add a stricter 2.10 m clearance requirement, using carriage position in simulation. The browser test also retains its original 0.85 m reverse-travel requirement. Low-speed withdrawal and fine lift positioning reduce the chance of disturbing the load.

This patch has not been executed against Rapier or Chromium in the authoring environment. No existing numeric acceptance threshold was loosened; test driving sequences were changed to represent controlled positioning and complete withdrawal rather than arbitrary time. Local/manual validation and the gameplay gate remain outstanding. No Actions dispatch.

## Passing automated baseline and player-reported over-lowering

[Run 47633939746](https://github.com/vjurcutiu/fl-validator/actions/runs/47633939746) passed on 2026-12-06: 40 unit, 32 simulation and 10 browser tests (82/82), production build passed. That run covers the reversal and precision-placement changes. The owner subsequently reported good gameplay except that after lowering a load onto another object, the forklift can no longer back out.

The earlier stack tests deliberately stopped lowering inside the pallet's narrow release window. Holding X beyond that window can drive the unloaded, counterbalanced carriage's 16,000 N/m position motor toward an impossible height below the support. The resulting sustained downward pressure and friction is a plausible cause of the pinning. This is a diagnosis from code and the player report, not a measured contact-force trace.

Fix: use measured carriage height and relative vertical speed to bound downward target lead. While descending, allow the normal damping compensation; when blocked, shrink the lead to a nominal 60 N static spring-force budget (3.75 mm at rest), capped at 65 mm maximum lead. Rebase the stored target as well as the actual motor command. The bound is a PD command budget, not a hard Rapier solver-force cap. Upward support is unchanged, and no contact filters, cargo snapping, teleportation or artificial release mechanism are added.

Regression coverage:
- Two pure target-controller tests: prolonged blocked lowering, release/raise, ordinary descending lead, upward support and bounds.
- Preserve both previous physical placement scenarios, add over-lowering variants for a dynamic two-pallet stack and static loading platform. Hold X for five simulated seconds, verify pressure relief and stable load, release X and physically reverse to full clearance without raising; verify subsequent lowering.
- Extend the real keyboard-driven browser stacking workflow with three simulated seconds of extra lowering and subsequent withdrawal, retaining the original alignment and clearance checks.
- Extend the manual gameplay gate to cover the reported interaction.

The new pressure-relief constants and regression cases have not yet been executed against Rapier or Chromium. npm registry DNS is unavailable in the authoring environment. The earlier green run is evidence only for the earlier revision; the new revision requires a fresh regression and manual playtest. No GitHub Actions dispatch. If the tines are geometrically wedged by misalignment rather than downward pressure, normal collision behavior still applies; raise slightly and realign.
