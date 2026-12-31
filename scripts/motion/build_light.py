"""The muscles of a joint at the light level: each body on its own against the bones, with one setting for all.

.data/motion/blender.sh --python-exit-code 1 --python scripts/motion/build_light.py -- knee [--bodies a,b] [--sizes]
Every body is settled in a process of its own, five at a time. Leaves .data/motion/light/<joint>/<body>.pickle.
"""
import argparse, os, pickle, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_elbow import ANGLES as ELBOW_ANGLES, LAST
from elbow_source import Surface, load_source, rotation, volume
from joint_source import JOINTS, ROOT, load_joint
from knee_motion import ANGLES as KNEE_ANGLES, Knee, carry
from soft_muscle import ATTACH, Collider, SoftBody, part_surfaces, solve

LIGHT = ROOT / ".data/motion/light"
STEP, PULL = 2.5, .10
AT_ONCE = 5


def placements(joint, pieces, fine=False):
    """({degrees: {side: (turn, centre, shift)}} for the bones that move, the degrees that are stored)."""
    stored = KNEE_ANGLES if joint == "knee" else [a for a in ELBOW_ANGLES if a <= LAST]
    angles = sorted({*stored, *(np.arange(stored[0], stored[-1] + .1, STEP).tolist() if fine else [])})
    if joint == "knee":
        return {a: dict(moving=p["tibia"], patella=p["patella"]) for a, p in Knee(pieces).poses(angles).items()}, stored
    data = load_source()
    return {a: dict(moving=(rotation(data["axis_dir"], a), data["axis_point"], np.zeros(3))) for a in angles}, stored


def share_of(points, centre):
    """0 above the joint, 1 below it, easing over 60 mm."""
    w = np.clip((centre[2] - points[:, 2]) / .06 + .5, 0, 1)
    return w * w * (3 - 2 * w)


def join(members):
    """One mesh from several heads: vertices, triangles, tendon mask, held vertices per side, head of each vertex."""
    v, f, tendon, group, held, n = [], [], [], [], dict(still=[], patella=[], moving=[]), 0
    for g, p in enumerate(members):
        red, white = np.zeros((2, len(p.v)), bool)
        white[p.faces[p.kind == "tendon"].ravel()] = red[p.faces[p.kind == "muscle"].ravel()] = True
        v.append(p.v), f.append(p.faces + n), tendon.append(white & ~red), group.append(np.full(len(p.v), g))
        for side, into in held.items():
            into.append(p.held[side] + n)
        n += len(p.v)
    return *(np.concatenate(a) for a in (v, f, tendon, group)), {k: np.concatenate(x).astype(int) for k, x in held.items()}


