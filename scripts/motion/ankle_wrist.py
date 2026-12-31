"""Where the bones of the left foot and hand are as the ankle and the wrist turn. The leg and the forearm stay still.

.data/motion/blender.sh --python-exit-code 1 --python scripts/motion/ankle_wrist.py -- [ankle] [wrist]

Ankle: one fixed hinge (Sheehan 2010, PMC2912255) through the tips of both malleoli, which every measured axis passes close to
(Lundberg 1989, PubMed 2915016). The foot moves as one piece; in life the arch and the subtalar joint take a share.
Wrist: about a line from side to side through the head of the capitate (Salvia 2000, PubMed 10627326). Scaphoid and lunate follow
with the shares measured in vivo (Wolfe 2000, PubMed 11040301). The triquetrum goes with the lunate (Moritomo 2006, PubMed
16510829). The pisiform turns with the hand: so it glides up along the triquetrum in flexion and down in extension, the way
Moojen 2001 (PubMed 11561244) describes; how far is an estimate. So is the small shift that keeps these four from running into
their neighbours: in life they shift too, by less than 5 mm (Jia 2026, PubMed 41845495, another plane of movement).
Positive degrees: plantar flexion, wrist flexion.
"""
import sys, time
from pathlib import Path as File

import numpy as np

sys.path.insert(0, str(File(__file__).parent))
from elbow_source import Surface, rotation, volume
from tendon_slide import GRIP, PIN, Path, pose, smooth

ANGLES = {"ankle": [-15, -7.5, 0, 10, 20, 30, 40], "wrist": [-60, -40, -20, 0, 20, 40, 60]}
SEGMENTS = {"ankle": ("moving",), "wrist": ("moving", "scaphoid", "lunate", "triquetrum", "pisiform")}
#          extension, flexion
SHARES = {"moving": (1, 1), "scaphoid": (.99, .73), "lunate": (.68, .46), "triquetrum": (.68, .46), "pisiform": (1, 1)}
CLEAR = .0004          # how much deeper than in the source two wrist bones may meet

SOFT = .008            # metres: how gently a tendon close to both bones turns from one to the other
HEEL_TOP = .29         # above this height the calf does not follow the heel


def axis_of(joint, by):
    """(a point on the axis, its direction)."""
    if joint == "ankle":
        inner, outer = (by[n].v[by[n].v[:, 2].argmin()] for n in ("Tibia", "Fibula"))
        return (inner + outer) / 2, (outer - inner) / np.linalg.norm(outer - inner)
    head = by["Capitate bone"].v
    return head[head[:, 2] > head[:, 2].max() - .007].mean(0), np.array([-1., 0, 0])


def carry(x, place):
    turn, centre, shift = place
    return (x - centre) @ turn.T + centre + shift


def back(x, place):
    turn, centre, shift = place
    return (x - centre - shift) @ turn + centre


def depth(surface, x, reach=.012):
    """Signed distance of every point, and the outward way; reach where the surface is further off."""
    d, way = np.full(len(x), reach), np.zeros((len(x), 3))
    i, near, out = surface.nearest(x, reach)
    d[i], way[i] = near, out
    return d, way


def placements(joint, pieces, angles=None):
    """degrees -> segment -> (turn, centre, shift)."""
    by = {p.english: p for p in pieces}
    centre, axis = axis_of(joint, by)
    out = {a: {s: (rotation(axis, a * SHARES[s][int(a > 0)]), centre, np.zeros(3)) for s in SEGMENTS[joint]} for a in (angles or ANGLES[joint])}
    if joint == "wrist":
        from joint_source import JOINTS
        own = JOINTS[joint]["segment"]
        solid = {n: Surface(by[n].v, by[n].faces) for n in ("Radius", "Ulna", *JOINTS[joint]["moving"])}
        close = [(n, m) for n in own for m in solid if m != n and depth(solid[m], by[n].v, .004)[0].min() < .004]
        rest = {(n, m): (depth(solid[m], by[n].v)[0], depth(solid[n], by[m].v)[0]) for n, m in close}
        still = (np.eye(3), np.zeros(3), np.zeros(3))
        for a, at in out.items():
            where = lambda n: still if n in ("Radius", "Ulna") else at[own.get(n, "moving")]
            for _ in range(40 if a else 0):
                worst = 0
                for n in own:
                    push = np.zeros(3)
                    for x, y, sign, was in [(n, m, 1, rest[n, m][0]) for k, m in close if k == n] + [(m, n, -1, rest[n, m][1]) for k, m in close if k == n]:
                        now, way = depth(solid[y], back(carry(by[x].v, where(x)), where(y)))
                        deeper = np.minimum(was, 0) - CLEAR - now
                        if deeper.max() > 0:
                            hit = deeper > 0
                            worst = max(worst, deeper.max())
                            push += sign * deeper.max() * (way[hit] * deeper[hit][:, None]).sum(0) @ where(y)[0].T / deeper[hit].sum()
                    turn, c, shift = at[own[n]]
                    at[own[n]] = (turn, c, shift + .4 * push)
                if worst < .0003:
                    break
    return out


