# D01 — implementation and validation record

Implementation: added. Acceptance: pending execution.

| Check | Evidence in repository | Result at authoring |
| --- | --- | --- |
| D01-T01 | Production-browser smoke test requires a visible canvas and a successful draw, with no browser errors. | Not executed |
| D01-T02 | TypeScript/Vite production build and Playwright production preview. | Not executed |
| D01-T03 | Makefile, npm scripts and CI commands propagate process exit status. | Not executed |

The unit suite also checks initial scene configuration, grounded cargo positions and invalid height inputs.

Validation limitation: the authoring environment could not resolve/reach the npm registry, so dependencies, the browser binary, and a generated lockfile were not available. Direct dependencies are pinned. Run the initial setup in a network-enabled environment, commit its generated package-lock.json and record actual results. Do not mark the batch accepted until the production build and tests pass.

The scene currently uses static primitive meshes and a fixed preview camera. Camera rotation and blockout refinement are D02; physics, driving, lifting and stacking are D03–D06. No game menus, objectives, free-play mode, customization, asset framework, tablet support or developer playground have been added.
