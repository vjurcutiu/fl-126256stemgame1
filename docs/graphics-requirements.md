# Camera, lighting and environmental expansion — G01–G08

**Decision (2026-12-06):** the owner approved the camera, lighting and environmental feature list, except ENV-06/G06 forklift asset refinement because that work was performed separately in Codex. The repository at approval (11067b0e026d6b7cdc22dd1e7a27263491825f55) has the refined procedural mesh geometry and shared renderer. Preserve those assets. This plan expands D07/D08 and their D09 acceptance; it does not add levels, objectives, collision geometry changes, native apps or extra game modes.

**Status:** G01–G05 implemented, targeted unit/browser tests authored; execution and visual acceptance pending. G07–G08 planned. G06 excluded from this work, not a claim that the external asset changes passed regression.

## Feature register (25 active features)

| ID | Feature | Implementation contract |
| --- | --- | --- |
| CAM-01 | Isometric view | Original four-angle orthographic rig, default, same fit and bounded rotation. |
| CAM-02 | Third-person view | Perspective chase follows real vehicle pose behind and above. |
| CAM-03 | First-person view | Vehicle-relative driver eye, visible working forks, no change to physical cabin/mast. |
| CAM-04 | Camera switching | V and view button cycle three rigs; same Canvas/world, held controls and saved build. |
| CAM-05 | Camera collision avoidance | Chase pulls in before static/dynamic obstructions, restores distance safely; no collider changes. |
| CAM-06 | Camera smoothing | Frame-rate-independent chase damping, snap on reset/mode entry, no first-person lag; refine obstruction recovery and transitions. |
| CAM-07 | Cabin visibility | Driver-only reversible cutaway of opaque cabin and mast; verify each existing build, refine visibility without reauthoring assets. |
| CAM-08 | Mobile camera controls | Touch-size mode button, overview rotation retained, perspective projection adapts to viewport. |
| LGT-01 | Global ambient lighting | Balanced fill/key illumination, readable cargo and working surfaces. |
| LGT-02 | Dynamic shadows | Real moving truck/forks/cargo shadows; bounded shadow map and caster budget. |
| LGT-03 | Ambient occlusion | Efficient contact/depth shading, scalable by quality; distinguish approximations from real screen-space/baked AO. |
| LGT-04 | Industrial overhead lighting | Visible fixtures with selective efficient local illumination. |
| LGT-05 | Natural lighting | Skylight/window daylight cues and directional soft light, no need to change collision footprint. |
| LGT-06 | Forklift headlights | Vehicle-attached forward light pair, quality-aware, no asset mesh redesign. |
| LGT-07 | Emissive materials | Preserve existing authored emissive variants; make their effects readable and add environmental indicators. |
| LGT-08 | Environment reflections | Locally authored/approved environment reflection source, bounded resource lifecycle. |
| LGT-09 | Cinematic tone mapping | Consistent exposure/color contrast across views and devices. |
| LGT-10 | Baked static lighting | Use precomputed lighting/contact shading where practical; verify actual technique and cost. |
| ENV-01 | Warehouse architecture | Industrial structural styling, windows, ceiling/fixtures; view-aware occlusion/cutaway. No new solid-looking uncollidable obstacles in playable paths. |
| ENV-02 | Detailed floor | Concrete-like finish and safety/loading markings on original floor. |
| ENV-03 | Detailed shelving | Refine storage racks without moving support surfaces or colliders. |
| ENV-04 | Cargo visual improvements | Pallet/crate materials and surface details follow real body transforms; preserve channels/contact planes. |
| ENV-05 | Environmental decorations | Pipes, ventilation, signs and non-obstructive industrial detail. |
| ENV-07 | Graphics quality settings | Low/Medium/High presets; device-aware default, manual selection, no gameplay changes. |
| ENV-08 | Mobile optimization | Efficient geometry, materials, shadows, DPR and lighting; measure on actual hardware. |

ENV-06 forklift asset refinement is explicitly excluded. Keep existing stable catalog IDs, mount geometry, mesh adapters and provenance. The lighting system may illuminate the existing forklift; do not redesign its assets.

## Implementation batches

