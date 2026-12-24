"""Left elbow: meshes, attachments and hinge axis from the pinned Z-Anatomy file. Never writes to it.

Blender --background --factory-startup --disable-autoexec .data/z-anatomy/Startup.blend \
  --python-exit-code 1 --python scripts/motion/elbow_source.py -- [--check]
"""
import hashlib, json, math, pickle, sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / ".data/motion/elbow-source.pickle"
FLEXORS = ("Long head of biceps brachii", "Short head of biceps brachii", "Brachialis muscle", "Brachioradialis muscle")
EXTENSORS = ("Long head of triceps brachii", "Lateral head of triceps brachii", "Medial head of triceps brachii", "Anconeus muscle")
# Muscle -> (origin patch, insertion patch). The source files the short head's left origin on the right side.
PATCHES = {
    "Long head of biceps brachii": ("Long head of biceps brachii.ol", "Biceps brachii muscle.el"),
    "Short head of biceps brachii": ("Short head of biceps brachii.ol", "Biceps brachii muscle.el"),
    "Brachialis muscle": ("Brachialis muscle.ol", "Brachialis muscle.el"),
    "Brachioradialis muscle": ("Brachioradialis muscle.ol", "Brachioradialis muscle.el"),
    "Long head of triceps brachii": ("Long head of triceps brachii.ol", "Triceps brachii muscle.el"),
    "Lateral head of triceps brachii": ("Lateral head of triceps brachii.ol", "Triceps brachii muscle.el"),
    "Medial head of triceps brachii": ("Medial head of triceps brachii.ol", "Triceps brachii muscle.el"),
    "Anconeus muscle": ("Anconeus muscle.ol", "Anconeus muscle.el"),
}
MIRRORED = {"Short head of biceps brachii.ol"}
# Its mesh ends in the tendon it shares with the long head, 53 mm short of the bone.
SHARED_TENDON = ("Short head of biceps brachii",)
TOUCH = .004  # a muscle vertex this close to a patch is attached


@dataclass
class Part:
    id: str
    english: str
    layer: str
    v: np.ndarray
    faces: np.ndarray      # triangles, wound outwards
    kind: np.ndarray       # tissue per triangle
    origin: np.ndarray     # vertices held by the still side
    insertion: np.ndarray  # vertices held by the forearm
    moves: bool


def rotation(axis, degrees):
    x, y, z = axis
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    a = math.radians(degrees)
    return np.eye(3) + math.sin(a) * k + (1 - math.cos(a)) * k @ k


def rotate(points, axis_point, axis_dir, degrees):
    return (points - axis_point) @ rotation(axis_dir, degrees).T + axis_point


def volume(v, faces):
    a, b, c = (v[faces[:, i]] - v.mean(0) for i in range(3))
    return float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6)


def tree(v, faces):
    return BVHTree.FromPolygons([Vector(p) for p in v], [tuple(map(int, f)) for f in faces])


def signed_distance(points, bvh):
    """Metres outside (+) or inside (-) an outward-wound surface."""
    out = np.empty(len(points))
    for i, p in enumerate(points):
        at, normal, _, d = bvh.find_nearest(p)
        out[i] = d if (Vector(p) - at).dot(normal) >= 0 else -d
    return out


def simplex_search(f, x, step, rounds=170):
    X = [np.array(x, float)] + [np.array(x, float) + step * e for e in np.eye(len(x))]
    Y = [f(q) for q in X]
    for _ in range(rounds):
        order = np.argsort(Y)
        X, Y = [X[i] for i in order], [Y[i] for i in order]
        c = np.mean(X[:-1], 0)
        r = 2 * c - X[-1]
        yr = f(r)
        if yr < Y[0]:
            e = 3 * c - 2 * X[-1]
            ye = f(e)
            X[-1], Y[-1] = (e, ye) if ye < yr else (r, yr)
        elif yr < Y[-2]:
            X[-1], Y[-1] = r, yr
        else:
            k = (c + X[-1]) / 2
            yk = f(k)
            if yk < Y[-1]:
                X[-1], Y[-1] = k, yk
            else:
                X = [X[0]] + [(X[0] + q) / 2 for q in X[1:]]
                Y = [Y[0]] + [f(q) for q in X[1:]]
    return X[0], Y[0]


def find_axis(humerus, ulna, radius):
    """The hinge that keeps the joint gap most even from -10 to 120 degrees past the source pose."""
    still = tree(humerus.v, humerus.faces)
    def facing(bone, reach):
        p = np.r_[bone.v, bone.v[bone.faces].mean(1)]
        return p[np.abs(signed_distance(p, still)) < reach]
    q = np.r_[facing(ulna, .005), facing(radius, .006)]
    gap = signed_distance(q, still)
    x0, x1 = q[:, 0].min(), q[:, 0].max()
    def line(p):
        a, b = np.array([x0, p[0], p[1]]), np.array([x1, p[2], p[3]])
        return a, (b - a) / np.linalg.norm(b - a)
    def cost(p):
        a, d = line(p)
        total = 0
        for t in (-10, 25, 50, 75, 100, 120):
            g = signed_distance(rotate(q, a, d * turn, t), still)
            total += np.mean((g - gap) ** 2) + 4 * np.mean(np.minimum(g, 0) ** 2)
        return total * 1e6
    best = None
    for turn in (1, -1):
        p, y = simplex_search(cost, [.03, 1.10, .03, 1.10], .006)
        if best is None or y < best[0]:
            best = (y, p, turn)
    a, d = line(best[1])
    return a + d * (x1 - x0) / 2, d * best[2]


