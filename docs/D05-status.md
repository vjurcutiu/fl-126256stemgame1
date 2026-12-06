# D05 — fork mechanics and cargo interaction

Implementation added. Build, automated acceptance and hands-on lifting/handling tuning remain pending local execution.

| Check | Evidence | Status |
| --- | --- | --- |
| D05-T01 | Pure target/keyboard tests, physical joint travel/hold/lower and browser controls including blur cleanup. | Not executed |
| D05-T02 | Headless and browser approach, lift, carry, lower and withdraw; out-of-reach negative case. | Not executed |
| D05-T03 | Loaded physical steering/braking, relative carriage alignment, finite transforms. | Not executed |
| D05-T04 | Repeated lift cycles, body/collider counts and world reset; browser pickup-to-release workflow. | Not executed |
| D05-T05 | Human/Codex evaluation of alignment, lift response and cargo stability. | Pending |
| D03–D04 regression | Body counts include the carriage and compound cargo; vehicle test spawns both joint bodies with matching orientation. | Not executed |

## Implementation decisions

- Z/X raise/lower the forks. Opposing keys cancel and release holds the commanded target. Existing focus-loss and visibility cleanup applies.
- Fork tines are colliders on a separate dynamic rigid body, connected to the upright chassis by a motorized vertical prismatic joint. Travel target is 0–1.25 m, at 0.65 m/s; joint limits constrain actual travel. No per-frame collider teleportation or manual cargo position overrides.
- Both carriage and chassis start with aligned local frames. Joint contacts between these two bodies are disabled, while they retain world/cargo contacts. Additional solver iterations, CCD and high fork friction are initial stability settings, not measured tuning results.
- Palletized cargo has a deck, three runners and a box sharing the same collision/render dimensions. The two gaps fit the lowered tines. Cargo remains dynamic and can slide or tip; nothing is automatically attached. One palletized crate is aligned with the starting forklift, with approach space. Loose crates remain pushable.
- Compound cargo total mass is distributed according to part volumes. Existing standalone cargo is unchanged.
- The model follows actual physical carriage and cargo transforms. The nonvisual data attributes support automated tests, not a developer playground. No other user-facing features added.

## Validation

Run locally after pulling:

    make init
    make test-unit
    make test-simulation
    make test-e2e
    make dev

The npm registry is unreachable in the authoring environment, so actual compile, WASM simulation and Playwright acceptance have not been executed. The lockfile and previous dependency audit findings remain outstanding. Test tolerances are proposed engineering criteria, not measured results; physical behavior may need adjustment. Use the D06 gameplay gate to validate driving, lifting, release and stacking before polish.

GitHub Actions remains manual-dispatch only; no workflow dispatched. Formal fl-validator acceptance remains deferred to D09.