| Batch | Scope | Status and acceptance |
| --- | --- | --- |
| G01 — Camera architecture | CAM-01–04, base CAM-06/07/08 | Implemented: one canvas and world, perspective follow, driver cutaway, desktop/mobile cycling, reset and resize behavior. Tests G01-T01–05 added, pending execution. |
| G02 — Camera refinement | CAM-05–07 | Implemented: conservative camera-only obstacle bounds from static layout and live cargo, immediate retraction, eased recovery, lift-aware driver rig and projection tests. Actual visual/device review and browser execution pending. |
| G03 — Warehouse art | ENV-01–05 | Implemented: textured original physical surfaces, perimeter-bounded industrial hall, view-aware roof/wall cutaway and batched decorations. G03-T01–04 authored; browser/visual review and physics regression pending. |
| G04 — Lighting foundation | LGT-01,02,04,05,07 | Implemented: balanced hemisphere fill, one fitted dynamic directional shadow, local illumination at existing fixtures, environmental emission and bounded desktop/touch profiles. G04-T01–05 authored; actual visual, browser and performance verification pending. |
| G05 — Advanced lighting | LGT-03,06,08,09,10 | Implemented: two vehicle-relative non-shadowing spotlights, shared soft ground-contact shading, procedural static illumination in the floor atlas, local PMREM reflection source and ACES exposure. G05-T01–05 authored; browser/visual/device verification pending. |
| G06 — Forklift asset refinement | ENV-06 | **Excluded by owner.** Existing Codex changes retained. No additional model redesign. |
| G07 — Graphics scalability | ENV-07–08 | Planned: Low/Medium/High, adaptive device defaults and profiling; preserve all views and controls. |
| G08 — Validation | All active features | Planned: complete regression, visual review, real desktop/mobile measurements, C06/M04 evidence, Codex exploratory and D09 release gates. |

## G01 baseline behavior (G02 refines chase and driver offsets below)

- Default overview remains unchanged; Q/E and existing mobile arrow buttons retain the original two-quarter-turn buffer. While a perspective mode is selected, overview rotation controls are inactive; the overview angle is retained. V and one visible view button cycle modes.
- Shared active perspective camera follows the actual post-physics vehicle group. Chase eye starts at local [-3.65, 2.45, 0], looking toward [0.95, 0.75, 0]; driver eye is [-0.12, 1.26, 0], looking toward [3, 0.57, 0]. Units metres, +X forward. Chase uses damped position; first person has no positional lag.
- First-person cutaway hides only the cabin mount group and common mast render group, because the current opaque shells and mast blockout obstruct the sightline. It restores them when leaving first person. It is a functional driver-perspective approximation, not a fully modeled cockpit interior. All physical shapes, fork rendering, wheel motion and cargo remain unchanged. No forklift asset files edited.
- View changes do not remount Canvas, change the build, or restart physics. Reset snaps the current rig and clears overview rotation; selected camera mode remains until the next level entry. Returning from the workshop starts in overview.
- Perspective FOV widens modestly for portrait. Only overview advertises full-warehouse framing. Chase collision avoidance, view-aware tall architecture, detailed cockpit treatment and lighting are not complete in G01.

## G02 behavior

- Third-person camera uses a safe elevated vehicle-relative anchor and a camera-only segment test against expanded static warehouse boxes and conservative world-space AABBs of each live compound cargo part. Bounds update after the real physics step. The two-dimensional room boundary comes from the actual inner wall faces, even when walls are low. No new colliders or physics objects.
- Base clearance is 0.18 m, with an additional 0.015 m edge gap and an aspect-aware near-plane margin on very wide viewports. If cargo occupies the chase anchor, the camera raises it above the obstructing boxes. The solver constrains the desired eye, retracts immediately when necessary, and rechecks the smoothed position against current obstacles. Recovery uses the existing bounded exponential damping; reduced-motion mode snaps to the safe eye.
- The driver eye moves to local [0.12, 1.32, 0] within the front/top of the cab, improving the lowered fork-tip sightline above the opaque body. Aim follows the actual lift height (look-at local [3, 0.57 + 0.30 * height, 0]). The cabin/common-mast cutaway stays reversible; existing geometry and IDs are untouched. A projection check uses both actual moving carriage tip positions. Cargo can still naturally occlude them.
- No changes to the original isometric fit/turn buffer, controls, physical runtime, vehicle mounts, catalog, mesh renderer or saved-build contract. G03 must register any new camera-relevant architecture and retain view-aware roof/wall cutaways; G02 does not yet solve clipping against future tall decorative geometry. Conservative cargo AABBs may retract sooner than an exact oriented shape query. Chase line-of-sight to the target is not guaranteed through a carried load, nor is the driver camera a full cockpit interior.
- G02-T01: unit segment intersection, actual static wall limits and transformed live cargo bounds against Three.
- G02-T02: unit all room sides, immediate retract, smooth recovery, occupied anchor and repeated rapid-turn/moving-obstacle constraints.
- G02-T03: unit driver-eye envelope and body clearance; Three projection at six aspect ratios and the full lift range; all three preset cabins raised/lowered in browser; touch orientation regression.
- G02-T04: browser reverse toward a physical wall, constrained chase position, return to open space and recover, preserve physics epoch and reset behavior.

