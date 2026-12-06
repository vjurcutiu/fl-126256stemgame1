---
name: game-asset-creator
description: Create, redesign, improve, import, export, or validate 3D game assets for the STEM Warehouse forklift and its five swappable parts (wheels, forks, cabin, body, rear), warehouse props, procedural Three.js meshes, or Blender/glTF/GLB candidates. Use for 3D asset art direction, model geometry, materials, attachment points, thumbnails, and mobile-friendly asset optimization. Do not use for unrelated UI, gameplay mechanics, or physics tuning.
---

# Game asset creator

Author polished, playful 3D assets that are actually usable in this game. The existing workshop and warehouse are accepted by the owner; do not redesign their mechanics or interface just to accommodate a model.

## Start here

1. Read the current repository instructions, `REQUIREMENTS.md`, `docs/customization-requirements.md`, and the relevant mobile requirements. Respect the fl-prod test and handoff process. If the parent project instructions are available, follow them.
2. Identify the requested slot/asset IDs or warehouse props. Read `references/asset-contract.md` and `references/art-style.md`. For dimensions read the live `src/vehicle/config.ts`, `src/vehicle/assets/mounts.ts`, and geometry/catalog. Use `references/coordinates.md` for coordinate conventions and `references/mount-contract.json` for Blender preflight. The source config wins; stop and report any snapshot drift.
3. Identify the intended output: procedural game-ready meshes (default), a Blender source and GLB candidate (only when asked or materially useful), or concept/texture imagery (only when requested). Do not substitute screenshots or concept images for usable 3D models. If the user asks for an asset improvement rather than a new option, preserve its stable ID and existing saved builds.
4. Work on one slot or cohesive batch at a time. Briefly describe shape, silhouette, material palette, mount, likely conflicts and complexity. Implement rather than merely proposing when the user requests implementation.

## Procedural path — preferred

- Read the current `VisualMesh`, `AssetGeometry`, and `WheelSide` definitions in `src/vehicle/assets/geometry.ts`. Build local-space geometry from the existing mount sizes and primitive helpers. Reuse shared pieces where practical, and create real geometry differences, not color-only swaps.
- Keep catalog IDs/slots, actual ready geometry, labels and provenance in `src/vehicle/assets/catalog.ts`. Keep 5 slots x 3 options (243 builds) unless the owner explicitly expands scope. Do not mark unfinished models ready.
- Use `ForkliftModel` and `ForkCarriageModel` as shared assembly entry points; the workshop thumbnails and preview must show the same asset geometry as gameplay. If a new geometry type is necessary, update the mesh renderer, SVG thumbnail generation and geometry tests together. Preserve actual wheel spin groups and independent moving carriage.
- Use the repository's pinned React, R3F, Three and Rapier versions. Do not install a library, upgrade dependencies, or change physics parameters to improve an appearance.
- Keep an efficient geometry/material budget from `references/performance-budget.md`. No new render loop, live preview canvas per card, or per-frame geometry generation.

## Optional Blender path

Read `references/blender-workflow.md` if Blender models are required. Use available Blender MCP tools only if installed/connected, or local Blender scripting when available. Create original meshes, save editable source, export a single mount-local part (or mirrored wheel/tine pair as two files), and check dimensions. Do not install external skills/add-ons or run an unreviewed download as part of this skill.

The current game accepts procedural descriptors, **not arbitrary GLB files**. A GLB candidate is not a finished game integration. Keep it outside the runtime until the user-approved import adapter, actual render/thumbnail support, resource disposal, geometry tests and asset provenance are complete. Never introduce a second physics model, runtime asset upload, external URLs, live service credentials or generated colliders. Do not assume Blender or MCP is installed.

## Acceptance and evidence

1. Run `make asset-check` from the repository root. This checks TypeScript and existing catalog, actual Three vertex geometry, 243 combinations, storage/preset/preview contracts, plus consistency of the skill's mount snapshot with physical config. If dependencies are already prepared, use `node .agents/skills/game-asset-creator/scripts/validate-asset.mjs`.
2. Run `make dev` (or `make dev-lan` on a trusted network). Inspect the selected asset in the actual workshop, from all sides and raised forks, then in warehouse driving, lift, carry, stack, sustained lowering and withdrawal. Check several mixed builds and phone/tablet sizes. For warehouse scenery preserve the authored collision/render alignment.
3. Run relevant `make test-unit`, `make test-simulation` and `make test-e2e`; use the project validator for formal acceptance. Preserve existing tolerances. Never dispatch GitHub Actions without explicit authorization. Do not fabricate screenshots, benchmark results, test passes, tool availability or commercial readiness.
4. Record original authorship or license/source, modifications and attribution for every model/texture; avoid third-party branding and undocumented downloads. Update the feature/test record for new behavior. Keep the final report concise: asset IDs, files, visual decisions, constraints, measured budgets, tests run and remaining blockers. If visual or device verification is unavailable, state that explicitly.

## Definition of done

An asset is ready only when it is implemented in the actual shared renderer, obeys the current mount contract, preserves physics and catalog/persistence behavior, has documented provenance, passes applicable checks, and has been visually reviewed in workshop and gameplay. A passing bounds test alone does not establish that the contact surfaces, appearance or performance are correct.
