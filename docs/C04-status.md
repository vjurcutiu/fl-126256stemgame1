# C04 — Persistence and gameplay integration

Implementation delivered; full automated and hands-on acceptance pending.

- Workshop is the default root screen; /#/workshop explicitly opens it, and /#/play directly opens the warehouse with the currently saved visual build. Unknown hashes fall back to the workshop. No routing dependency or server rewrite is necessary.
- One shared versioned five-slot build is loaded at application startup. Committed selections are automatically saved under stem-warehouse:forklift-build:v1. JSON is validated against the finite catalog. Missing, invalid and wrong-slot IDs fall back individually; unsupported versions or invalid JSON fall back to the classic build. Valid selections are retained. The next save writes a normalized v1 record.
- Explicit Reset build restores all five classic choices; R remains a scene/camera reset and does not erase the selected appearance. The workshop reports successful local saving or session-only use if storage is unavailable. No account or server synchronization, cross-tab live synchronization, or persistence of the physical warehouse state is included.
- Workshop and warehouse use their existing separate component lifetimes. Play and return preserve the selected appearance but start a new warehouse physics scene. Wheel and fork visuals retain the shared transforms. The only change in CargoPhysics is visual-wheel telemetry; physical controller, runtime, config, collision groups and scene layout are unchanged.
- Existing direct gameplay browser tests now navigate explicitly to /#/play, with their original behavioral assertions retained. The full stacking/over-lowering/withdrawal test also runs using a non-default build assembled through actual workshop UI. No weakening of physics tolerances.

## Verification

A dependency-free execution probe of the actual catalog, storage and route logic (TypeScript annotations removed for execution) passed all 243 storage round trips, default reset, malformed-data/per-slot repair, denied-storage and quota-failure cases, and default/direct navigation. This is not a full TypeScript compilation, actual browser localStorage test, Rapier simulation or formal validator run.

| ID | Coverage | Status |
| --- | --- | --- |
| C04-T01 | Versioned serialization, reset, invalid data, unknown versions, cross-slot rejection, throwing storage getter/read/write. | Unit tests added; dependency-free probe passed; Vitest pending |
| C04-T02 | Select five mixed parts, refresh, reset, select again, Play; storage-disabled fallback. | Playwright added; pending execution |
| C04-T03 | Existing complete physical stacking workflow plus customized version, camera, wheel transforms, pressure relief, withdrawal, R and return. | Playwright added; pending execution |
| C04-T04 | Return and modify one part, fresh scene, browser history and direct gameplay reload. | Playwright added; pending execution |
| C04-T05 | Resolve all 243 builds, verify physical configuration unchanged; compare fixed-step body counts/masses/poses with baseline; preserve original physics suite. | Simulation regression added; pending execution |

Last confirmed full green run 47633939746 predates customization and later gameplay refinements. The owner accepted the core gameplay hands-on; C01–C04 exact-revision regression is still outstanding. No full npm build, Vitest, Rapier or Playwright run is claimed in this authoring environment. No Actions dispatch. Before formal acceptance, run make validate PROJECT=stemgame from fl-validator and review the workshop and all part combinations as specified in C05/C06.