class Bend:
    """Where soft tissue goes: between the bones that stay and the bones that move it turns by a part of the angle."""

    def __init__(self, joint, by):
        from joint_source import JOINTS
        plan = JOINTS[joint]
        self.centre, self.axis = axis_of(joint, by)
        self.still = [Surface(by[n].v, by[n].faces) for n in plan["fixed"] if n != "Humerus"]
        self.moving = [Surface(by[n].v, by[n].faces) for n in plan["moving"] if n not in plan["segment"]]
        if joint == "ankle":                                  # the Achilles tendon: straight from the heel to the end of the flesh above it
            heel = by["Calcaneal tendon"]
            on = heel.v[heel.held["moving"]]
            self.heel, self.top = on[on[:, 2] > np.percentile(on[:, 2], 75)].mean(0), HEEL_TOP   # it leaves the bone at the upper edge

    def share(self, x):
        def off(surfaces):
            return np.min([[s.bvh.find_nearest(p)[3] for p in x] for s in surfaces], 0) + SOFT
        a, b = off(self.still) ** 3, off(self.moving) ** 3
        return smooth((a / (a + b) - .05) / .9)

    def turn(self, x, degrees):
        """degrees: one per point."""
        a, q = np.radians(degrees)[:, None], x - self.centre
        return self.centre + q * np.cos(a) + np.cross(self.axis, q) * np.sin(a) + self.axis * (q @ self.axis)[:, None] * (1 - np.cos(a))

    def round(self, x, angle):
        return self.turn(x, self.share(x) * angle)

    def straight_share(self, x):
        return np.clip((self.top - x[:, 2]) / (self.top - self.heel[2]), 0, 1)

    def straight(self, x, angle):
        """Drawn along with the heel, less and less towards the calf. Only right above the heel does it turn with it."""
        full, drawn = np.full(len(x), float(angle)), self.turn(self.heel[None], np.array([float(angle)])) - self.heel
        flat = 1 - smooth((x[:, 2] - self.heel[2]) / .012)[:, None]
        return x + self.straight_share(x)[:, None] * (flat * (self.turn(x, full) - x) + (1 - flat) * drawn)


def settle(joint, pieces, angles=None, only=None):
    """(name -> its shape at every angle, name -> how far each point goes with the moving bones)."""
    from joint_source import JOINTS
    plan, by = JOINTS[joint], {p.english: p for p in pieces}
    angles, bend, placed = angles or ANGLES[joint], Bend(joint, by), placements(joint, pieces, angles)
    bones = {n: Surface(by[n].v, by[n].faces) for n in (*plan["fixed"], *plan["moving"])}
    out, shares = {}, {}
    for name in plan["carried"] if not only else ():
        p = by[name]
        near = {n: depth(s, p.v)[0] for n, s in bones.items()}
        most = np.min(list(near.values()), 0)
        held = {n: np.flatnonzero((near[n] == most) & (np.abs(most) < .0006)) for n in bones}
        shares[name], out[name] = bend.share(p.v), []
        for a in angles:
            x = bend.round(p.v, a)
            for n, i in held.items():                         # a retinaculum lies on the tendons but starts from bone
                x[i] = p.v[i] if n in plan["fixed"] else carry(p.v[i], placed[a][plan["segment"].get(n, "moving")])
            out[name].append(x)
    for name, tendon in plan["sliding"].items():
        if only and name not in only:
            continue
        own = by[name]
        members = [own, *((by[n] for n in ([tendon] if isinstance(tendon, str) else tendon or ()) if n != name))]
        start = np.cumsum([0, *(len(m.v) for m in members)])
        v, faces = np.concatenate([m.v for m in members]), np.concatenate([m.faces + s for m, s in zip(members, start)])
        red = np.concatenate([m.kind == "muscle" for m in members])
        is_straight = name in plan["straight"]
        go = bend.straight if is_straight else bend.round
        share = bend.straight_share(v) if is_straight else bend.share(v)
        # The path starts at the top of this head, not of the one it shares the tendon with; the tendon alone is led by its muscle.
        lead = own if own.kind.tolist().count("muscle") else members[1]
        first = 0 if lead is own else start[1]
        path = Path(v, faces, red, np.flatnonzero(share > .97), top=first + int(np.argmax(np.where(np.isin(np.arange(len(lead.v)), lead.faces), lead.v[:, 2], -9))), upright=isinstance(tendon, tuple))
        rest = {}
        for n, s in bones.items():
            i, d, _ = s.nearest(path.p, .02)
            rest[n] = np.full(len(path.p), .02)
            rest[n][i] = d
        shapes = []
        if only is None and name in plan["roles"]:
            print("LONGER", name, [round(float(path.excursion(lambda x: go(x, a))[path.order[0]] * 1000), 1) for a in angles], flush=True)
        for a in angles:
            if a == 0:
                shapes.append(own.v.copy())
                continue
            held = [(np.concatenate([m.held.get(side, np.zeros(0)) + s for m, s in zip(members, start)]).astype(int), (lambda x: x) if side == "still" else lambda x, at=placed[a][side]: carry(x, at), GRIP if side == "still" else PIN)
                    for side in dict.fromkeys(s for m in members for s in m.held)]
            solid = []
            for n, s in bones.items():
                at = (np.eye(3), np.zeros(3), np.zeros(3)) if n in plan["fixed"] else placed[a][plan["segment"].get(n, "moving")]
                solid.append((s, lambda x, at=at: back(x, at), rest[n], at[0]))
            girth, size = 1., volume(own.v, own.faces)
            for _ in range(3):                                # what the sections do not see, such as a fork, is made good by girth
                shape = pose(path, lambda x: go(x, a), held, solid, girth)[:len(own.v)]
                girth *= (size / volume(shape, own.faces)) ** .5
                if abs(volume(shape, own.faces) / size - 1) < .01:
                    break
            shapes.append(shape)
        out[name], shares[name] = shapes, share[:len(own.v)]
    return out, shares


