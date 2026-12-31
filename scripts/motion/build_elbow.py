"""Left elbow through its range: soft muscles on moving bones, written for the web viewer.

Blender --background --factory-startup --python-exit-code 1 --python scripts/motion/build_elbow.py -- \
  [--angles -10,0,10] [--bodies biceps,brachialis] [--out DIR]
"""
import argparse, pickle, sys, time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from elbow_source import load_source, rotate, volume
from soft_muscle import Collider, SoftBody, closest_rotation, part_surfaces, solve

ROOT = Path(__file__).resolve().parents[2]
ANGLES = list(range(-10, 121, 10))
LAST = 110  # shown up to here: past it the brachialis, pressed by the biceps, does not come to rest; see docs/superpowers/reviews/2026-12-24-elbow-motion.md
STEP = 2.5  # degrees
# Heads that share a tendon move as one body; each head still shortens by its own amount.
BODIES = {
    "biceps": (("Long head of biceps brachii", "Short head of biceps brachii"), .0035),
    "brachialis": (("Brachialis muscle",), .0028),
    "brachioradialis": (("Brachioradialis muscle",), .003),
    "triceps": (("Long head of triceps brachii", "Lateral head of triceps brachii", "Medial head of triceps brachii"), .004),
    "anconeus": (("Anconeus muscle",), .0025),
}
PASSIVE = ("triceps", "anconeus")
# Stands off the elbow like a bowstring (Murray 2000: 7.7 cm lever); a sleeve would tie it to both bones.
LOOSE = ("brachioradialis",)
# Fixed to the bone all along its belly. Pulled from that whole area it would press flat against the humerus, so its pull starts
# at the top quarter and runs lengthwise. It also has to shorten harder, or its tendon goes slack and crumples in the crease.
# Thicker then, it pushes the brachioradialis aside; that one pulls a little harder to keep its distance from the elbow.
# Its lowest tenth is fixed so near the elbow that the belly could not draw up past it, and in deep flexion the tendon folded.
# That part stays on the bone, with loose tissue between it and the belly.
LENGTHWISE, HARDER = ("brachialis",), {"brachialis": 3.5, "brachioradialis": 1.5}


def merge(parts):
    """One mesh from several: vertices, triangles, tendon mask, ends and which part each vertex came from."""
    v, f, tendon, origin, insertion, group, n = [], [], [], [], [], [], 0
    for g, p in enumerate(parts):
        mask = np.zeros(len(p.v), bool)
        mask[p.faces[p.kind == "tendon"].ravel()] = True
        belly = np.zeros(len(p.v), bool)
        belly[p.faces[p.kind == "muscle"].ravel()] = True
        v.append(p.v), f.append(p.faces + n), tendon.append(mask & ~belly), group.append(np.full(len(p.v), g))
        origin.append(p.origin + n), insertion.append(p.insertion + n)
        n += len(p.v)
    return [np.concatenate(a) for a in (v, f, tendon, origin, insertion, group)]


def distal_taper(body):
    """Biceps: the last stretch before the distal tendon shortens least (Pappas 2002, cine MRI)."""
    share = np.ones(len(body.u))
    for g in np.unique(body.head):
        mine = (body.head == g) & (body.tendon < .5)
        low, high = np.percentile(body.nodes[body.tets].mean(1)[mine][:, 2], [2, 98])
        s = np.clip((body.nodes[body.tets].mean(1)[:, 2] - low) / (high - low) / .45, 0, 1)
        share = np.where(body.head == g, .2 + .8 * s * s * (3 - 2 * s), share)
    return share


def forearm_share(points, data):
    """0 above the elbow, 1 below it, easing over 60 mm along the forearm."""
    point = data["axis_point"]
    hand = np.mean([p.v.mean(0) for p in data["parts"] if p.layer == "bone" and "etacarpal" in p.english], 0)
    down = (hand - point) / np.linalg.norm(hand - point)
    w = np.clip((points - point) @ down / .06 + .5, 0, 1)
    return w * w * (3 - 2 * w)


def make_bodies(data, names):
    parts = data["parts"]
    by = {p.english: p for p in parts}
    bodies = []
    for name in names:
        members, cell = BODIES[name]
        v, f, tendon, origin, insertion, group = merge([by[m] for m in members])
        began = time.time()
        hold = np.clip(2 * np.abs(2 * forearm_share(v, data) - 1) - 1, 0, 1)  # free where it crosses the joint
        start, loose = None, ()
        if name in LENGTHWISE:
            height = v[origin][:, 2]
            start, loose = origin[height >= np.quantile(height, .75)], origin[height < np.quantile(height, .1)]
        body = SoftBody(v, f, tendon, origin, insertion, cell, name=name, group=group, start=start, loose=loose,
                        hold=None if name in LOOSE else hold)
        if name == "biceps":
            share = distal_taper(body)
            body.taper = lambda _: share
        body.members = [by[m] for m in members]
        print("BODY", name, "nodes", len(body.nodes), "tets", len(body.tets), "tendon", round(tendon.mean(), 2),
              "lattice volume", round(body.volume(body.nodes) / volume(v, f), 3), round(time.time() - began, 1), "s", flush=True)
        bodies.append(body)
    return bodies


