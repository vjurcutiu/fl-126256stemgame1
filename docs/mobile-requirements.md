# Mobile and tablet browser support — M01–M04

**Status:** M01–M03 implementation delivered; actual browser regression and M04 physical-device acceptance outstanding.

**Decision:** On 2026-12-06 the owner accepted the desktop gameplay and workshop hands-on and requested tablet and mobile implementation next. This expands the demo beyond its earlier desktop-only exclusion. It remains one responsive browser game, with no native iOS/Android app, kiosk management or new game features. Follow [fl-prod project instructions](https://github.com/vjurcutiu/fl-prod/blob/main/project-instructions.md).

## Scope

- Same 15-part workshop, 243 combinations, persistence and Play/return on desktop, tablet and phone.
- Automatic touch HUD when any coarse pointer is available or the window is <=700 CSS pixels wide. Existing desktop keyboard and camera shortcuts remain usable. No platform-specific duplicate physics or asset pack.
- Hold controls for forward/reverse, steering, brake and forks. Four diagonal controls combine throttle and steering so a single thumb can steer while the other lifts. Precision is a toggle on touch devices; Shift remains a held keyboard modifier. Both use the same existing motor parameters. Opposite directions cancel. Multiple fingers and keyboard inputs have independent ownership.
- Two camera turn buttons feed the same bounded rotation buffer as Q/E. Reset invokes the existing level-reset signal, retains the cosmetic build and clears touch/keyboard input. Pointer capture, pointerup/cancel/lost capture, focus loss, page hiding, orientation change, input mode changes and screen unmount prevent stuck touch commands.
- Phone portrait: controls underneath a fitted scene; landscape (>=560 px): controls on either side. Tablet uses the same responsive layout. Buttons reserve space outside the playable canvas, with at least 44 CSS px targets in supported target viewports. Safe-area insets and dynamic viewport height account for device cutouts and browser toolbars. Smaller phones benefit from landscape; the whole warehouse remains framed rather than changing camera or physics behavior.
- Workshop: touch-size controls, responsive single/two-column layout, compact preview and summary on phones, sticky preview on tall portrait phones, existing drag/buttons/presets, vertical scrolling, local saving. No extra WebGL canvas. Gameplay DPR capped at 1.25 in touch mode; existing desktop rendering remains unchanged.

## Implementation and tests

| Batch | Feature | Acceptance | Status |
| --- | --- | --- | --- |
| M01 — Touch input | Independent pointer ownership, diagonal driving, brake, lift, precision and shared camera/reset. | M01-T01 unit ownership, opposite input, duplicate owners, release, reset and precision; M01-T02 unit bounded camera signal; M01-T03 Chromium touch events, concurrent controls, cancellation, focus loss, resize, camera, reset and keyboard coexistence. | Implemented; tests added, runtime execution pending |
| M02 — Responsive devices | Phone/tablet workshop and game layouts, safe areas, orientation, full-scene fit, touch targets. | M02-T01 responsive screenshots and real touch selection at 320×568, 390×844, 844×390, 768×1024, 1024×768; no control/canvas overlap or overflow, saved build survives navigation. | Implemented; browser execution/visual review pending |
| M03 — Gameplay integration | Touch-only physical interaction using original simulation, LAN test command. | M03-T01 touch-only pickup, lift, carry, lower and withdrawal in landscape; original keyboard and simulation suites retained. | Implemented; browser/physics regression pending |
| M04 — Device acceptance | Real-device usability, frame-time and reliability review. | M04-T01 physical Android Chrome phone and tablet, iOS Safari phone/tablet where available; M04-T02 desktop original regression; M04-T03 complete physical stacking, over-lowering/withdrawal and touch cleanup on actual devices; M04-T04 device-specific performance, orientation, safe areas and accessibility review. | Pending |

All tests run within the existing Make/Vitest/Playwright structure. Chromium mobile emulation and CDP multi-touch are browser integration checks, not proof of Safari or physical-device performance. The same validated catalog, saved build, wheel/fork mounts, fixed-step physics, masses, collider dimensions, pressure relief and camera framing are retained. The renderer and input adapter are the only gameplay-path changes.

## Physical-device checklist (M04)

Use `make dev-lan` on a trusted local network. Open the Vite network URL on the device. Record actual model, OS, browser/version, viewport, orientation and commit. Test workshop select/preset/reset/save/refresh, rotate by drag/buttons, lift preview, Play/return; drive straight/diagonal/reverse, brake, simultaneous drive and lift, precision mode, all camera angles, pick up/transport/place/stack, sustained lowering after support then withdraw, reset, rotate device, switch tab/background, cancel touches and reenter gameplay. Verify no stuck holds, clipping, obscured cargo, unintended page scrolling or unresponsive UI. Use the original desktop physics tolerances and do not weaken them to pass mobile tests.

Record actual frame timing and perceived responsiveness during continuous driving/stacking and repeated transitions. Provisional target on representative accelerated devices: median frame interval <=33.3 ms, p95 <=50 ms during normal gameplay; workshop target and resource budgets remain C05. Measure rather than assume. If a browser/device cannot run WebGL 2 or meet usable performance, document the limitation and do not advertise acceptance for it.

A dependency-free execution probe of the actual touch input, existing drive/lift mapping and camera signal logic (TypeScript annotations removed for execution) passed 448 assertions across 108 command combinations, ownership and reset checks. Nine core physical configuration, simulation and camera-math files were also verified byte-identical to the preceding commit. This is not a full TypeScript compilation, browser or device test.

The last confirmed full green central run was 47633939746 (82 tests + build), before gameplay refinements and C01–M03. Owner approval of gameplay and workshop is recorded; no new full build, Rapier, Playwright or physical-device acceptance is claimed. C06, M04 and final D07–D09 validation remain outstanding. No GitHub Actions dispatch.
