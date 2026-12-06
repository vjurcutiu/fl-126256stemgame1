# C02 — Five-slot model assembly and attachment contract

Implementation added; execution and visual acceptance pending.

- Typed finite catalog with all 15 stable IDs across wheels, forks, cabin, body and rear. The five classic entries have actual procedural geometry and provenance; ten planned entries have no geometry and cannot be selected.
- Version-1 build configuration, immutable default, per-slot validation and fallback, same in-memory build shared by both screens. Persistence and default-route change are still C04.
- Visual mounts derived from accepted physical configuration. Body and rear partition the old yellow box at x=-0.40, preserving its overall envelope and material. Cabin and common mast retain their original bounds. All four wheels use original centers, spin refs, radius, width and hub details. Both tines retain their original size, working surfaces, centers and independent carriage transform.
- Shared primitive mesh adapter and actual asset-group assembly used in preview and warehouse. Appearance never enters Rapier world construction, physics parameters or collision configuration. Only the render portion of CargoPhysics changes.
- Workshop cards use catalog metadata; ready items have real selection controls and planned variants remain disabled. No additional canvases or asset dependencies.
- Nonvisual data-visual-build telemetry is derived from mounted scene groups (one each body/cabin/rear, four matching wheels, two matching forks), updated per build rather than traversing every frame.

## Acceptance checks

| ID | Coverage | Status |
| --- | --- | --- |
| C02-T01 | Catalog uniqueness, five defaults, planned/wrong-slot rejection, sanitized malformed configuration. | Added; pending execution |
| C02-T02 | Three geometry bounds from actual classic primitive descriptors; body/rear seam, wheel centers/radius/width, tine bounds and pallet channels, mounted-group consistency. | Added; pending execution |
| C02-T03 | Shared actual mounted signature in workshop and gameplay, fitted/disabled controls, wheel/lift movement and reset. | Added; pending browser execution |
| C02-T04 | Existing driving, lifting, collision and stacking regression. | Preserved; pending execution |

The prior recorded green central run was 47633939746 (82 tests plus build); it predates later gameplay refinements and C01. The owner accepted the game in hands-on use. The latest exact baseline remains unverified. C02 does not change any physics implementation or dimensions, but fresh full regression is required before claiming acceptance.

No new art beyond the split classic assembly is delivered here. C03 creates the actual alternative models, geometry/combination checks and visual option presentation. The catalog makes the existing selection path ready for those additions. No npm dependency additions and no Actions dispatch.