def main():
    options = argparse.ArgumentParser()
    options.add_argument("--angles", default=",".join(map(str, ANGLES)))
    options.add_argument("--bodies", default=",".join(BODIES))
    options.add_argument("--out", default=str(ROOT / ".data/motion/poses"))
    options.add_argument("--resume", default="")
    options.add_argument("--step", type=float, default=STEP)
    options.add_argument("--settle", type=int, default=48)
    options.add_argument("--limit", type=int, default=3000)
    options.add_argument("--tolerance", type=float, default=1e-4)
    options.add_argument("--pull", type=float, default=.10)
    o = options.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    data = load_source()
    point, axis = data["axis_point"], data["axis_dir"]
    angles = [int(a) for a in o.angles.split(",")]
    bodies = make_bodies(data, o.bodies.split(","))
    bones = [(p, Collider(p.v, p.faces, p.english)) for p in data["parts"]
             if p.layer == "bone" and p.english in ("Humerus", "Radius", "Ulna", "Scapula")]
    out = Path(o.out)
    out.mkdir(parents=True, exist_ok=True)
    rest = [b.nodes.copy() for b in bodies]
    # What lies past the elbow sets out with the forearm, or the bones would sweep through it.
    ease = [forearm_share(b.nodes, data)[:, None] for b in bodies]

    def move(before, angle, **limits):
        for b, w in zip(bodies, ease):
            b.x = b.x + w * (rotate(b.x, point, axis, angle - before) - b.x)
        for b in bodies:
            b.home = b.rest + forearm_share(b.rest, data)[:, None] * (rotate(b.rest, point, axis, angle) - b.rest)
        for part, bone in bones:
            if part.moves:
                bone.x = rotate(bone.rest, point, axis, angle)
        place = (lambda x: x, lambda x: rotate(x, point, axis, angle))
        # In a curl the flexors pull, easing in from the source pose; the triceps and anconeus are only stretched.
        effort = np.clip(angle / 60, 0, 1)
        effort = o.pull * effort * effort * (3 - 2 * effort)
        return solve(bodies, [place] * len(bodies), [b for _, b in bones],
                     tension=[1 - effort * (b.name not in PASSIVE) * HARDER.get(b.name, 1) for b in bodies],
                     log=(lambda n, move, deep: print(f"   {n}: {move * 1000:.3f} mm", flush=True)) if limits["max_iterations"] == o.limit else None, **limits)

    def settle(angle, before):
        start = time.time()
        # Small steps on the way: in one jump a closing joint would trap tissue that should slide out.
        way = np.linspace(before, angle, max(1, round(abs(angle - before) / o.step)) + 1)
        for a, b in zip(way[:-2], way[1:-1]):
            move(a, b, max_iterations=o.settle)
        report = move(way[-2], angle, max_iterations=o.limit, tolerance=o.tolerance)
        ratios = [round(b.volume() / b.volume(b.nodes), 3) for b in bodies]
        loose = [round(1000 * float(np.linalg.norm(b.surface() - b.goal, axis=1)[b.held_vertices].max()), 2) for b in bodies]
        turned = [int((np.linalg.det(b.deform()) < 0).sum()) for b in bodies]
        print("POSE", angle, report, "volume", ratios, "inside out", turned, "off bone mm", loose, round(time.time() - start, 1), "s", flush=True)
        skins, worst = part_surfaces(bodies, [b for _, b in bones])
        print("   overlap mm", {f"{a} in {b}": (round(w * 1000, 2), n) for (a, b), (w, n) in worst.items() if w > .0003}, flush=True)
        (out / f"{angle}.pickle").write_bytes(pickle.dumps(dict(
            angle=angle, report=vars(report), nodes={b.name: b.x for b in bodies},
            surface=skins, overlap=worst, stretch={b.name: b.stretch() for b in bodies})))
        return report

    settled = {}
    for way in (sorted(a for a in angles if a >= 0), sorted((a for a in angles if a < 0), reverse=True)):
        for b, x in zip(bodies, rest):
            b.x = x.copy()
            b.turn = np.tile([1., 0, 0, 0], (len(b.tets), 1))
        before = 0
        if o.resume and way:                              # carry on from a pose settled earlier
            before, way = way[0], way[1:]
            nodes = pickle.loads((Path(o.resume) / f"{before}.pickle").read_bytes())["nodes"]
            for b in bodies:
                b.x = nodes[b.name].copy()
                b.turn = closest_rotation(b.deform(), b.turn, rounds=60)
        for angle in way:
            settled[angle] = settle(angle, before)
            before = angle
    stuck = [a for a, r in settled.items() if not r.converged]
    assert not stuck, f"did not settle at {stuck}"


if __name__ == "__main__":
    main()
