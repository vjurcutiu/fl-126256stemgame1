"""Optional offline Blender 4.x authoring helper. Run in background only."""
import argparse
import json
import math
from pathlib import Path
import sys
import tempfile

import bpy

CONTRACT = Path(__file__).resolve().parents[1] / "references" / "mount-contract.json"


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--collection", required=True)
    parser.add_argument("--slot", choices=("wheels", "forks", "cabin", "body", "rear"), required=True)
    parser.add_argument("--side", type=int, choices=(-1, 1))
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if args.slot in ("wheels", "forks") and args.side is None:
        parser.error("--side is required for wheels and forks")
    if args.slot not in ("wheels", "forks") and args.side is not None:
        parser.error("--side is only used for wheels and forks")
    if args.output.suffix.lower() != ".glb":
        parser.error("output must end in .glb")
    return args


def require(condition, message):
    if not condition:
        raise ValueError(message)


def bounds(points):
    require(bool(points), "empty evaluated mesh")
    return tuple(min(p[i] for p in points) for i in range(3)), tuple(max(p[i] for p in points) for i in range(3))


def validate(objects, args, contract):
    """Evaluate all vertices in the game coordinate system."""
    require(objects, "no objects in asset collection")
    allowed = set(objects)
    require(all(obj.type in ("MESH", "EMPTY") for obj in objects), "asset collection must contain only meshes and empties")
    require(all(obj.parent is None or obj.parent in allowed for obj in objects), "external parent outside asset collection")
    meshes = [obj for obj in objects if obj.type == "MESH"]
    require(0 < len(meshes) <= contract["budgets"]["meshesPerPart"], "mesh-count budget exceeded or empty asset")
    slot = contract["slots"][args.slot]
    epsilon = contract["tolerance"]
    depsgraph = bpy.context.evaluated_depsgraph_get()
    all_points = []
    named_bounds = {}
    triangles = 0
    primitives = 0
    for obj in meshes:
        require(not obj.hide_render, "hidden render mesh: " + obj.name)
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        try:
            require(mesh is not None and len(mesh.vertices) > 0, "empty mesh: " + obj.name)
            mesh.calc_loop_triangles()
            require(len(mesh.loop_triangles) > 0, "mesh has no rendered faces: " + obj.name)
            triangles += len(mesh.loop_triangles)
            primitives += len({polygon.material_index for polygon in mesh.polygons})
            points = []
            for vertex in mesh.vertices:
                x, y, z = evaluated.matrix_world @ vertex.co
                p = (float(x), float(z), -float(y))
                require(all(math.isfinite(v) for v in p), "nonfinite vertex: " + obj.name)
                if args.slot == "wheels":
                    require(math.hypot(p[0], p[1]) <= slot["radius"] + epsilon,
                            "wheel radial protrusion: " + obj.name)
                    axial = p[2] * args.side
                    require(-slot["width"] / 2 - epsilon <= axial <=
                            slot["width"] / 2 + slot["hubExtension"] + epsilon,
                            "wheel axial protrusion: " + obj.name)
                else:
                    require(all(abs(p[i]) <= slot["size"][i] / 2 + epsilon for i in range(3)),
                            "mount envelope exceeded: " + obj.name)
                points.append(p)
            all_points.extend(points)
            named_bounds[obj.name] = bounds(points)
        finally:
            evaluated.to_mesh_clear()
    require(triangles <= 5000, "candidate per-part 5,000 triangle budget exceeded")
    require(primitives <= contract["budgets"]["meshesPerPart"], "material primitive budget exceeded")
    lo, hi = bounds(all_points)

    def near(actual, expected, message):
        require(abs(actual - expected) <= epsilon, message)

    def named(name):
        # Blender may add a numeric suffix on round-trip. Do not accept
        # ambiguous names; a contact mesh must be individually identifiable.
        matches = [box for key, box in named_bounds.items()
                   if key == name or (key.startswith(name + ".") and key[len(name) + 1:].isdigit())]
        require(len(matches) == 1, "expected exactly one mesh named " + name)
        return matches[0]

    if args.slot == "wheels":
        tire_lo, tire_hi = named("tire")
        expected = [slot["radius"], slot["radius"], slot["width"] / 2]
        for i in range(3):
            near(tire_lo[i], -expected[i], "tire lower contact bound")
            near(tire_hi[i], expected[i], "tire upper contact bound")
    elif args.slot == "forks":
        size = slot["size"]
        for name, upper in (("tine-top", True), ("tine-bottom", False)):
            slab_lo, slab_hi = named(name)
            for i in (0, 2):
                near(slab_lo[i], -size[i] / 2, name + " contact extent")
                near(slab_hi[i], size[i] / 2, name + " contact extent")
            near(slab_hi[1] if upper else slab_lo[1],
                 size[1] / 2 if upper else -size[1] / 2, name + " contact height")
    elif args.slot in ("body", "rear"):
        for i in range(3):
            near(lo[i], -slot["size"][i] / 2, "body/rear minimum extent")
            near(hi[i], slot["size"][i] / 2, "body/rear maximum extent")
    return {"meshes": len(meshes), "material_primitives": primitives,
            "triangles": triangles, "min": lo, "max": hi}


def main():
    args = arguments()
    require(bpy.app.background, "run in a disposable Blender background process")
    require(bool(bpy.data.filepath), "load an authored .blend file first")
    require(bpy.app.version[0] == 4, "this helper targets Blender 4.x")
    contract = json.loads(CONTRACT.read_text(encoding="utf-8"))
    collection = bpy.data.collections.get(args.collection)
    require(collection is not None, "collection not found: " + args.collection)
    objects = list(collection.all_objects)
    view = bpy.context.view_layer
    require(all(view.objects.get(obj.name) is not None for obj in objects),
            "all export objects must be in the active view layer")
    for obj in objects:
        require(obj.visible_get(), "hidden or excluded export object: " + obj.name)
    before = validate(objects, args, contract)
    output = args.output.resolve()
    require(not output.exists(), "refusing to overwrite: " + str(output))
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".glb-preflight-", dir=output.parent) as tmp:
        candidate = Path(tmp) / "candidate.glb"
        for obj in view.objects:
            obj.select_set(False)
        for obj in objects:
            obj.select_set(True)
        view.objects.active = next(obj for obj in objects if obj.type == "MESH")
        result = bpy.ops.export_scene.gltf(
            filepath=str(candidate), export_format="GLB", use_selection=True,
            export_yup=True, export_apply=True, export_animations=False,
            export_cameras=False, export_lights=False,
        )
        require("FINISHED" in result and candidate.is_file(), "GLB export failed")
        # Work only in the disposable in-memory Blender process. Do not save
        # or modify the input .blend. Reimport to validate exported transforms.
        for obj in list(bpy.data.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        result = bpy.ops.import_scene.gltf(filepath=str(candidate))
        require("FINISHED" in result, "GLB round-trip import failed")
        after = validate(list(bpy.context.scene.objects), args, contract)
        # Exclusive destination creation avoids replacing an existing file.
        data = candidate.read_bytes()
        with output.open("xb") as file:
            file.write(data)
        print(json.dumps({"slot": args.slot, "side": args.side,
                          "output": str(output), "bytes": len(data),
                          "source": before, "roundtrip": after}, indent=2))
    print("Candidate geometry preflight passed. Runtime integration and visual acceptance remain required.")


if __name__ == "__main__":
    main()
