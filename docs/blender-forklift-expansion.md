# Blender forklift parts

The workshop now has 30 parts across five slots. Six options per slot give 7,776 independently interchangeable builds. Existing builds use the same IDs and storage format.

| Asset ID | Workshop name | Blender design | Baked triangles |
| --- | --- | --- | ---: |
| `wheels-clockwork` | Clockwork | Swept brass flywheel spokes, exposed rivets and jade enamel | 2,360 |
| `wheels-reef` | Reef Rollers | Coral petals, pearl buttons and a sea-glass hub | 2,376 |
| `wheels-icebreaker` | Icebreakers | Sculpted cleats and a three-bladed white alloy hub | 3,292 |
| `forks-circuit` | Circuit Runners | Dark steel, bent copper traces and mint terminals | 636 |
| `forks-kingfisher` | Kingfishers | Swept tangerine heel plates and glazed ceramic toe guards | 900 |
| `forks-truss` | Truss Twins | Open-looking bronze bracing over a pewter load deck | 1,404 |
| `cabin-kite` | Kite Cab | Lofted lilac canvas and open aluminum frame bows | 1,012 |
| `cabin-periscope` | Periscope Pod | Armored enamel shell with a raised panoramic scanner | 1,196 |
| `cabin-owl` | Owl Lookout | Apricot face casting and paired petrol-blue binocular lenses | 1,524 |
| `body-switchback` | Switchback | Mint rally fenders, ivory shoulder and swept orange inlay | 1,092 |
| `body-kiln` | Kiln Tile | Terracotta-glazed housing with individual heat shield ribs | 2,196 |
| `body-foldline` | Foldline | Faceted violet alloy with folded vermilion flanks | 858 |
| `rear-jukebox` | Jukebox | Cherry lacquer, horizontal brass grille and an offset tuner | 1,284 |
| `rear-spool` | Spool Dock | Copper cable wound around an open-spoke reel | 2,716 |
| `rear-signal` | Signal Stack | Three sculpted lamp housings with violet, amber and aqua lenses | 1,540 |

These are original Blender 4.4.3 models and materials authored for this repository. Each editable source file is in [art/source](../art/source) under its asset ID. The models use local geometry and colors with zero third-party assets or attribution requirements.

## Editing and baking

Each source has one mount-local collection with the asset ID as its name. Blender uses +X forward, +Z up and -Y right. The bake converts evaluated triangles and normals to game axes and groups surfaces by material. The runtime mirrors the paired wheels and forks around their own original mounts. The full flat tine contact slabs retain their original bounds. All five groups use the same renderer in the workshop and warehouse, and the card previews project those same meshes.

After editing a source, run this from the repository root with Blender 4.x. Substitute the slot you are editing. The authoring script also recreates the original source files when invoked without `--from-source`.

```powershell
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python art/create-forklift-parts.py -- --slot wheels --from-source
node .agents/skills/game-asset-creator/scripts/validate-asset.mjs
```

## Validation

- The asset contract tests enumerate all 7,776 builds and check real Three.js vertices, exact rolling and fork surfaces, and all 36 body/rear joins.
- Each new part uses five to eight renderer meshes. The largest complete build remains at 135 meshes against a limit of 140. The maximum source geometry across all builds is 23,796 triangles including the common mast.
- The production build, 31 asset contract checks, 95 unit tests and 36 simulation tests passed.
- All 15 sources were reopened in Blender and the re-bake reproduced the same mesh data.
- Four-angle reviews covered every new part in the workshop. Eight mixed builds were reviewed in desktop and emulated mobile Chromium, covering two phone portrait sizes, phone landscape, and tablet portrait and landscape. The measured workshop peaks were 140 draw calls, 24,438 triangles, 140 resident geometries and one texture. The limits are 320, 200,000, 180 and eight, respectively.
- The full Chromium run passed 25 of 27 checks. The final asset bake passed the 30-option swap test, the loaded stacking and withdrawal journey, and the repeated-swap resource check. The responsive-resize check passed in isolation. The keyboard placement assertion, which also failed on the pre-expansion build, still failed in the isolated run.
- Physical phone and tablet frame timing remains part of M04 device acceptance. Formal release acceptance remains part of D09.
