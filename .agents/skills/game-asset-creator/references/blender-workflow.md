# Optional Blender → GLB candidate workflow

The project currently renders procedural Three meshes. Blender is optional. Only use installed Blender or a connected Blender MCP tool, without assuming either is present.

1. Choose one catalog ID and slot. Read the live config and the mount snapshot; run `make asset-check` before using the snapshot. Create an isolated asset collection containing only the intended mesh objects and their internal parents. Author in metres, Blender +X forward, +Z up, -Y right. Keep world origin at the mount, not at a global forklift location.
2. Save an editable source under `art/source/<asset-id>.blend`. Keep only necessary meshes, materials and textures. For wheels and forks author the side-dependent models in separate export collections (or generate both deliberately). Name the actual rolling tire `tire`, and full contact slabs `tine-top` and `tine-bottom` for forks. Preserve support surfaces through bevels and modifiers.
3. Export with the bundled optional Blender Python helper from repository root. Example (PowerShell; set Blender executable path if it isn't on PATH):

```powershell
blender --background --factory-startup --disable-autoexec art/source/wheels-neon.blend --python-exit-code 1 --python .agents/skills/game-asset-creator/scripts/export-glb.py -- --collection NeonRight --slot wheels --side 1 --output art/candidates/wheels-neon-right.glb
```

For body, rear and cabin omit `--side`. The script checks evaluated mesh vertices in game axes, mesh and triangle budgets, wheel/tine bounds, and body/rear envelope/seam. It exports only the chosen collection, with Y-up, applied modifiers and no animations/cameras/lights. It reimports the generated GLB into a separate temporary Blender scene state (removes existing objects from the in-memory background session) and repeats the geometric checks; it never saves the source .blend. It writes the destination only after the round-trip preflight succeeds. Existing destination files are not overwritten. Use a disposable background process, not an interactive Blender session. It requires Blender 4.x with the glTF exporter/importer available. No npm dependency is added. A validated GLB is a candidate, not an accepted in-game model.

4. Record provenance, file sizes, source/export commands and measured mesh/triangle counts; check the rendered asset in Blender and compare expected contact surfaces. Check both sides. Bounds and named slab checks cannot prove flatness, complete rolling surfaces or licensing.
5. If the user wants actual GLB integration, plan a bounded adapter: static bundled URL from the finite catalog, mount-local root at identity, correct wheel-side/tine mapping, existing parent transforms, shared preview/gameplay assembly, thumbnails from actual model, explicit disposal/caching, no arbitrary external asset paths. Add actual GLTFLoader/Three geometry and browser tests and retain old contact and performance gates. Do not mark ready until integrated and verified. Do not replace descriptor-based tests with looser bounding-box-only checks.

The script is a local authoring tool, not a production dependency or a security validator for arbitrary untrusted models. Avoid untrusted .blend files, scripts and add-ons; do not enable auto-execution. Check file provenance and licenses before importing any third-party model.
