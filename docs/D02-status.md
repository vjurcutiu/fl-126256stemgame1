# D02 — camera and rotation implementation

Implementation added. Automated and visual acceptance pending execution.

| Check | Evidence | Status |
| --- | --- | --- |
| D02-T01 | Vitest quarter-turn arithmetic, convergence, input accumulation and angle geometry. | Not executed |
| D02-T02 | Playwright real keyboard events, reverse rotation, rapid input and key-repeat behavior against the production build. | Not executed |
| D02-T03 | Headless Three.js projection tests across desktop sizes and transitional angles; Playwright screenshots of all four angles and resized viewport. | Not executed; screenshot visual review pending |

The camera targets the center of the warehouse bounds, with fixed elevation and radius, smooth time-based interpolation and an adaptive orthographic zoom. Q/E rotate in opposite directions, 90 degrees per physical keypress. The initial geometry remains a static blockout; the shelf and low perimeter walls make all four views useful. No physics, steering, lifting, user-facing debug UI or extra gameplay has been implemented.

## Validation

The prior D01 Actions run installed npm dependencies but failed at Chromium setup because ubuntu-latest was Ubuntu 26.04, unsupported by Playwright 1.55.0. The validation workflow now explicitly uses Ubuntu 24.04 and runs unit tests and the build before installing Chromium. The prior installation reported five audit findings; the new workflow records npm audit JSON for review without silently claiming those findings are resolved.

Local dependency installation remains blocked by npm registry DNS resolution in the authoring environment. No full build or browser test result is claimed. The dependency lockfile is still outstanding. Formal fl-validator acceptance remains D09.
