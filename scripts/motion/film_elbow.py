"""Slow film and contact sheet of the exported elbow, for looking at before any of it goes on the site.

Blender --background --factory-startup --python-exit-code 1 --python scripts/motion/film_elbow.py -- VIEW FIRST LAST OUTDIR
VIEW is front, outer or back. Frames 0-239 are one cycle at 30 per second; several runs can share the frames.
"""
import json, math, os, sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
ASSET = Path(os.environ.get("ELBOW_ASSET", ROOT / "public/anatomy/3d/motion"))
FRAMES = 240
VIEWS = {"front": (-.35, .1, 1.2), "outer": (1.2, .1, .35), "back": (.55, .12, -1.1)}
info = json.loads((ASSET / "elbow-left.json").read_text())
blob = (ASSET / "elbow-left.bin").read_bytes()
angles, quantum = info["angles"], info["quantum"]
point, axis = np.array(info["axis"]["point"]), np.array(info["axis"]["dir"])


def read(at, kind, count):
    return np.frombuffer(blob, kind, count, at)


def turn(p, degrees):
    a, v = math.radians(degrees), p - point
    return point + v * math.cos(a) + np.cross(axis, v) * math.sin(a) + np.outer(v @ axis, axis) * (1 - math.cos(a))


def shape(part, angle):
    n, off = part["vertices"], part["offsets"]
    rest = read(off["rest"], "<i2", n * 3).reshape(-1, 3) * quantum
    if part["layer"] == "bone":
        return turn(rest, angle) if part["moves"] else rest
    share = read(off["weight"], "u1", n)[:, None] / 255
    d = read(off["deltas"], "<i2", n * 3 * len(angles)).reshape(len(angles), -1, 3)
    s = np.clip((angle - angles[0]) / (angles[-1] - angles[0]) * (len(angles) - 1), 0, len(angles) - 1)
    i = min(int(s), len(angles) - 2)
    t = s - i
    a, b, c, e = (d[min(max(k, 0), len(angles) - 1)].astype(float) for k in (i - 1, i, i + 1, i + 2))
    smooth = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t ** 2 + (3 * b - a - 3 * c + e) * t ** 3)
    return rest + share * (turn(rest, angle) - rest) + smooth * quantum


def main():
    view, first, last, out = sys.argv[sys.argv.index("--") + 1:]
    scene = bpy.context.scene
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)

    def paint(name, colour, rough):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*colour, 1)
        b.inputs["Roughness"].default_value = rough
        return m
    bone, tendon = paint("bone", (.72, .64, .5), .6), paint("tendon", (.84, .79, .68), .45)
    colour = {"flexor": paint("flexor", (.62, .12, .1), .42), "extensor": paint("extensor", (.12, .25, .5), .45)}
    moving = []
    for part in info["parts"]:
        tail = part["groups"][-1]
        f = read(part["offsets"]["index"], "<u2" if part["vertices"] < 65536 else "<u4", tail["start"] + tail["count"]).reshape(-1, 3)
        mesh = bpy.data.meshes.new(part["english"])
        mesh.from_pydata(shape(part, 0).tolist(), [], f.tolist())
        mesh.polygons.foreach_set("use_smooth", [True] * len(f))
        mesh.materials.append(bone if part["layer"] == "bone" else colour[part["role"]])
        mesh.materials.append(tendon)
        slot = np.zeros(len(f), int)
        for g in part["groups"]:
            slot[g["start"] // 3:(g["start"] + g["count"]) // 3] = g["kind"] != "muscle" and part["layer"] == "muscle"
        mesh.polygons.foreach_set("material_index", slot)
        scene.collection.objects.link(bpy.data.objects.new(part["english"], mesh))
        if part["moves"] or part["layer"] == "muscle":
            moving.append((part, mesh))
    aim = Vector((.24, 1.15, .1))
    def look(o):
        way = (o.location - aim).normalized()
        side = Vector((0, 1, 0)).cross(way).normalized()
        up = way.cross(side)
        o.matrix_world = Matrix([[side[i], up[i], way[i], o.location[i]] for i in range(3)] + [[0, 0, 0, 1]])
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.lens, camera.location = 54, aim + Vector(VIEWS[view])
    scene.collection.objects.link(camera)
    look(camera)
    scene.camera = camera
    for at, power in (((1.5, 2.2, 1.5), 30), ((-1, 1.4, 1.2), 14), ((.8, 2, -1.4), 24)):
        lamp = bpy.data.lights.new("lamp", "AREA")
        lamp.energy, lamp.size = power, 1
        o = bpy.data.objects.new("lamp", lamp)
        o.location = at
        scene.collection.objects.link(o)
        look(o)
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.16, .15, .14, 1)
    scene.world = world
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = 16
    scene.render.resolution_x, scene.render.resolution_y = 480, 620
    for frame in range(int(first), int(last) + 1):
        t = .5 - .5 * math.cos(2 * math.pi * frame / FRAMES)
        for part, mesh in moving:
            mesh.vertices.foreach_set("co", shape(part, angles[0] + (angles[-1] - angles[0]) * t).ravel())
            mesh.update()
        scene.render.filepath = f"{out}/{view}-{frame:03d}.png"
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
