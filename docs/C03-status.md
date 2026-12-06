# C03 — Fifteen-part forklift asset pack

This record covers the original set. The [Blender expansion](blender-forklift-expansion.md) adds 15 more options using the same attachments.

The asset redesign covers all five workshop slots. Each variant is built from original repository-authored procedural geometry and materials. The catalog retains provenance for every asset ID and the pack uses local geometry and colors with zero third-party model, texture, trademark, or attribution dependencies.

| Slot | Stable asset ID | Visual design |
| --- | --- | --- |
| Wheels | `wheels-classic` | Rounded grooved rubber, rolled steel rims, five exposed lug heads and amber axle caps |
| Wheels | `wheels-monster` | Recessed shoulders, chunky tread blocks and coral beadlock rims |
| Wheels | `wheels-neon` | Smooth tires, swept turbine blades and a cyan rim light |
| Forks | `forks-classic` | Satin steel surfaces, forged heels with rivets and amber safety toes |
| Forks | `forks-claw` | Blue steel with simulated pivot housings, actuator shafts and claw-shaped toes |
| Forks | `forks-brick` | Three molded protective shoes on each flank and a warm amber load surface |
| Cabin | `cabin-classic` | Rounded canopy, raked roll cage, warm seat upholstery and a cast control pod |
| Cabin | `cabin-bubble` | Glossy opaque canopy, teal sill and visible hinge pins |
| Cabin | `cabin-robot` | Rounded head, wraparound visor, cyan eyes and amber ear caps |
| Body | `body-classic` | Cast amber engine hood, inset grille, steel step and mast saddle |
| Body | `body-brick` | Three rounded color modules with exposed connectors on a molded tray |
| Body | `body-space` | Satin cockpit deck, swept nacelles and slim cyan running lights |
| Rear | `rear-classic` | Rounded counterweight, dark bumper, tow fitting and two red markers |
| Rear | `rear-battery` | Removable-looking teal pack with lid latches and a four-segment charge display |
| Rear | `rear-booster` | Twin recessed copper nozzle bells with cyan cores and heat shields |

## Compatibility and rendering

The workshop preview and warehouse mount the same parts. The card illustrations use the same primitive factory with reduced radial tessellation. Existing stable IDs, all 243 build combinations, local persistence, wheel spin, and the independent moving carriage are preserved. The wheel rolling radius, tire width, hub allowance, and full-width upper and lower tine contact planes use the original mount contract. A stepped coupling matches all nine body/rear combinations while clearing the original tire volumes.

The largest part has 19 meshes and the largest complete forklift has 135 meshes, against limits of 24 and 140. The maximum source geometry across all combinations is 18,928 triangles including the common mast. These counts come from the Three.js geometries mounted by the renderer.

Five mixed builds were reviewed in Windows Headless Chromium with SwiftShader, including desktop, phone portrait, phone landscape, and tablet views. The highest completed workshop frame measurements were 140 draw calls, 19,570 triangles, 140 resident geometries, and one texture. The respective limits are 320, 200,000, 180, and eight.

## Validation

| Check | Coverage |
| --- | --- |
| C03-T01 | Catalog resolution for all 243 builds, including stable IDs and persistence |
| C03-T02 | Actual Three.js vertices, wheel and tine bounds, shared body/rear cross-section, wheel clearance and mesh budgets |
| C03-T03 | All 15 cards, mounted preview signatures, visual swaps and warehouse handoff |
| C03-T04 | Four workshop angles per variant, raised forks, mixed builds in the warehouse, desktop and responsive Chromium views |
| C03-T05 | Per-asset provenance and dependency review |
| C04-T03 / D06-T01 | Driving, loaded lift, carrying, stacking, sustained lowering, withdrawal and reset |
| C05-T03 | Preview draw calls, triangle and resource counts, idle rendering and repeated swaps |
| M02 / M03 | Responsive views and touch control regression in Chromium |

The production build, `make asset-check` (31 checks), `make test-unit` (95 tests), and `make test-simulation` (36 tests) passed. The full Chromium run passed 25 of 27 tests, including all 15 visual swaps, the customized stacking journey, touch cargo handling, and repeated preview budget checks. D05-T02 and M02-T01 passed in the targeted rerun. D05-T02 also reproduced the same placement assertion on the pre-redesign revision `814ad6c`. Both runs used the existing suite against a production build with a locally available Chromium executable.

Physical phone and tablet frame timing remains part of M04 device acceptance. Formal release acceptance remains part of D09.