## G03 warehouse art

- The original 13 static physical boxes and 13 compound cargo parts retain their exact mesh dimensions, coordinates and support surfaces. The floor uses its original +Y face UVs for a locally generated concrete atlas with expansion joints, safety perimeter, lane guides and three labeled staging bays derived from the existing layout. Floor markings are decorative, not game objectives.
- Steel rack posts have printed perforations, shelf decks have industrial panel details, the loading platform has painted hazard striping, and crates/pallets use shared procedural panel and wood-grain albedo maps. Original cargo color tint, fork channels and contact planes remain intact. Cargo surfaces stay on the actual physics-controlled group.
- The perspective hall has steel columns, inset window panels, roller dock door and sign, service conduits/louvres, cross beams, skylight strips and ten overhead fixture housings/lenses. Windows and skylights are opaque stylized daylight cues; G04 adds emissive surfaces, a directional daylight approximation and selected real lights at the authored fixtures.
- All tall wall relief stays inside its corresponding perimeter wall footprint, outside the playable interior. Isometric retains the original low walls, open-top silhouette, framing and four angles. Perspective modes show the interior; overhead geometry begins at y=4.355 m. Actual overhead camera-only bounds are registered while the roof is visible. The roof cuts away before a high chase camera approaches its lowest fixture. No new physical obstacle, ceiling collider or change to camera-room planes.
- One shared warehouse texture set: one 1024² floor atlas and seven 256² maps, no external URLs or asset downloads. Textures are generated once per mounted warehouse and disposed on unmount. If a 2D context is unavailable, the affected texture falls back to a plain material. Original vehicle assets, catalog, mesh adapters, storage and workshop remain untouched. Static architecture comprises 172 wall instances and 34 overhead instances in 17 instanced material batches, with resource and last-frame rendering telemetry for later G07/G08 profiling. These are authored geometry counts, not measured FPS or GPU performance.
- G03-T01: unit architecture bounds, roof visibility, registered overhead obstacles and existing chase behavior.
- G03-T02: unit actual Three box top-face UV orientation, layout-derived markings, material selection and unchanged physical geometry.
- G03-T03: browser screenshots of all four overview angles and both perspective cameras, actual mounted static/cargo/architecture counts, eight maps, same canvas/world/build and repeated view-switch resource checks; mobile cutaway checks extend G01-T05.
- G03-T04: browser pickup/lower/placement with textured pallets across camera changes, same original support tolerances; retain all existing stacking/collision suites.
- G03 source probe: 39,734 assertions passed using the staged camera and art logic with TypeScript-only annotations removed. It checked the 206 authored architecture instances and their envelopes, floor mark placement, cargo finish selection, 1,200 chase scenarios (1,050 roof-visible and 150 roof-cutaway cases), and 60 byte-identical protected source/asset files relative to a5450c020ee4e57ca5ac8bfa6f313bd3a4d53500. The eight procedural texture-generation routines also completed using a mock Canvas 2D context (25,329 drawing/gradient calls, all numeric arguments finite). The mock is not a rasterization or rendering test. Full TypeScript build, actual Three.js rendering, Rapier/Playwright regression and visual/device acceptance remain pending; no GitHub Actions dispatch.

## G04 lighting foundation

