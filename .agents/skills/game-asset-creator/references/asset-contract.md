# Asset contract — source of truth

Read these live files from the repository root before editing an asset:

- `src/vehicle/config.ts`: physical dimensions, four wheel centers, lift tines, lift range.
- `src/vehicle/assets/mounts.ts`: derived chassis/cabin/mast, body/rear partition, wheel envelope.
- `src/vehicle/assets/geometry.ts`: actual part descriptors and material options.
- `src/vehicle/assets/catalog.ts`: five slots, stable IDs, defaults, provenance, selection and sanitization.
- `src/vehicle/ForkliftModel.tsx`: visual mounting, wheel refs and separate carriage.
- `src/workshop/AssetThumbnail.tsx` and `WorkshopPreview.tsx`: same asset geometry, thumbnail generation and preview.
- `src/scene/layout.ts`: real warehouse static/cargo shape and pallet channel dimensions.

## Invariants

The visual assembly is strictly cosmetic. Do not change Rapier bodies, masses, colliders, collision groups, wheel centers/radius, vehicle/analog control behavior, lift targets, pressure relief, cargo geometry, spawn, camera or physical support planes. Do not make a decorative part appear to do something its collider cannot do. A claw is a styling motif, not a grabbing tool; boosters have no propulsion. Preserve the accepted one-level game and all existing IDs.

| Slot | Stable IDs | Attachment and compatibility |
| --- | --- | --- |
| Wheels | wheels-classic, wheels-monster, wheels-neon | Four mounts; each asset generated for side -1 or +1. Actual rolling radius and spin axis unchanged. |
| Forks | forks-classic, forks-claw, forks-brick | Two separate straight tines on moving carriage; flat upper and lower full-length contact slabs. |
| Cabin | cabin-classic, cabin-bubble, cabin-robot | Cab envelope and base plane; no clipping mast or added roof overhang. |
| Body | body-classic, body-brick, body-space | Main chassis region, common rear seam. |
| Rear | rear-classic, rear-battery, rear-booster | Reserved rear region, same seam. |
| Common mast | not a selectable slot | Shared fixed mast, independent moving fork carriage. |

The five-slot build uses `ForkliftBuildV1`, the catalog, and the namespaced local-storage key `stem-warehouse:forklift-build:v1`. Replacing visuals under an existing ID preserves stored selections. New IDs, new slots, altered schema or gameplay behavior require explicit scope expansion.

## Geometry rules

- Derive dimensions from the mounts, not copied physics settings. Use `references/mount-contract.json` only for external authoring; `tests/unit/asset-skill-contract.test.ts` checks snapshot parity with the live source.
- Meshes are mount-local and finite. For side-dependent assets keep both orientations; mirror decorative geometry, not the physical mount or animation transforms.
- Wheels: all vertices remain within the radius in local XY, including tread; local Z stays in the tire width plus the existing outward hub allowance. No inner protrusion beyond tire width. Keep a continuous rolling tire and visible rolling detail. The named tire geometry is tested.
- Forks: each tine stays inside its original envelope, with full-length/full-width flat contact surfaces. Preserve named `tine-top` and `tine-bottom` contact slabs for the current procedural tests. No solid-looking bridge between forks, no protruding tips, and no cosmetic element that appears to pass through a pallet runner or deck. Test both sides and lift extremes.
- Body and rear meet at the existing seam, with no gaps, overhangs or overlapping decorations across slots. Internal invisible overlap is acceptable only for intentionally joined meshes, never visible z-fighting. Preserve the visible envelope tested by the existing suite.
- A visual warehouse prop that touches cargo must correspond to the existing collider footprint and support height. Non-interactive detail must stay outside the cargo path, camera view and control overlay. Do not create a solid-looking uncollidable obstacle.

## Test and review

`tests/unit/asset-catalog.test.ts`, `asset-geometry.test.ts`, `asset-skill-contract.test.ts`, `build-storage.test.ts`, `workshop-preview.test.ts` and `workshop.test.ts` cover the targeted asset contract. The original simulation tests and `tests/e2e/workshop.spec.ts`, `workshop-polish.spec.ts`, `touch.spec.ts`, `stacking.spec.ts` cover actual assembly and interaction. C06 and M04 device acceptance remain release gates. Do not loosen a test or increase tolerances merely to accommodate a decorative mesh.
