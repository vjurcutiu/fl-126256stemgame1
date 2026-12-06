# D02 — camera and rotation implementation

Implementation added. Automated and visual acceptance pending execution.

| Check | Evidence | Status |
| --- | --- | --- |
| D02-T01 | Vitest quarter-turn arithmetic, convergence, bounded rapid input with at most one extra quarter-turn, reversal and angle geometry. | Not executed |
| D02-T02 | Playwright real keyboard events, reverse rotation, rapid input and key-repeat behavior against the production build. | Not executed |
| D02-T03 | Headless Three.js projection tests across desktop sizes and transitional angles; Playwright screenshots of all four angles and resized viewport. | Not executed; screenshot visual review pending |

The camera targets the center of the warehouse bounds, with fixed elevation and radius, smooth time-based interpolation and an adaptive orthographic zoom. Q/E rotate in opposite directions, 90 degrees per accepted physical keypress. Only one continuous transition is active, with at most two quarter-turns of outstanding travel. Same-direction input can extend the target only when there is room; opposite input cancels buffered travel or reverses the current transition. The initial geometry remains a static blockout; the shelf and low perimeter walls make all four views useful. No physics, steering, lifting, user-facing debug UI or extra gameplay has been implemented.

## Validation

The prior D01 Actions run installed npm dependencies but failed at Chromium setup because ubuntu-latest was Ubuntu 26.04, unsupported by Playwright 1.55.0. The validation workflow now explicitly uses Ubuntu 24.04 and runs unit tests and the build before installing Chromium. The prior installation reported five audit findings; the new workflow records npm audit JSON for review without silently claiming those findings are resolved.

Local dependency installation remains blocked by npm registry DNS resolution in the authoring environment. No full build or browser test result is claimed. The dependency lockfile is still outstanding. Formal fl-validator acceptance remains D09.

## Follow-up — no camera rotation backlog

Hands-on play identified that repeated Q/E presses accumulated arbitrary quarter-turn targets, leaving the camera rotating after input stopped. The follow-up changes the existing rotation request function to accept a single transition at a time, ignores same-direction presses while that transition is active, and preserves opposite-direction cancellation. The animation timing, four camera angles, framing and reset are unchanged. Unit tests exercise bursts both before and during the first frame, alternating directions and new input after settling. The browser test delivers rapid DOM keyboard events in a single task to make the stress case independent of renderer cadence, while retaining ordinary Playwright keyboard presses, auto-repeat and all four rendered views. The new tests are pending a fresh local/validator run; prior passing runs predate this change. No Actions dispatch.

## Follow-up — seamless double press with a one-turn buffer

The owner requested that two quick Q/E presses produce one continuous 180-degree animation rather than requiring the first quarter-turn to settle. The rotation target may now be at most two quarter-turns ahead of the actual camera angle. A burst of five presses before the first quarter-turn is traversed accepts two and discards the remaining three. Once an intermediate angle has been traversed, another deliberate press can occupy the freed buffer slot; there is never an accumulating queue. Interpolation proceeds directly to the final target, using the existing angular speed, damping and normalization. Opposite input removes a buffered turn first, then reverses active motion. Unit tests cover both directions, mid-motion target extension, continuity across the intermediate angle, buffer refill and cancellation. The browser test checks a two-press and five-press burst and confirms settled orientation remains unchanged. Full Vitest/Playwright execution pending; no workflow dispatched.