def build(joint, name, sizes=False):
    pieces, plan = load_joint(joint), JOINTS[joint]
    by = {p.english: p for p in pieces}
    cell, ends = plan["light"][name]
    members = [by[m] for m in ends]
    v, faces, tendon, group, held = join(members)
    on_patella = len(held["patella"]) > 20
    if len(held["patella"]):
        # The kneecap travels 60 mm: only the tendon close above it is stiff, the rest gives. Below it both ends of the
        # tendon are held and the bones keep its length, so stiffness would only tear it off the tip as the kneecap tilts.
        bone = by["Patella"].v[:, 2]
        tendon &= (v[:, 2] < bone.max() + .05) & (v[:, 2] > bone.min() + .002)
    began = time.time()
    poses, stored = placements(joint, pieces, fine=True)
    centre = poses[stored[-1]]["moving"][1]
    share = share_of(v, centre)
    # Fascia keeps the muscle along the limb, but not where it crosses the joint.
    hold = np.clip(2 * np.abs(2 * share - 1) - 1, 0, 1)
    body = SoftBody(v, faces, tendon, held["still"], held["moving"], cell, name=name, group=group, hold=hold, via=held["patella"],
                    attach=ATTACH * 20)                       # coarse cells: a firmer hold keeps the skin on the bone
    body.even = 1                                             # alone, nothing keeps one stretch from shortening for all the others
    print("BODY", name, "nodes", len(body.nodes), "tets", len(body.tets), "lattice volume", round(body.volume(body.nodes) / volume(v, faces), 3), round(time.time() - began, 1), "s", flush=True)
    if sizes:
        return
    bones = [(p, Collider(p.v, p.faces, p.english)) for n in (plan["still"], *plan["moving"]) if not (n == "Patella" and on_patella) for p in [by[n]]]
    if not on_patella:
        # Flesh drawn inside a bone that it only passes would catch on the bone's edge and then snap free. It is out of sight.
        sunk = [i[d < -.0002] for _, b in bones for i, d, _ in [Surface(b.rest, b.faces).nearest(v, .02)]]
        body.untouched = np.union1d(body.untouched, np.concatenate(sunk).astype(int))
    node_share = share_of(body.nodes, centre)[:, None]
    beside = np.zeros((len(body.nodes), 1))
    if len(held["patella"]):                                  # what lies on the kneecap sets out with it
        far = np.array([np.linalg.norm(by["Patella"].v - x, axis=1).min() for x in body.nodes])
        beside = np.clip((.03 - far) / .025, 0, 1)[:, None]
    pull = PULL if plan["roles"].get(members[0].english) == "flexor" else 0
    out, reports = {}, {}

    def go(before, angle, **limits):
        def onward(x, side):
            (r0, c0, s0), (r1, c1, s1) = poses[before][side], poses[angle][side]
            return ((x - c0 - s0) @ r0 + c0 - c1) @ r1.T + c1 + s1
        x = body.x
        body.x = x + node_share * (1 - beside) * (onward(x, "moving") - x) + (beside * (onward(x, "patella") - x) if beside.any() else 0)
        body.home = v + share[:, None] * (carry(v, poses[angle]["moving"]) - v)
        for p, bone in bones:
            if p.english != plan["still"]:
                bone.x = carry(bone.rest, poses[angle]["patella" if p.english == "Patella" else "moving"])
        places = [lambda x: x, lambda x: carry(x, poses[angle]["moving"]), lambda x: carry(x, poses[angle].get("patella"))]
        effort = np.clip(angle / 60, 0, 1)
        return solve([body], [places if len(held["patella"]) else places[:2]], [b for _, b in bones], tension=1 - pull * effort * effort * (3 - 2 * effort), **limits)

    for way in ([a for a in poses if a >= 0], [a for a in reversed(poses) if a < 0]):
        body.x = body.nodes.copy()
        body.turn = np.tile([1., 0, 0, 0], (len(body.tets), 1))
        body.reach, body.press, body.facing = {}, {}, {}
        before = 0
        for angle in way:
            if angle not in stored:
                go(before, angle, max_iterations=48)
            else:
                start = time.time()
                report = go(before, angle, max_iterations=5000, tolerance=1e-4)
                skins, worst = part_surfaces([body], [b for _, b in bones])
                off = np.linalg.norm(skins[name] - body.goal, axis=1)[body.held_vertices].max()
                print("POSE", name, angle, "settled" if report.converged else "NOT SETTLED", report.iterations, "volume", round(body.volume() / body.volume(body.nodes), 3),
                      "off bone mm", round(off * 1000, 2), "into bone mm", {b: round(d * 1000, 1) for (_, b), (d, _) in worst.items() if d > .0005}, round(time.time() - start, 1), "s", flush=True)
                out[angle], reports[angle], at = {}, vars(report), 0
                for m in members:
                    out[angle][m.english] = skins[name][at:at + len(m.v)]
                    at += len(m.v)
            before = angle
    folder = LIGHT / joint
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{name}.pickle").write_bytes(pickle.dumps(dict(poses=out, reports=reports)))
    print("DONE", name, round(time.time() - began), "s", flush=True)


def main():
    options = argparse.ArgumentParser()
    options.add_argument("joint")
    options.add_argument("--bodies", default="")
    options.add_argument("--sizes", action="store_true")
    options.add_argument("--alone", action="store_true")
    o = options.parse_args(sys.argv[sys.argv.index("--") + 1:])
    names = o.bodies.split(",") if o.bodies else list(JOINTS[o.joint]["light"])
    if o.alone:
        return [build(o.joint, name, o.sizes) for name in names]

    def run(name):
        call = [str(ROOT / ".data/motion/blender.sh"), "--python-exit-code", "1", "--python", __file__, "--", o.joint, "--bodies", name, "--alone", *(["--sizes"] if o.sizes else [])]
        done = subprocess.run(call, capture_output=True, text=True, env={**os.environ, "VECLIB_MAXIMUM_THREADS": "2"})
        told = done.stdout.splitlines() if not done.returncode else (done.stdout + done.stderr).splitlines()
        print("\n".join(x for x in told if done.returncode or x.startswith(("BODY", "POSE", "DONE"))), flush=True)
        return done.returncode
    # The largest first, so that none of them is left to run on its own at the end.
    size = {name: sum(len(p.v) for p in load_joint(o.joint) if p.english in JOINTS[o.joint]["light"][name][1]) for name in names}
    with ThreadPoolExecutor(AT_ONCE) as pool:
        failed = [n for n, code in zip(names, pool.map(run, sorted(names, key=size.get, reverse=True))) if code]
    assert not failed, "a body failed; see above"


if __name__ == "__main__":
    main()
