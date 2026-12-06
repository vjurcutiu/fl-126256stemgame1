"""Author and bake the expansion parts with Blender 4.x.

Run from the repository root with Blender's --background and --python options.
Pass -- --slot wheels (or forks, cabin, body, rear) to work on a single group.
"""

import argparse
import json
import math
import sys
from itertools import product
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
CONTRACT = json.loads((ROOT / ".agents/skills/game-asset-creator/references/mount-contract.json").read_text())
SLOTS = CONTRACT["slots"]
SOURCE = ROOT / "art/source"
BAKED = ROOT / "src/vehicle/assets/blender"
ORIGIN = (0, 0, 0)
collection = None


def material(name, color, roughness=0.4, metalness=0.08, emission=0):
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing
    result = bpy.data.materials.new(name)
    channels = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    rgba = tuple(channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4
                 for channel in channels) + (1,)
    result.diffuse_color = rgba
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metalness
    shader.inputs["Emission Color"].default_value = rgba
    shader.inputs["Emission Strength"].default_value = emission
    return result


def blend_axes(point):
    x, y, z = point
    return (x, -z, y)


def game_axes(point):
    x, y, z = point
    return (x, z, -y)


def mesh(name, points, faces, finish, smooth=False, bevel=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata([blend_axes(point) for point in points], [], faces)
    edit = bmesh.new()
    edit.from_mesh(data)
    bmesh.ops.recalc_face_normals(edit, faces=list(edit.faces))
    edit.to_mesh(data)
    edit.free()
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    data.materials.append(finish)
    for poly in data.polygons:
        poly.use_smooth = smooth
    if bevel:
        modifier = obj.modifiers.new("Molded edge", "BEVEL")
        modifier.width = bevel
        modifier.segments = 2
        modifier.harden_normals = True
    return obj


def prism(name, outline, start, end, finish, axis="z", bevel=0):
    """Extrude a game-space XY profile along Z or a ZY profile along X."""
    points = [(a, b, d) if axis == "z" else (d, b, a)
              for d in (start, end) for a, b in outline]
    n = len(outline)
    sides = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    return mesh(name, points, [list(reversed(range(n))), list(range(n, 2 * n)), *sides],
                finish, bevel=bevel)


def block(name, size, center, finish, bevel=0, angle=0):
    x, y, z = center
    dx, dy, dz = (value / 2 for value in size)
    cos = math.cos(angle)
    sin = math.sin(angle)
    outline = [(x + a * cos - b * sin, y + a * sin + b * cos)
               for a, b in ((-dx, -dy), (dx, -dy), (dx, dy), (-dx, dy))]
    return prism(name, outline, z - dz, z + dz, finish, bevel=bevel)


def revolve(name, profile, finish, center=ORIGIN, axis="z", segments=32, smooth=True, closed=False):
    """Create connected rings or poles, with the first dimension as the radius."""
    points, faces, rings = [], [], []
    for radius, depth in profile:
        ring = []
        samples = segments if radius else 1
        for i in range(samples):
            angle = i * math.tau / samples
            a, b = radius * math.cos(angle), radius * math.sin(angle)
            point = (a, b, depth) if axis == "z" else (depth, b, a)
            ring.append(len(points))
            points.append(tuple(v + offset for v, offset in zip(point, center)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:] + rings[:1] if closed else rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            if len(a) == 1:
                faces.append((a[0], b[j], b[i]))
            elif len(b) == 1:
                faces.append((a[i], a[j], b[0]))
            else:
                faces.append((a[i], a[j], b[j], b[i]))
    return mesh(name, points, faces, finish, smooth)


def stud(name, center, radius, depth, finish, axis="z", segments=12):
    half = depth / 2
    bevel = min(0.005, half / 2)
    return revolve(name, [(0, -half), (radius - bevel, -half), (radius, -half + bevel),
                          (radius, half - bevel), (radius - bevel, half), (0, half)],
                   finish, center, axis, segments)


def tube(name, centers, radius, finish, segments=8):
    path = [Vector(point) for point in centers]
    tangents = [(path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
                for i in range(len(path))]
    reference = min((Vector((0, 0, 1)), Vector((0, 1, 0)), Vector((1, 0, 0))),
                    key=lambda axis: max(abs(direction.dot(axis)) for direction in tangents))
    points, faces = [], []
    for i, (center, tangent) in enumerate(zip(path, tangents)):
        right = tangent.cross(reference).normalized()
        up = tangent.cross(right).normalized()
        for spoke in range(segments):
            angle = math.tau * spoke / segments
            points.append(center + radius * (right * math.cos(angle) + up * math.sin(angle)))
        if i:
            row = i * segments
            faces.extend((row - segments + j, row - segments + (j + 1) % segments,
                          row + (j + 1) % segments, row + j) for j in range(segments))
    faces.extend((list(reversed(range(segments))),
                  list(range(len(points) - segments, len(points)))))
    return mesh(name, points, faces, finish, smooth=True)


def polar(radius, angle):
    return radius * math.cos(angle), radius * math.sin(angle)


def rubber(color):
    return material("Molded rubber", color, 0.87, 0)


def wheel_skin(outer_profile, color):
    # Flat axle faces at the original width, with the continuous rolling band
    # reaching the configured radius along the four cardinal directions.
    half = SLOTS["wheels"]["width"] / 2
    revolve("tire", [(0, -half), *[(r, -z) for r, z in reversed(outer_profile)],
                     *outer_profile, (0, half)], rubber(color))


def clockwork():
    radius = SLOTS["wheels"]["radius"]
    half = SLOTS["wheels"]["width"] / 2
    wheel_skin([(radius, 0.029), (radius, 0.065), (radius - 0.016, 0.084), (0.214, half)], "#353139")
    brass = material("Satin brass", "#c79b56", 0.28, 0.48)
    bronze = material("Dark bronze", "#634d48", 0.37, 0.43)
    enamel = material("Jade enamel", "#48ad8c", 0.28, 0.13)
    steel = material("Axle steel", "#cfced1", 0.39, 0.45)
    revolve("flanged rim", [(0, 0.093), (0.177, 0.093), (0.177, 0.113),
                           (0.159, 0.121), (0.139, 0.108), (0, 0.108)], bronze)
    revolve("enamel rim stripe", [(0.157, 0.106), (0.174, 0.106), (0.170, 0.122),
                                 (0.162, 0.124)], enamel, closed=True)
    for i in range(6):
        angle = math.tau * i / 6
        outline = [polar(r, angle + a) for r, a in
                   ((0.046, -0.29), (0.095, -0.11), (0.156, 0.07),
                    (0.156, 0.37), (0.110, 0.38), (0.057, 0.25))]
        prism("swept brass spoke", outline, 0.104, 0.123, brass, bevel=0.004)
        stud("steel rivet", (*polar(0.141, angle + 0.20), 0.126), 0.013, 0.012, steel, segments=8)
    stud("fluted hub", (0, 0, 0.123), 0.063, 0.029, brass, segments=12)
    stud("axle cap", (0, 0, 0.13), 0.027, 0.015, enamel, segments=8)


def reef():
    radius = SLOTS["wheels"]["radius"]
    half = SLOTS["wheels"]["width"] / 2
    wheel_skin([(radius, 0.019), (radius - 0.007, 0.046), (radius, 0.062),
                (radius - 0.009, 0.079), (0.213, half)], "#463244")
    berry = material("Plum enamel", "#784c75", 0.31, 0.22)
    coral = material("Coral ceramic", "#eb8c99", 0.28, 0.13)
    pearl = material("Pearl enamel", "#f7e3cf", 0.27, 0.12)
    aqua = material("Sea glass", "#7ed5b5", 0.24, 0.13)
    revolve("dish", [(0, 0.089), (0.195, 0.089), (0.203, 0.104), (0.186, 0.117),
                     (0.140, 0.109), (0, 0.109)], berry)
    for i in range(5):
        angle = i * math.tau / 5
        outline = [polar(r, angle + a) for r, a in
                   ((0.035, -0.36), (0.105, -0.27), (0.175, -0.30), (0.202, -0.18),
                    (0.210, 0.02), (0.199, 0.20), (0.167, 0.29), (0.095, 0.29), (0.035, 0.32))]
        prism("coral petal", outline, 0.106, 0.127, coral, bevel=0.009)
        stud("pearl button", (*polar(0.162, angle), 0.129), 0.018, 0.015, pearl, segments=8)
    revolve("sea-glass hub", [(0, 0.108), (0.074, 0.108), (0.086, 0.120),
                             (0.062, 0.133), (0.026, 0.137), (0, 0.137)], aqua, segments=20)


def icebreaker():
    radius = SLOTS["wheels"]["radius"]
    half = SLOTS["wheels"]["width"] / 2
    wheel_skin([(radius, 0.032), (radius - 0.009, 0.058), (radius - 0.025, 0.089), (0.193, half)], "#253748")
    tread = material("Blue traction pads", "#435969", 0.78, 0.04)
    navy = material("Blue anodized alloy", "#2f6d92", 0.3, 0.40)
    white = material("Polar enamel", "#e7f2ef", 0.32, 0.16)
    orange = material("Safety orange", "#ff9d59", 0.33, 0.12)
    for i in range(12):
        angle = i * math.tau / 12
        outline = [polar(r, angle + a) for r, a in
                   ((0.205, -0.16), (0.232, -0.22), (0.249, -0.10),
                    (0.249, 0.10), (0.233, 0.20), (0.204, 0.12))]
        prism("shoulder cleat", outline, -0.083, 0.083, tread, bevel=0.006)
    revolve("recessed alloy", [(0, 0.093), (0.182, 0.093), (0.193, 0.108),
                              (0.174, 0.122), (0.144, 0.113), (0, 0.113)], navy)
    for i in range(3):
        angle = i * math.tau / 3
        outline = [polar(r, angle + a) for r, a in
                   ((0.030, -0.75), (0.155, -0.45), (0.178, -0.24),
                    (0.167, 0.15), (0.106, 0.52), (0.038, 0.67))]
        prism("ice blade", outline, 0.112, 0.130, white, bevel=0.007)
    stud("index cap", (0, 0, 0.126), 0.048, 0.023, orange, segments=8)


def fork_slabs(skin, finish):
    length, height, width = SLOTS["forks"]["size"]
    for name, direction in (("tine-top", 1), ("tine-bottom", -1)):
        obj = block(name, (length, skin, width), (0, direction * (height - skin) / 2, 0), finish)
        obj["contact_slab"] = True


def circuit():
    deck = material("Midnight deck", "#45415f", 0.41, 0.32)
    web = material("Blue black casting", "#273550", 0.48, 0.24)
    copper = material("Copper inlay", "#eb985f", 0.27, 0.48)
    glow = material("Mint terminals", "#86f4cb", 0.35, 0.10, 0.5)
    fork_slabs(0.013, deck)
    block("continuous fork web", (0.868, 0.079, 0.111), ORIGIN, web, bevel=0.008)
    for side in (-1, 1):
        flank = side * 0.058
        tube("zigzag copper trace", [(x, y, flank) for x, y in
             ((-0.367, -0.003), (-0.285, -0.003), (-0.245, 0.019), (-0.070, 0.019),
              (-0.022, -0.019), (0.133, -0.019), (0.183, 0.013), (0.345, 0.013))],
             0.007, copper, segments=6)
        for x, y in ((-0.367, -0.003), (0.345, 0.013)):
            stud("mint terminal", (x, y, side * 0.062), 0.018, 0.016, glow, segments=10)


def kingfisher():
    cobalt = material("Kingfisher blue", "#326eaa", 0.35, 0.28)
    ink = material("Deep blue spine", "#253b67", 0.39, 0.26)
    orange = material("Tangerine heel", "#f28a50", 0.40, 0.15)
    porcelain = material("Bone ceramic cap", "#f8dfaf", 0.28, 0.13)
    fork_slabs(0.015, cobalt)
    block("inner web", (0.874, 0.074, 0.101), ORIGIN, ink, bevel=0.009)
    plume = [(-0.435, -0.034), (-0.433, 0.033), (-0.205, 0.035), (-0.052, 0.008),
             (-0.159, 0.009), (0.035, -0.025), (-0.166, -0.020), (-0.222, -0.034)]
    cap = [(0.117, -0.020), (0.253, 0.030), (0.421, 0.030), (0.438, 0.014),
           (0.434, -0.025), (0.331, -0.031)]
    for side in (-1, 1):
        prism("swept heel plate", plume, side * 0.045, side * 0.069, orange, bevel=0.008)
        prism("glazed toe guard", cap, side * 0.044, side * 0.070, porcelain, bevel=0.008)
        stud("heel pin", (-0.324, 0.001, side * 0.065), 0.018, 0.010, ink, segments=10)


def truss():
    nickel = material("Pewter deck", "#899395", 0.37, 0.34)
    web = material("Charcoal forging", "#36444a", 0.45, 0.28)
    gusset = material("Olive bronze", "#a9a16c", 0.38, 0.34)
    bolt = material("Vermilion anchors", "#cf6554", 0.41, 0.24)
    fork_slabs(0.011, nickel)
    block("load web", (0.872, 0.083, 0.103), ORIGIN, web, bevel=0.007)
    for side in (-1, 1):
        for i in range(5):
            x = -0.38 + i * 0.17
            tilt = -1 if i % 2 else 1
            outline = [(x, -0.038 * tilt), (x + 0.047, -0.038 * tilt),
                       (x + 0.122, 0.038 * tilt), (x + 0.079, 0.038 * tilt)]
            prism("diagonal cast gusset", outline, side * 0.048, side * 0.068, gusset, bevel=0.005)
        for x in (-0.394, 0.381):
            stud("anchor bolt", (x, 0, side * 0.060), 0.022, 0.020, bolt, segments=6)


def cabin_floor(size, finish):
    bottom = -SLOTS["cabin"]["size"][1] / 2
    block("mounting floor", size, (0, bottom + size[1] / 2, 0), finish, bevel=0.024)


def kite():
    frame = material("Satin aluminum frame", "#bdccd2", 0.35, 0.29)
    sail = material("Lilac coated canvas", "#a48bd0", 0.76, 0)
    trim = material("Dark violet webbing", "#5a4479", 0.69, 0)
    seat = material("Cognac cushion", "#a65b49", 0.71, 0)
    base = material("Cage mount", "#3b4c63", 0.47, 0.25)
    cabin_floor((0.71, 0.085, 0.705), base)
    # Tapered cross-sections give the canopy a distinct flying-wing outline.
    stations = [(-0.355, 0.132, 0.209), (-0.261, 0.211, 0.302),
                (-0.068, 0.259, 0.352), (0.117, 0.225, 0.338), (0.343, 0.139, 0.281)]
    points = []
    for x, y, width in stations:
        points.extend([(x, y - 0.038, -width), (x, y + 0.010, -width * 0.44),
                       (x, y + 0.010, width * 0.44), (x, y - 0.038, width),
                       (x, y - 0.066, width * 0.97), (x, y - 0.021, width * 0.44),
                       (x, y - 0.021, -width * 0.44), (x, y - 0.066, -width * 0.97)])
    faces = [list(reversed(range(8))), list(range(len(points) - 8, len(points)))]
    for i in range(len(stations) - 1):
        faces.extend((i * 8 + j, i * 8 + (j + 1) % 8,
                      (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j) for j in range(8))
    mesh("lofted kite canopy", points, faces, sail, bevel=0.008)
    for side in (-1, 1):
        tube("canopy edge binding", [(x, y - 0.047, side * width * 0.99)
                                      for x, y, width in stations], 0.012, trim)
        tube("rear frame bow", [(-0.269, -0.216, side * 0.292), (-0.285, -0.01, side * 0.275),
                                (-0.211, 0.183, side * 0.251)], 0.027, frame)
        tube("slant front frame", [(0.235, -0.221, side * 0.304), (0.305, -0.069, side * 0.294),
                                    (0.244, 0.148, side * 0.251)], 0.023, frame)
    block("cushion", (0.278, 0.079, 0.32), (-0.101, -0.172, 0), seat, bevel=0.028)
    block("backrest", (0.089, 0.206, 0.31), (-0.219, -0.056, 0), seat, bevel=0.027, angle=0.19)
    block("cast dash", (0.153, 0.095, 0.41), (0.208, -0.046, 0), base, bevel=0.029, angle=-0.16)


def periscope():
    shell = material("Cream safety enamel", "#e7d4ad", 0.36, 0.16)
    moss = material("Avocado enamel", "#738d55", 0.37, 0.22)
    glass = material("Smoked blue glass", "#29495a", 0.18, 0.20)
    bezel = material("Orange optical frame", "#ef9358", 0.30, 0.22)
    lens = material("Aqua scanner glass", "#9ee8d7", 0.22, 0.15, 0.22)
    cabin_floor((0.726, 0.103, 0.726), moss)
    outline = [(-0.355, -0.209), (-0.343, 0.068), (-0.274, 0.152),
               (0.114, 0.133), (0.339, 0.012), (0.369, -0.096), (0.314, -0.207)]
    prism("armored pod", outline, -0.331, 0.331, shell, bevel=0.049)
    side_window = [(-0.224, -0.060), (-0.242, 0.071), (0.092, 0.079),
                   (0.251, 0.020), (0.274, -0.055), (0.106, -0.096)]
    for side in (-1, 1):
        prism("swept glass belt", side_window, side * 0.318, side * 0.355, glass, bevel=0.017)
        block("side guard", (0.327, 0.076, 0.069), (-0.07, -0.133, side * 0.327), moss, bevel=0.018)
    block("scanner turret pedestal", (0.218, 0.083, 0.352), (-0.055, 0.147, 0), moss, bevel=0.033)
    block("periscope housing", (0.263, 0.103, 0.401), (-0.048, 0.221, 0), shell, bevel=0.034)
    block("optical mask", (0.047, 0.068, 0.271), (0.074, 0.221, 0), bezel, bevel=0.016)
    block("panoramic optic", (0.034, 0.040, 0.188), (0.092, 0.222, 0), lens, bevel=0.012)


def owl():
    bark = material("Oxide brown enamel", "#785369", 0.38, 0.19)
    mask = material("Apricot ceramic", "#efa877", 0.33, 0.12)
    rubber_seal = material("Indigo optic seal", "#393750", 0.61, 0)
    glass = material("Petrol optic glass", "#496781", 0.19, 0.30)
    amber = material("Saffron ceramic", "#edbc56", 0.39, 0.11)
    cabin_floor((0.67, 0.125, 0.69), rubber_seal)
    hood = [(-0.347, -0.161), (-0.361, 0.046), (-0.267, 0.191), (-0.078, 0.246),
            (0.148, 0.211), (0.263, 0.098), (0.311, -0.119), (0.221, -0.183)]
    prism("sculpted lookout hood", hood, -0.327, 0.327, bark, bevel=0.055)
    face = [(-0.346, 0.106), (-0.261, 0.185), (-0.123, 0.176), (0, 0.115),
            (0.123, 0.176), (0.261, 0.185), (0.346, 0.106), (0.293, -0.049),
            (0.140, -0.097), (0, -0.081), (-0.140, -0.097), (-0.293, -0.049)]
    prism("owl face casting", face, 0.176, 0.322, mask, axis="x", bevel=0.029)
    for side in (-1, 1):
        stud("binocular seal", (0.308, 0.065, side * 0.184), 0.107, 0.071, rubber_seal, axis="x", segments=20)
        stud("binocular glass", (0.347, 0.065, side * 0.184), 0.069, 0.045, glass, axis="x", segments=20)
        block("rear feather plate", (0.172, 0.090, 0.086), (-0.237, -0.014, side * 0.312),
              mask, bevel=0.019, angle=0.44)
    bill = [(-0.047, 0.037), (0.047, 0.037), (0.023, -0.055), (0, -0.082), (-0.023, -0.055)]
    prism("beak finial", bill, 0.302, 0.373, amber, axis="x", bevel=0.010)


def chassis_foot(slot, finish, end_inset=0):
    length, height, width = SLOTS[slot]["size"]
    wheel = SLOTS["wheels"]
    shoulder_base = wheel["radius"] * 2 - CONTRACT["chassis"]["center"][1] + 0.005
    shoulder_height = height / 2 - shoulder_base
    sill_height = height - shoulder_height
    sill_width = 2 * abs(wheel["anchors"][0][2]) - wheel["width"] - 0.020
    collar = material("Graphite coupling", "#263345", 0.41, 0.16)
    depth = 0.042
    direction = 1 if slot == "body" else -1
    x = direction * (depth - length) / 2
    block("coupling shoulder", (depth, shoulder_height, width),
          (x, height / 2 - shoulder_height / 2, 0), collar)
    block("coupling sill", (depth, sill_height, sill_width),
          (x, -height / 2 + sill_height / 2, 0), collar)
    span = length - depth + 0.015 - end_inset
    block("low undertray", (span, sill_height + 0.068, sill_width - 0.012),
          (direction * ((length - span) / 2 - end_inset), (-height + sill_height + 0.068) / 2, 0),
          finish, bevel=min(0.047, span / 5))


def switchback():
    base = material("Blue graphite undertray", "#344452", 0.51, 0.22)
    mint = material("Mint rally enamel", "#57a995", 0.31, 0.16)
    cream = material("Ivory rally enamel", "#eadfbc", 0.32, 0.14)
    orange = material("Burnt orange stripe", "#ea8852", 0.41, 0.18)
    alloy = material("Sill hardware", "#839ca8", 0.43, 0.30)
    chassis_foot("body", base)
    outline = [(-0.541, 0.029), (-0.540, 0.275), (-0.501, 0.318),
               (0.057, 0.318), (0.230, 0.263), (0.517, 0.242), (0.554, 0.189),
               (0.541, 0.087), (0.359, 0.037), (0.133, 0.053), (-0.126, 0.050)]
    prism("swept rally fender", outline, -0.430, 0.430, mint, bevel=0.034)
    top = [(-0.526, 0.263), (-0.491, 0.321), (0.064, 0.321), (0.229, 0.272),
           (0.515, 0.244), (0.523, 0.203), (0.201, 0.231), (0.035, 0.281), (-0.508, 0.278)]
    prism("swept ivory shoulder", top, -0.431, 0.431, cream, bevel=0.019)
    for side in (-1, 1):
        stripe = [(-0.496, 0.170), (-0.211, 0.159), (0.145, 0.082), (0.349, 0.074),
                  (0.424, 0.094), (0.398, 0.120), (0.149, 0.124), (-0.190, 0.212), (-0.475, 0.214)]
        prism("swept rally inlay", stripe, side * 0.421, side * 0.444, orange, bevel=0.009)
        block("boarding staple", (0.285, 0.080, 0.122), (-0.182, -0.091, side * 0.361),
              alloy, bevel=0.021)


def kiln():
    slate = material("Pottery sled", "#424258", 0.56, 0.16)
    clay = material("Burnt clay glaze", "#bd624c", 0.40, 0.10)
    cream = material("Ivory heat shield", "#efdab0", 0.32, 0.12)
    bronze = material("Bronze fin accents", "#dfa269", 0.39, 0.33)
    chassis_foot("body", slate)
    block("cast ceramic deck", (1.064, 0.251, 0.760), (-0.010, 0.196, 0),
          cream, bevel=0.055)
    block("front keystone", (0.210, 0.177, 0.807), (0.449, 0.153, 0),
          clay, bevel=0.049)
    for side in (-1, 1):
        block("kiln wall", (0.838, 0.214, 0.127), (-0.101, 0.162, side * 0.370),
              clay, bevel=0.036)
        for i in range(6):
            x = -0.431 + i * 0.126
            ridge = [(x - 0.044, 0.099), (x + 0.016, 0.071),
                     (x + 0.047, 0.101), (x + 0.038, 0.235), (x - 0.021, 0.248)]
            prism("ribbed heat shield", ridge, side * 0.412, side * 0.449,
                  cream if i % 3 == 0 else bronze, bevel=0.014)


def foldline():
    frame = material("Amethyst underframe", "#433b56", 0.52, 0.21)
    violet = material("Plum anodized hull", "#8268aa", 0.31, 0.28)
    hot = material("Vermilion fold plates", "#d77975", 0.34, 0.25)
    pink = material("Pale aluminum trim", "#e7b5af", 0.39, 0.29)
    chassis_foot("body", frame)
    stations = [(-0.539, 0.309, 0.403), (-0.399, 0.321, 0.442), (0.025, 0.322, 0.423),
                (0.271, 0.274, 0.434), (0.518, 0.219, 0.364), (0.551, 0.146, 0.293)]
    points = []
    for x, y, width in stations:
        points.extend([(x, y, -width * 0.74), (x, y, width * 0.74),
                       (x, y - 0.104, width), (x, 0.094, width * 0.79),
                       (x, 0.069, -width * 0.79), (x, y - 0.104, -width)])
    faces = [list(reversed(range(6))), list(range(len(points) - 6, len(points)))]
    for i in range(len(stations) - 1):
        faces.extend((i * 6 + j, i * 6 + (j + 1) % 6,
                      (i + 1) * 6 + (j + 1) % 6, (i + 1) * 6 + j) for j in range(6))
    mesh("folded canopy shell", points, faces, violet, bevel=0.009)
    for side in (-1, 1):
        plate = [(-0.405, 0.178), (-0.245, 0.235), (0.266, 0.205),
                 (0.443, 0.126), (0.381, 0.080), (-0.161, 0.089)]
        prism("folded flank", plate, side * 0.349, side * 0.439, hot, bevel=0.018)
        point = [(-0.344, 0.175), (-0.243, 0.211), (0.220, 0.188),
                 (0.312, 0.154), (-0.193, 0.153)]
        prism("edge highlight", point, side * 0.432, side * 0.448, pink, bevel=0.004)


def jukebox():
    base = material("Dark aubergine base", "#413044", 0.49, 0.20)
    cherry = material("Cherry lacquer", "#a94c5b", 0.29, 0.15)
    cream = material("Ivory radio trim", "#e7d2a3", 0.35, 0.12)
    cloth = material("Woven mauve grille", "#60465a", 0.83, 0)
    brass = material("Champagne tuner", "#edbc74", 0.31, 0.32)
    chassis_foot("rear", base)
    block("rounded radio body", (0.260, 0.283, 0.830), (-0.002, 0.168, 0), cherry, bevel=0.071)
    block("face trim", (0.105, 0.242, 0.722), (-0.099, 0.143, 0), cream, bevel=0.044)
    block("speaker grille", (0.040, 0.186, 0.402), (-0.138, 0.141, -0.132), cloth, bevel=0.016)
    for y, width in ((0.091, 0.299), (0.132, 0.346), (0.173, 0.328), (0.214, 0.246)):
        block("swept grille slat", (0.025, 0.016, width), (-0.149, y, -0.143), brass, bevel=0.006)
    stud("tuning dial", (-0.135, 0.161, 0.210), 0.074, 0.052, cherry, axis="x", segments=24)
    stud("tuning center", (-0.146, 0.161, 0.210), 0.047, 0.033, brass, axis="x", segments=12)
    block("dial pointer", (0.012, 0.020, 0.037), (-0.155, 0.161, 0.224), cloth, bevel=0.004)


def spool():
    frame = material("Slate reel frame", "#395065", 0.45, 0.31)
    reel = material("Sea blue reel alloy", "#4d8394", 0.34, 0.36)
    wire = material("Copper cable jacket", "#df8a51", 0.46, 0.18)
    chrome = material("Pewter spindle", "#bccbd1", 0.31, 0.38)
    chassis_foot("rear", frame, end_inset=0.084)
    back = -SLOTS["rear"]["size"][0] / 2
    block("reel impact rail", (0.134, 0.100, 0.695), (back + 0.067, -0.143, 0),
          frame, bevel=0.038)
    block("reel mount", (0.211, 0.284, 0.800), (0.015, 0.169, 0), frame, bevel=0.062)
    for side in (-1, 1):
        guard = [(0.188, 0.103), (0.239, 0.211), (0.355, 0.252),
                 (0.402, 0.194), (0.376, 0.101), (0.277, 0.069)]
        prism("swept reel bracket", [(side * z, y) for z, y in guard], -0.14, 0.047, reel,
              axis="x", bevel=0.036)
    y = 0.132
    stud("reel drum", (-0.024, y, 0), 0.123, 0.210, reel, axis="x", segments=24)
    centers = []
    for step in range(73):
        angle = math.tau * step / 24
        z, offset_y = polar(0.137, angle)
        centers.append((0.027 - 0.00194 * step, y + offset_y, z))
    tube("wound cable", centers, 0.023, wire, segments=8)
    revolve("outer spool flange", [(0.136, -0.150), (0.157, -0.150), (0.169, -0.136),
                                    (0.164, -0.110), (0.144, -0.108)], reel, (0, y, 0),
            axis="x", segments=28, closed=True)
    for i in range(3):
        angle = math.tau * i / 3
        arm = [(z, y + h) for z, h in [polar(r, angle + a) for r, a in
               ((0.039, -0.4), (0.141, -0.14), (0.147, 0.19), (0.047, 0.50))]]
        prism("cast spool spider", arm, -0.153, -0.119, reel, axis="x", bevel=0.009)
    stud("reel spindle", (-0.136, y, 0), 0.053, 0.050, chrome, axis="x", segments=10)


def signal():
    base = material("Petrol equipment base", "#2f4450", 0.46, 0.20)
    green = material("Deep jade enamel", "#387667", 0.37, 0.18)
    pale = material("Enamel lamp cage", "#d9d4a3", 0.34, 0.18)
    seal = material("Graphite lamp seal", "#454355", 0.57, 0.05)
    violet = material("Violet signal lens", "#c48bc8", 0.25, 0.10, 0.31)
    amber = material("Amber signal lens", "#f4b35b", 0.24, 0.12, 0.37)
    ice = material("Aqua signal lens", "#8ce0d4", 0.23, 0.10, 0.32)
    chassis_foot("rear", base)
    block("lamp rail housing", (0.245, 0.231, 0.804), (-0.003, 0.143, 0), green, bevel=0.047)
    for z, y, tall, finish in ((-0.243, 0.112, 0.191, violet), (0, 0.153, 0.245, amber),
                                (0.243, 0.129, 0.218, ice)):
        guard = [(z - 0.102, y - tall / 2), (z + 0.069, y - tall / 2), (z + 0.102, y - tall * 0.27),
                 (z + 0.102, y + tall * 0.29), (z + 0.058, y + tall / 2),
                 (z - 0.073, y + tall / 2), (z - 0.102, y + tall * 0.24)]
        prism("sculpted lantern cup", guard, -0.141, -0.061, pale, axis="x", bevel=0.018)
        block("lens seal", (0.054, tall * 0.76, 0.150), (-0.128, y, z), seal, bevel=0.021)
        block("fluted lens", (0.038, tall * 0.58, 0.118), (-0.143, y, z), finish, bevel=0.016)
    block("end protection rail", (0.106, 0.076, 0.651), (-0.094, -0.064, 0), green, bevel=0.024)


DESIGNS = {
    "wheels": {"wheels-clockwork": clockwork, "wheels-reef": reef, "wheels-icebreaker": icebreaker},
    "forks": {"forks-circuit": circuit, "forks-kingfisher": kingfisher, "forks-truss": truss},
    "cabin": {"cabin-kite": kite, "cabin-periscope": periscope, "cabin-owl": owl},
    "body": {"body-switchback": switchback, "body-kiln": kiln, "body-foldline": foldline},
    "rear": {"rear-jukebox": jukebox, "rear-spool": spool, "rear-signal": signal},
}


def finish_data(finish):
    def hex_color(rgba):
        linear = [max(0, min(1, channel)) for channel in rgba[:3]]
        srgb = [channel * 12.92 if channel <= 0.0031308 else 1.055 * channel ** (1 / 2.4) - 0.055
                for channel in linear]
        return "#" + "".join(f"{round(channel * 255):02x}" for channel in srgb)

    inputs = finish.node_tree.nodes.get("Principled BSDF").inputs
    data = {"color": hex_color(inputs["Base Color"].default_value), "roughness": round(inputs["Roughness"].default_value, 3),
            "metalness": round(inputs["Metallic"].default_value, 3)}
    if inputs["Emission Strength"].default_value:
        data.update(emissive=hex_color(inputs["Emission Color"].default_value),
                    emissiveIntensity=round(inputs["Emission Strength"].default_value, 3))
    return data


def rounded(point, digits):
    return tuple(round(value, digits) + 0 for value in point)


def bake():
    """Export evaluated Blender triangles in game axes, grouped by material."""
    graph = bpy.context.evaluated_depsgraph_get()
    batches = {}
    slabs = []
    for obj in collection.objects:
        finish = obj.data.materials[0]
        evaluated = obj.evaluated_get(graph)
        data = evaluated.to_mesh()
        try:
            points = [rounded(game_axes(evaluated.matrix_world @ vertex.co), 6) for vertex in data.vertices]
            if obj.get("contact_slab"):
                low = [min(values) for values in zip(*points)]
                high = [max(values) for values in zip(*points)]
                if set(points) != set(product(*zip(low, high))):
                    raise ValueError(f"{obj.name} must remain a flat box")
                slabs.append({"id": obj.name, **finish_data(finish),
                              "size": rounded([b - a for a, b in zip(low, high)], 6),
                              "position": rounded([(a + b) / 2 for a, b in zip(low, high)], 6)})
                continue
            key = "tire" if obj.name == "tire" else finish.name
            if key not in batches:
                batches[key] = ({"id": key, **finish_data(finish), "positions": [],
                                 "normals": [], "indices": []}, {})
            batch, indices = batches[key]
            data.calc_loop_triangles()
            normal_matrix = evaluated.matrix_world.to_3x3().inverted_safe().transposed()
            for triangle in data.loop_triangles:
                for vertex, loop in zip(triangle.vertices, triangle.loops):
                    normal = rounded(game_axes((normal_matrix @ data.corner_normals[loop].vector).normalized()), 4)
                    point = points[vertex]
                    record = point + normal
                    if record not in indices:
                        indices[record] = len(indices)
                        batch["positions"].extend(point)
                        batch["normals"].extend(normal)
                    batch["indices"].append(indices[record])
        finally:
            evaluated.to_mesh_clear()
    return {"shells": [data for data, _ in batches.values()], "slabs": slabs}


def build_slot(slot, from_source):
    global collection
    variants = {}
    for asset_id, build in DESIGNS[slot].items():
        source = SOURCE / (asset_id + ".blend")
        if from_source:
            bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
            collection = bpy.data.collections[asset_id]
        else:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            bpy.context.preferences.filepaths.save_version = 0
            scene = bpy.context.scene
            scene.name = asset_id
            scene.unit_settings.system = "METRIC"
            collection = bpy.data.collections.new(asset_id)
            scene.collection.children.link(collection)
            build()
            for screen in bpy.data.screens:
                for area in screen.areas:
                    if area.type == "VIEW_3D":
                        area.spaces.active.region_3d.view_distance = 1.9
                        area.spaces.active.shading.color_type = "MATERIAL"
            bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
        data = bake()
        variants[asset_id] = data
        print(f"{asset_id}: {len(data['shells']) + len(data['slabs'])} meshes, "
              f"{sum(len(part['indices']) // 3 for part in data['shells']) + len(data['slabs']) * 12} triangles")
    (BAKED / (slot + ".json")).write_text(json.dumps(variants, separators=(",", ":")) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--slot", choices=DESIGNS)
    parser.add_argument("--from-source", action="store_true", help="Bake editable .blend files without rebuilding them")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    for directory in (SOURCE, BAKED):
        directory.mkdir(parents=True, exist_ok=True)
    for slot in (args.slot,) if args.slot else DESIGNS:
        build_slot(slot, args.from_source)


if __name__ == "__main__":
    main()