- Replaces the two original warehouse lights with cool hemisphere fill, a warm directional daylight source and bounded warm-white local illumination. The directional source uses a fixed world-space position and a fitted orthographic shadow frustum calculated from the original play bounds with an extra 0.30 m horizontal and 0.70 m upper allowance. All physical scene corners and normal raised cargo are covered. This is a stylized daylight approximation, not ray-traced daylight through transparent windows.
- Enables real Three.js shadow rendering on the existing gameplay Canvas, without changing its projection, DPR, scene lifecycle or physics. There is one shadow-casting light. Desktop uses a 2048 × 2048 shadow map and four non-shadowing point lights at existing fixture locations; touch mode uses a 1024 × 1024 shadow map and two non-shadowing point lights. Both profiles use distance-limited inverse-square falloff; point lights never allocate cube shadow maps. These are provisional rendering budgets, not measured device-performance claims.
- The floor receives shadows. The twelve remaining physical static boxes, all thirteen physical cargo parts, and every mesh of the actual mounted forklift/chassis/carriage receive and cast shadows. The existing dynamic group transforms drive shadows; there are no duplicate animated shadow models or new colliders. Forklift mesh assets and emissive material values remain untouched. Driver-view cutaways can remove shadows of hidden cabin/mast meshes.
- All ten fixture lenses, window cues and skylight strips have selective emissive materials. Local lights remain independent of camera-visible decorative architecture. Tall walls and overhead decorative geometry receive but do not cast shadows, preventing the visual-only roof from extinguishing the daylight when the camera enters the hall. G05 adds headlights, local reflections, approximate contact/ambient shading and explicit tone mapping.
- The light rig owns a single shadow render target. It explicitly disposes and reallocates it when the desktop/touch profile changes, and clears it on unmount. View changes retain the same map, lights and physical world. Runtime telemetry reports actual mounted light and mesh flags, allocated map size and identity; it does not claim per-pixel shadow correctness or measured FPS.
- G04-T01: unit fixture alignment, falloff, profile budget, selective emission and actual Three shadow-camera coverage.
- G04-T02: unit nested mesh shadow flags, preserved materials/geometry/visibility and replacement registration.
- G04-T03: browser real allocated shadow target, driving and raising the carriage, all three camera modes, reset and same canvas/build/map; screenshots for visual review. G03-T04 also checks lighting during real cargo pickup/placement.
- G04-T04: browser repeated desktop/touch profile changes, actual map replacement and bounded resident textures, unchanged physical epoch and canvas; touch orientation regression extends G01-T05.
- G04-T05: browser actual expanded Blender build, mount signature and shadow registration across all three views.
- G04 source probe: 41,357 checks passed on the staged configuration/math with TypeScript-only annotations removed. It independently projected 13,650 points in light space across desktop/touch, verified fixture positioning, emissive selection and layout invariance, and exercised mesh flag registration with 64 nested mock-hierarchy scenarios. It also checked 64 byte-identical protected source/asset files relative to 80a3018ba885738f85873417a9104e517e6737ad. Mock objects and analytic projections are not WebGL rendering or Three.js execution. The local execution environment lacks installed project dependencies and cannot resolve the package registry; full TypeScript, unit, simulation, actual browser rendering and device review remain pending. No GitHub Actions dispatch.

## G05 advanced lighting

