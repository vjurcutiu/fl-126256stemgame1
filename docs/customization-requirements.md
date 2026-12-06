# Customization workshop — requirements and implementation batches

**Status:** C01–C05 implemented; the owner approved the workshop hands-on on 2026-12-06 and requested [tablet and phone support](mobile-requirements.md) next. Full automated and visual acceptance (C06) remains outstanding. See [C01](C01-status.md), [C02](C02-status.md), [C03](C03-status.md), [C04](C04-status.md) and [C05](C05-status.md).

**Decision:** The owner accepted the playable forklift module on 2026-12-06 and requested five groups of interchangeable, cool/funny visual parts, three variants per group. This extends the original pre-contract desktop demo; it is not a claim that the Upwork client explicitly required this expansion. Follow the [main requirements](../REQUIREMENTS.md) and [fl-prod process](https://github.com/vjurcutiu/fl-prod/blob/main/project-instructions.md).

## 1. Goal and boundaries

Build a playful 3D robotics workshop where the visitor assembles their own forklift from 15 distinct visual asset variants, sees changes immediately, and plays the existing warehouse scene with the same build. Five groups with three choices each give 3^5 = 243 possible combinations, with no mutually exclusive options.

Keep all 243 combinations playable using the existing physics. Cosmetic swaps must not change rigid bodies, collider shapes, masses, wheel radius, wheelbase, steering, acceleration, lift travel, pressure relief, cargo channels, or the camera. No gameplay stats, equipment powers, real grabbing claws, rocket propulsion, alternate locomotion, objectives, unlocks, currency, accounts, backend, multiplayer, or user-uploaded assets.

The workshop is a module of the one-level responsive browser demo, not an engine or level editor. All parts are available immediately. Use original stylized geometry or documented assets whose licenses permit public distribution and commercial handoff. Avoid branded characters, logos and third-party toy likenesses.

## 2. Feature register

| ID | Feature | Description |
| --- | --- | --- |
| C-F01 | Workshop screen | Friendly, dedicated assembly interface with a clear path to the warehouse. |
| C-F02 | Live preview | Actual shared in-game model on a pedestal, visible from every side, with immediate updates. |
| C-F03 | Visual slots | Exactly five required typed slots; three valid options in each. All combinations resolve. |
| C-F04 | Wheel variants | Four synchronized wheels use the selected design; the wheel collision geometry is unchanged. |
| C-F05 | Fork variants | Two selected decorative tine meshes follow the real lift carriage and preserve working surfaces. |
| C-F06 | Cabin variants | Swap the cab/cockpit shape within its established envelope. |
| C-F07 | Body variants | Swap the main chassis appearance without altering the underlying rigid body. |
| C-F08 | Rear variants | Swap a cosmetic rear assembly within the existing chassis volume. |
| C-F09 | Saved build | Persist one current versioned selection locally, reset appearance to defaults, recover invalid data gracefully. |
| C-F10 | Gameplay handoff | Enter gameplay with the selected build, preserve it on R reset, return to the workshop and start another fresh scene. |

## 3. Screen and player workflow

A responsive workshop styled as a construction-toy robotics bench: prominent live 3D model on a rotating pedestal, uncluttered controls, bright accent colors, rounded geometry and friendly part names. Use a five-tab category rail (Wheels, Forks, Cabin, Body, Rear), three visual option cards for the selected category, obvious selected state, Reset build, and a prominent Play button. Prefer large readable targets and simple labels. A compact summary may show the five chosen names; no statistics or scores.

The preview supports pointer drag or explicit rotation controls with a reset-view action. It renders the exact shared asset components used in the warehouse, not a separately modeled imitation. The preview does not initialize Rapier or accept warehouse driving inputs. Use representative thumbnails or mini illustrations; do not create a separate continuously running WebGL canvas for every option. Provide keyboard-operable controls, visible focus, accessible selected states, and a readable fallback for renderer failure.

Flow: open workshop -> select category -> choose any part -> see immediate preview -> repeat for other slots -> Play -> drive/lift/stack -> return to workshop -> edit or keep build -> Play. Reset build restores five defaults; in-game R resets physics and camera, not appearance.

**Navigation decision for implementation:** preserve the current direct warehouse entry during early C01 development, exposing the workshop via `/#/workshop`. At C04 the default root entry becomes the workshop, with explicit `/#/play` direct gameplay and a minimal Workshop return button. Use simple hash-based routing or an equivalent documented static-host-compatible mechanism; no routing dependency is required solely for these two screens. Move existing direct-play browser tests to the explicit game URL rather than weakening them. On screen changes, dispose the old canvas/runtime, release held keys, reset readiness and mount the next screen. Reentering gameplay starts a fresh warehouse, not a resumed physics snapshot. Confirm browser back/forward behavior and refresh on either entry.

## 4. Initial asset pack — 15 variants

Working names and motifs below are creative defaults, not final approved art. Each option must be genuinely distinct geometry and material detailing, not merely a color variant. All three choices in a slot include a polished classic/default option. The initial artistic direction is chunky construction toys mixed with friendly robots and light sci-fi.

| Slot | ID | Display name | Design and constraints |
| --- | --- | --- | --- |
| Wheels | wheels-classic | Workhorse | Industrial rubber tires, chunky tread, exposed hub. Default. |
| Wheels | wheels-monster | Mud Munchers | Oversized-looking cartoon tread blocks and bold hubs within the same physical wheel envelope; no larger radius or track width. |
| Wheels | wheels-neon | Neon Rollers | Sci-fi rims with glowing concentric detailing, still four physical wheels with visible rotation. |
| Forks | forks-classic | Steel Twins | Standard rounded industrial tines with reinforced roots. Default. |
| Forks | forks-claw | Robo Claws | Friendly claw-inspired detailing at the roots and tips; same two straight working tines, no articulating claws or wider tips. |
| Forks | forks-brick | Brick Lifts | Bright toy-block-inspired protective surfaces and molded detailing within the original tine envelope; flat load-bearing surface. |
| Cabin | cabin-classic | Workshop Cage | Industrial safety cage motif and compact seat/cab detailing fitted to the current cab envelope. Default. |
| Cabin | cabin-bubble | Bubble Pilot | Rounded transparent cockpit shell with colorful framing, contained within the same bounds. |
| Cabin | cabin-robot | Bot Head | Cheerful robot face/cockpit styling with non-interactive eyes and vents. |
| Body | body-classic | Yard Worker | Classic industrial yellow shell, panels and beveled corners. Default. |
| Body | body-brick | Block Builder | Playful toy-block panel shapes and exposed faux fasteners; no external studs outside the collision footprint. |
| Body | body-space | Space Tug | Smooth sci-fi shell, contrasting panels and small luminous details. |
| Rear | rear-classic | Counterweight | Integrated solid rear cap/counterweight appearance. Default. |
| Rear | rear-battery | Power Cell | Cartoon battery housing with decorative charge markings; no gameplay energy mechanic. |
| Rear | rear-booster | Turbo Buddy | Goofy twin booster-looking rear panel, strictly cosmetic and inside the chassis envelope. |

No tank treads, physically oversized wheels, scoop forks, actual rocket effects or additional articulated equipment in this first pack. These would either misrepresent fixed colliders or expand the simulation contract. Asset names, colors and detailing may be refined during C03/C05 without changing stable IDs.

## 5. Mounting and geometry contract

Use the existing vehicle-local axes: +X forward, +Y up, +Z right. Metres, identity asset rotation unless explicitly corrected in the shared adapter. Visual geometry must be aligned with the current physics defined in `src/vehicle/config.ts`; the authoritative values are read from that configuration, not redefined independently as physics settings.

| Slot / common component | Existing geometry and mount | Rules |
| --- | --- | --- |
| Wheels | Four centers x=-0.50 or 0.45, y=0.25, z=±0.48; radius 0.25, width 0.20. Existing hub detail extends slightly outward. | Same wheel centers, rotational axis and rolling contact radius. Preserve the existing visual hub clearance. Use the existing wheel-spin transform for each wheel; keep left/right handed detail consistent. No protruding tires or fake wheel lift. |
| Forks | Separate moving carriage; tine centers [1.12, 0.13, ±0.25]; each size [0.88, 0.10, 0.14]. Reach x=1.56, top y=0.18 at rest. | Both variants move with carriage, not chassis. Preserve tine spacing, reach, working underside and top face, thickness, width and pallet channel clearance. Do not add solid-looking geometry between tines or across load path. Keep tip/mount details within the existing envelope. |
| Cabin | Existing cab center [-0.22, 1.06, 0], size [0.75, 0.55, 0.74]. | Mount on chassis with consistent base plane and bounds; maintain sightlines and mast clearance. No large overhang or tall roof that misrepresents collision. |
| Body | Existing chassis center [0, 0.48, 0], size [1.45, 0.65, 0.90]. | Main shell stays inside the existing chassis envelope. Divide the rear styling into a reserved visual region rather than extending the collision volume. Maintain wheel wells, clearances and common mast mount. |
| Rear | Proposed reserved rear visual region within chassis x=-0.725 to -0.40, y=0.155 to 0.805, z=±0.45. Proposed local anchor [-0.5625, 0.48, 0]. | Rear meshes remain in that shared reserved envelope. Body variants meet the rear region at the same seam; rear does not become an extra rigid body or collider. Avoid wheel and body clipping. |
| Common mast | Existing center [0.68, 0.95, 0], size [0.12, 1.65, 0.76]. | One common visual mast, not a sixth slot. Preserve the physical geometry and the lift animation path. Any carriage-specific cosmetic detail must follow the actual carriage transform and avoid intersections. |

Verify each actual model's bounds after transforms. Procedural geometry can use shared parameters, and authored GLB assets must be normalized in a controlled adapter. Geometry bounds alone do not prove that a part looks correct; require visual checks of attachment seams, wheel rolling, fork contact with pallet decks, maximum lift and stacking from all four gameplay views. Small intentional cosmetic details must not appear to pass through solid objects. Document any specific visual tolerance justified by the existing model, rather than silently permitting arbitrary protrusions.

## 6. State and architecture

Proposed typed interface (implementation details may be refined):

```ts
type ForkliftSlot = 'wheels' | 'forks' | 'cabin' | 'body' | 'rear';

type ForkliftBuildV1 = {
  version: 1;
  slots: {
    wheels: WheelAssetId;
    forks: ForkAssetId;
    cabin: CabinAssetId;
    body: BodyAssetId;
    rear: RearAssetId;
  };
};
```

Use a finite, typed asset catalog in source, with one stable ID, slot, display name, shared render component/adapter and provenance record per variant. A default build maps to all five classic IDs. A selected slot may only use an ID registered in that slot. No arbitrary path/URL supplied by persisted data, dynamic asset imports from user values, or execution of serialized configuration. Prefer existing React state for this small module; introduce no global state library unless a concrete need arises.

Keep `ForkliftModel` and `ForkCarriageModel` as shared assembly entry points (or equivalent clearly named components), preserving their existing chassis/carriage/wheel separation and wheel refs. Both the preview and gameplay consume the same validated configuration. The preview can rotate its root and animate a bounded demonstration of the forks using visual transforms only; it must not run a second physics simulation. Gameplay binds the assembled visual groups to the existing Rapier body, carriage and wheel transforms. No appearance value flows into physics creation or simulation parameters.

Store one build under a namespaced versioned localStorage key (proposed `stem-warehouse:forklift-build:v1`). Save valid choices on selection; load a sanitized build at startup. Invalid JSON, unsupported versions, unknown IDs, IDs belonging to another slot, unavailable storage and missing fields fall back safely to defaults (per-slot fallback for otherwise valid v1 data). Handle storage errors without blocking play. No identity, tracking or backend. Reset appearance is explicit and restores the default build; R never clears the persisted build.

Use local, bundled or repo-hosted assets. Record author/source, license, attribution requirements and any modifications for each asset. The initial implementation should favor original procedural meshes for controlled dimensions and easy iteration. Do not add third-party models with unclear provenance. Bound mesh complexity, avoid creating new geometry/material objects on every frame, and test that repeated screen changes and swaps do not retain resources or event listeners.

## 7. Implementation batches

### C01 — Workshop foundation and navigation
**Complexity:** Low to moderate. **Dependencies:** accepted gameplay baseline. **Features:** C-F01, C-F02 (placeholder), C-F10 (navigation shell).

- [ ] Confirm latest gameplay baseline and record outstanding failures without silently changing physics.
- [x] Establish workshop screen and styling, preview canvas/pedestal, five labeled category tabs, placeholder option cards, Play/return navigation.
- [x] Preserve current root warehouse entry during this foundation batch and expose an explicit workshop URL.
- [x] Establish accessible controls, scene/error boundaries, readiness transitions and a single mounted scene at a time (browser acceptance pending).
- [x] Use existing default model in preview; asset swaps and persistence are later batches.

Acceptance:
- C01-T01 (browser): navigate to workshop, see preview and five category controls, enter warehouse, return; no renderer or navigation errors.
- C01-T02 (browser): repeated screen changes do not leave multiple canvases, stale readiness, or active gameplay key handlers in the workshop.
- C01-T03 (exploratory): workshop layout is legible, playful and keyboard navigable at 900×600, 1280×800 and 1920×1080.
- C01-T04 (regression): original gameplay route and existing smoke tests remain functional.

### C02 — Five-slot model assembly and attachment contract
**Complexity:** Moderate. **Dependencies:** C01. **Features:** C-F02, C-F03–C-F08.

- [x] Define slot-specific asset IDs, catalog metadata, default configuration, assembly components and validation.
- [x] Extract body/cabin/rear visuals from the existing chassis mesh, leave the common mast shared and use existing wheel and fork mounting coordinates.
- [x] Share exact assembly components between preview and gameplay; retain wheel refs and separate moving fork carriage.
- [x] Establish geometry envelopes and asset contract tests before authoring variants. Keep the default visual assembly aligned with the accepted blockout (execution and visual review pending).
- [x] No changes to Rapier controller, runtime, collision groups or authoritative physical dimensions.

Acceptance:
- C02-T01 (unit): five required slots; valid/default selection, wrong-slot rejection and unknown-ID fallback.
- C02-T02 (unit/geometry): all mounts use declared local axes and reference anchors, default assembly meets dimensions, wheel radius and fork working-surface contract.
- C02-T03 (integration): preview and gameplay render the same default build and existing motion transforms are preserved.
- C02-T04 (regression): unchanged driving, lift, collision and stacking suites; no appearance-driven physical parameter changes.

### C03 — First asset pack (15 variants)
**Complexity:** High (3D art and alignment). **Dependencies:** C02. **Features:** C-F03–C-F08.

- [x] Create three distinct original procedural designs for each of the five groups from the asset table.
- [x] Author consistent scale, seams, silhouettes, materials, mount orientation and left/right wheel details.
- [x] Implement real option cards with geometry-derived thumbnails and instant selection/preview for each group.
- [x] Add full geometry/combination checks; dependency-free descriptor probe passed all 15 variants and 243 combinations. Actual Three, browser and gameplay regression remain pending.
- [x] Record asset provenance and the 140-mesh forklift budget. The redesigned set reaches 135 meshes. See [the C03 asset record](C03-status.md) for geometry counts and browser evidence.

Acceptance:
- C03-T01 (unit/catalog): exactly five slots and three valid distinct registered options per slot; enumerate all 243 valid selections and resolve each.
- C03-T02 (geometry): test bounds and mount anchors for all 15 actual models; verify fork pair and wheel radius against physics constants.
- C03-T03 (browser): cycle every option in each tab, verify correct selection and visible preview change with other slots retained.
- C03-T04 (visual): review all 15 variants and representative mixed builds from multiple angles, including largest-looking combinations and wheel/fork travel.
- C03-T05 (review): all assets have acceptable provenance, attribution and no unexplained runtime dependency.

### C04 — Persistence and gameplay integration
**Complexity:** Moderate to high. **Dependencies:** C03. **Features:** C-F09, C-F10, C-F02–C-F08.

- [x] Save and restore versioned build configuration with defensive validation; add Reset build.
- [x] Make workshop the default entry, retain direct gameplay route; update existing test navigation explicitly.
- [x] Render the selected assets in the warehouse with real transforms, ensure R preserves build, return to workshop and start a fresh scene (execution pending).
- [x] Preserve screen-specific mount/unmount cleanup and readiness; add regression tests for navigation and storage (execution pending).
- [x] Preserve the accepted gameplay/physics implementation unchanged.

Acceptance:
- C04-T01 (unit): serialization round trip, missing/invalid data, wrong-slot values, unsupported schema version and storage failures.
- C04-T02 (browser): select a mixed build, refresh, reset appearance, select again, Play and verify all five selected parts in the actual game assembly.
- C04-T03 (browser): drive, rotate, lift, carry, stack and reset using a non-default build; verify wheel/fork visuals stay attached and the selected build persists.
- C04-T04 (browser): return, modify, Play again; fresh scene with changed appearance; verify back/forward and direct gameplay entry.
- C04-T05 (simulation/regression): verify original physics suite and unchanged collision/body counts, dimensions, masses and behavior; build selection has no simulation dependency.

### C05 — Workshop visual and interaction polish
**Complexity:** Moderate. **Dependencies:** C04. **Features:** C-F01, C-F02, C-F03–C-F09.

- [x] Implement the polished robotics workshop aesthetic, typography, spacing, asset cards, selected-state transitions and model pedestal; visual review pending.
- [x] Implement smooth drag/button preview rotation, adaptive camera fitting, visual fork demonstration, reset view and reduced-motion behavior.
- [x] Implement layout, keyboard focus, readable labels, contrast-aware styling and renderer fallback; add browser checks and retain manual visual/accessibility review as pending.
- [x] Add Classic, Monster and Robot curated combinations using existing variants only; no new slots or unlocks.
- [x] Use one demand-rendered preview canvas, memoized thumbnails, bounded animation and resource/cadence regression checks; hardware measurements pending.

Acceptance:
- C05-T01 (visual/browser): screenshot desktop sizes and representative builds; inspect clipping, selection visibility, model framing, seams, shadows and preview rotation.
- C05-T02 (accessibility): operate tabs/options, reset and Play with keyboard; inspect focus, accessible names/selection and reduced-motion behavior.
- C05-T03 (performance): record representative desktop frame timing and repeated swap/navigation resource behavior; define and document a practical rendering budget before claiming compliance.
- C05-T04 (exploratory): assess ease of assembly, responsiveness, enjoyment and visual cohesion with intended playful style.

### C06 — Module regression and acceptance
**Complexity:** Moderate to high. **Dependencies:** C01–C05. **Features:** C-F01–C-F10; preserves F01–F13.

- [ ] Complete unit, geometry, simulation and scripted Playwright coverage above; maintain a feature-to-test matrix.
- [ ] Run full original gameplay regression on latest revision plus new workshop tests. No relaxed physics assertions solely to make variants pass.
- [ ] Exercise the complete build-to-play-to-return workflow through Codex/Playwright exploratory and owner manual playtesting.
- [ ] Cover every asset in visual review and at least three representative non-default mixed builds in gameplay (including largest/tightest visual clearances). Enumerate all 243 combinations in assembly/contract tests; do not claim each combination was manually playtested.
- [ ] Record exact commit, test output, screenshots, environment, limitations, asset provenance and remaining defects. Fix release-blocking issues.
- [ ] Keep existing Make conventions (`make dev`, `make test`, individual suites); retain manual-only Actions. Use fl-validator as appropriate for incremental regression, with formal end-of-development acceptance in D09.

Acceptance:
- C06-T01 (regression): unit, simulation, build and browser suites pass on the current revision, including original camera, over-lowering, withdrawal and reset cases.
- C06-T02 (exploratory): manually inspect the five slots, all options, several mixed builds, persistence, refresh, browser navigation and complete gameplay loop.
- C06-T03 (review): confirm no cosmetic option changes physics or misrepresents contact surfaces; verify asset records and test traceability.
- C06-T04 (gate): owner accepts workshop and gameplay integration; actual verification evidence retained before final D07/D08 polish and D09 release.

## 8. Delivery sequence and test evidence

D01–D06 (owner-accepted gameplay) -> C01–C05 (owner-accepted workshop) -> M01–M05 phone/tablet support -> C06 customization regression and acceptance -> D07 environment and asset finishing -> D08 lighting/rendering polish -> D09 deployment and formal acceptance.

The previous central green run [47633939746](https://github.com/vjurcutiu/fl-validator/actions/runs/47633939746) passed 82 tests and build before pressure-relief and camera-buffer follow-ups. The owner has accepted the resulting gameplay experience, but exact current-commit automated evidence is outstanding. Do not mark the new module implemented or accepted merely because this plan exists.

Formal handoff PDF should include each implemented feature and the test(s) describing how it was verified. No client-facing claims for planned or unverified capabilities. Keep the portfolio hosting overlay independent from a portable static production build.