def check(joint, pieces):
    bones = [p for p in pieces if p.layer == "bone" and "phalanx" not in p.english and "sesamoid" not in p.english.lower()]
    surface = {p.english: Surface(p.v, p.faces) for p in bones}
    worst = {}
    for a, at in placements(joint, pieces).items():
        for p in bones:
            for q in bones:
                sp, sq = p.bone if p.group == "rigid" else "", q.bone if q.group == "rigid" else ""
                if p is q or sp == sq:
                    continue
                x = carry(p.v, at[sp]) if sp else p.v
                x = back(x, at[sq]) if sq else x
                rest, now = np.full(len(p.v), .01), np.full(len(p.v), .01)
                for v, out in ((p.v, rest), (x, now)):
                    i, d, _ = surface[q.english].nearest(v, .01)
                    out[i] = d
                deeper = float((np.minimum(rest, 0) - now).max()) * 1000
                if deeper > .3:
                    worst[(p.english, q.english, a)] = round(deeper, 1)
    for k, v in sorted(worst.items(), key=lambda x: -x[1])[:16]:
        print("BONES", joint, *k, v, "mm deeper")
    return max([0, *worst.values()])


def report(joint, pieces):
    from joint_source import JOINTS
    began, by, plan = time.time(), {p.english: p for p in pieces}, JOINTS[joint]
    shapes, _ = settle(joint, pieces)
    at = placements(joint, pieces)
    solids = {n: Surface(by[n].v, by[n].faces) for n in (*plan["fixed"], *plan["moving"])}
    for name, poses in shapes.items():
        p = by[name]
        if p.group != "light":
            continue
        e = np.unique(np.sort(np.concatenate([p.faces[:, [0, 1]], p.faces[:, [1, 2]], p.faces[:, [2, 0]]]), 1), axis=0)
        size = np.linalg.norm(p.v[e[:, 0]] - p.v[e[:, 1]], axis=1)
        e, size = e[size > 5e-4], size[size > 5e-4]
        for a, x in zip(at, poses):
            if a not in (min(at), max(at)):
                continue
            stretch, deep = np.linalg.norm(x[e[:, 0]] - x[e[:, 1]], axis=1) / size, (0, "")
            for n, s in solids.items():
                place = at[a][plan["segment"].get(n, "moving")] if n in plan["moving"] else (np.eye(3), np.zeros(3), np.zeros(3))
                was, now = np.full(len(x), .02), np.full(len(x), .02)
                for v, into in ((p.v, was), (back(x, place), now)):
                    i, d, _ = s.nearest(v, .02)
                    into[i] = d
                deep = max(deep, (round(float((np.minimum(was, 0) - now).max()) * 1000, 1), n))
            print("SLID", name[:44].ljust(44), str(a).rjust(4), "volume", round(volume(x, p.faces) / volume(p.v, p.faces), 3), "edges 1/99/max", np.percentile(stretch, [1, 99, 100]).round(2), "deeper", *deep, flush=True)
    print("SECONDS", joint, round(time.time() - began, 1))


if __name__ == "__main__":
    from joint_source import load_joint
    for joint in [a for a in sys.argv[sys.argv.index("--") + 1:] if a in ANGLES]:
        pieces = load_joint(joint)
        print("DEEPEST", joint, check(joint, pieces))
        report(joint, pieces)