def extract():
    import bpy
    sys.path.insert(0, str(ROOT / "scripts"))
    from z_anatomy_surfaces import classify_surface
    known = {s["id"]: s for s in json.loads((ROOT / "public/anatomy/3d/manifest.json").read_text())["structures"]}

    def world(o):
        v = np.empty(len(o.data.vertices) * 3)
        o.data.vertices.foreach_get("co", v)
        m = np.array(o.matrix_world)
        return v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]

    def part(name, layer):
        o = bpy.data.objects[name + ".l"]
        ident = "za-" + hashlib.sha256(o.name.encode()).hexdigest()[:12]
        assert known[ident]["english"] == name and known[ident]["side"] == "left", name
        v = world(o)
        o.data.calc_loop_triangles()
        tris = o.data.loop_triangles
        faces = np.array([t.vertices for t in tris])
        slots = [classify_surface(s.material.name if s.material else "", layer) for s in o.material_slots]
        kind = np.array([slots[t.material_index] if t.material_index < len(slots) else layer for t in tris])
        if volume(v, faces) < 0:  # the left side is a mirrored copy
            faces = faces[:, ::-1]
        none = np.zeros(0, int)
        return Part(ident, name, layer, v, faces, kind, none, none, False)

    hand = [s["english"] for s in known.values() if s["layer"] == "bone" and s["side"] == "left"
            and "upper" in s["areas"] and any(w in s["english"].lower() for w in
            ("metacarpal", "of hand", "scaphoid", "lunate", "triquetrum", "pisiform", "trapezium", "trapezoid", "capitate", "hamate"))]
    bones = {n: part(n, "bone") for n in ["Humerus", "Scapula", "Clavicle", "Radius", "Ulna", *sorted(hand)]}
    for name, bone in bones.items():
        bone.moves = name not in ("Humerus", "Scapula", "Clavicle")
    muscles = []
    for name, patches in PATCHES.items():
        m = part(name, "muscle")
        ends = []
        for patch in patches:
            p = world(bpy.data.objects[patch]) * ([-1, 1, 1] if patch in MIRRORED else 1)
            d = np.array([np.linalg.norm(p - x, axis=1).min() for x in m.v])
            ends.append(np.flatnonzero(d < TOUCH))
            print("PATCH", name, patch, "nearest mm", round(d.min() * 1000, 1), "vertices", len(ends[-1]), flush=True)
        m.origin = ends[0]
        m.insertion = np.zeros(0, int) if name in SHARED_TENDON else np.setdiff1d(ends[1], ends[0])
        muscles.append(m)
    point, direction = find_axis(bones["Humerus"], bones["Ulna"], bones["Radius"])
    data = dict(parts=muscles + list(bones.values()), axis_point=point, axis_dir=direction)
    SOURCE.parent.mkdir(parents=True, exist_ok=True)
    SOURCE.write_bytes(pickle.dumps(data))
    return data


def load_source(path=SOURCE):
    sys.modules["elbow_source"] = sys.modules[__name__]
    return pickle.loads(Path(path).read_bytes())


def check(data):
    parts, point, axis = data["parts"], data["axis_point"], data["axis_dir"]
    by = {p.english: p for p in parts}
    assert set(FLEXORS + EXTENSORS) == {p.english for p in parts if p.layer == "muscle"}
    bones = [p for p in parts if p.layer == "bone"]
    trees = [tree(b.v, b.faces) for b in bones]
    assert sum(b.moves for b in bones) == 29, "radius, ulna, 8 carpals, 5 metacarpals, 14 phalanges"
    for m in parts:
        assert volume(m.v, m.faces) > 0, m.english
        if m.layer != "muscle":
            continue
        for end, held in (("origin", m.origin), ("insertion", m.insertion)):
            if end == "insertion" and m.english in SHARED_TENDON:
                partner = by["Long head of " + m.english.split(" of ")[1]]
                gap = np.abs(signed_distance(m.v, tree(partner.v, partner.faces))).min()
                assert gap < .002, (m.english, "does not reach the shared tendon", gap)
                continue
            assert len(held) >= 3, (m.english, end)
            gap = np.median([min(t.find_nearest(p)[3] for t in trees) for p in m.v[held]])
            print("ATTACHED", m.english, end, len(held), "median mm from bone", round(gap * 1000, 2))
            assert gap <= .003, (m.english, end, gap)
    hand = by["Lunate bone"].v.mean(0)
    assert rotate(hand[None], point, axis, 30)[0, 1] < hand[1], "flexion must bring the hand forward (-y)"
    humerus = tree(by["Humerus"].v, by["Humerus"].faces)
    forearm = np.r_[by["Ulna"].v, by["Radius"].v]
    forearm = forearm[np.linalg.norm(forearm - point, axis=1) < .06]
    for degrees in range(-10, 121, 10):
        depth = -signed_distance(rotate(forearm, point, axis, degrees), humerus).min()
        print("JOINT", degrees, "deepest overlap mm", round(max(depth, 0) * 1000, 2))
        assert depth <= .001, degrees
    print("AXIS point", np.round(point, 4), "direction", np.round(axis, 3))
    print("CHECKED", len(parts), "parts")


if __name__ == "__main__":
    sys.modules["elbow_source"] = sys.modules[__name__]
    Part.__module__ = "elbow_source"
    if "--check" in sys.argv:
        check(load_source())
    else:
        check(extract())