- Two forward-facing, downward-aimed spotlights are mounted visually just ahead of the actual chassis/mast bounds, independently of the selected asset variant. Their local targets and origins follow the post-physics vehicle position and quaternion. The pair is always on, uses bounded distance and inverse-square falloff, and casts no additional shadow maps. Desktop uses intensity 26 per light, touch 18. No forklift asset files or geometry changed. As non-shadowing lights, they can produce illumination through occluders; real beam occlusion is not claimed.
- One shared 64² soft contact alpha texture drives at most six ground-only shading planes (truck and five cargo groups). Their footprints are derived from actual transformed wheel/body envelopes and compound cargo bounds, clipped to the playable floor. Opacity fades with height and reaches zero at 0.65 m above ground. Existing real dynamic shadows remain responsible for elevated cargo/stack shadows. These decals approximate contact AO; they are not screen-space or ray-traced ambient occlusion.
- A deterministic 128² static illumination field, derived from the fixed physical warehouse geometry and existing skylight strips, is multiplied into the existing floor atlas at scene setup. It adds subtle contact darkening around walls, rack feet and the platform, with broad skylight cues. No additional GPU floor map, external bake tool, dynamic-cargo imprint, collider or floor geometry. This is a procedural static diffuse/contact approximation, not a full offline global illumination lightmap.
- A locally authored 256 × 128 linear HDR-like environment is prefiltered by Three's PMREM on supported hardware. One retained reflection target per mounted warehouse is shared across camera and device-profile changes, with reflection intensity 0.42 desktop / 0.30 touch. The source texture and temporary PMREM generator are disposed immediately; the retained target is restored/cleared on unmount. The visible background remains unchanged. This represents stylized warehouse radiance, not real-time mirror reflections. Unsupported half-float render-target hardware keeps direct illumination without the environment; generation errors are reported separately rather than silently counted as success.
- ACES filmic tone mapping and exposure 0.94 are applied consistently to the gameplay renderer and restored on exit. The workshop, existing shadow map profiles, physics, input, camera rigs, texture atlas count and 30-asset catalog remain intact. G07 owns further quality scaling and actual performance tuning.
- G05-T01: unit headlamp mount/aim and heading transformation, bounded desktop/touch effects.
- G05-T02: unit deterministic static illumination and reflection radiance, pixel range and HDR-like highlights.
- G05-T03: unit soft contact texture, clipped floor footprint, real compound cargo transform and height fade.
- G05-T04: browser actual headlight motion/turning, allocated reflection/fallback status, exposure and resource identity across all views and device profiles; screenshot and render-resource evidence.
- G05-T05: browser actual pallet pickup, disappearance of its ground contact shading at lift height, reappearance after real floor placement; retain original physical tolerances. Touch orientation checks extend G01-T05.
- G05 source probe: 226,772 assertions passed using staged math with TypeScript-only annotations removed. It checked 1,024 headlight-heading combinations; all 16,384 static bake pixels (grayscale range 173–255); 32,768 environment samples (peak linear radiance approximately 2.376); 4,096 contact alpha pixels; 16,640 transformed cargo-contact poses; and 68 byte-identical protected source/asset files relative to 02584a5c7af33c46df7bdd34fd1b5dbe0b24b0c0. These are mathematical checks, not actual rasterization, PMREM generation, Three.js rendering, TypeScript compilation, simulation or Playwright results. This environment still has no installed project dependencies or package-registry DNS access. Full execution, visual review and physical-device profiling remain pending. No Actions dispatch.

## Acceptance and evidence

G01-T01: unit camera cycle, +X local-to-world transformation, camera offsets, aspect-aware FOV, damping.
G01-T02: unit reversible visibility cutaway for all three cabin IDs.
G01-T03: desktop browser keyboard/button camera switching during driving, preserved lift/cargo/world/canvas/build, reset, original overview angle and screenshots.
G01-T04: browser selected Classic, Monster and Robot builds, actual mounted signature, first-person cutaway and workshop return.
G01-T05: mobile browser mode buttons, overview controls, orientation resize, retained build and physics, existing touch layout.

Retain all original D01–D06/C01–C06/M01–M05 tests. Do not relax physics thresholds or alter accepted asset IDs to pass. Use `make dev` / `make dev-lan` for hands-on checks, `make test` and fl-validator as appropriate for full regression. Record exact commit, browser/device, representative screenshots, actual frame intervals, draw calls, triangles and resource stability. Final D09 acceptance remains pending until evidence is recorded. Do not dispatch Actions without explicit authorization.

A dependency-free execution probe of the actual camera math and cutaway logic (TypeScript annotations removed for execution) passed 1,076 assertions, including 128 vehicle headings for both perspective rigs, camera cycling, portrait FOV, damping, reversible cabin visibility and byte-identical verification of 29 existing vehicle, physics, camera-math and workshop source files. This is not a full TypeScript, Three.js rendering, browser or physics pass. Those checks remain pending.

G02 dependency-free execution probe: 62,163 assertions passed using the actual camera math, live layout and mount definitions (TypeScript-only annotations removed for execution). The sweep covered 2,400 camera obstruction scenarios with changing headings and randomized static/moving-box arrangements (1,196 desired booms constrained, 164 occupied anchors raised); 128 rotated cargo-part bounds independently checked against transformed corners; immediate retraction and gradual recovery; 15,744 analytic fork-tip projections across 32 headings, 41 lift heights, six aspect ratios and both tines; lowered-tip sightlines clear of the main body; and 42 unchanged protected vehicle, physics, camera-math, input and workshop source files relative to the owner's merge e19d87821f269d13e826ae01d0869a5ce7f52255. This is not a TypeScript compiler, Three renderer, Rapier, Playwright or physical-device pass. G02 automated browser execution and human visual review remain pending. No Actions dispatch.
