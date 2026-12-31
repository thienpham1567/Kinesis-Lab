"""Settled poses -> public/anatomy/3d/motion/<joint>-left.{json,bin}, which move the Atlas model itself.

Blender --background --factory-startup --python-exit-code 1 --python scripts/motion/export_joint.py -- elbow
A point is its rest place, carried by its bone segment as much as `weight` says, plus a stored correction per angle.
"""
import hashlib, json, math, pickle, sys
from pathlib import Path

import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).parent))
import ankle_wrist
from build_elbow import ANGLES, BODIES, LAST, forearm_share
from build_light import LIGHT, placements, share_of
from elbow_source import EXTENSORS, FLEXORS, Surface, load_source, rotate
from joint_source import JOINTS, bone_shares, load_joint
from knee_motion import LAST as KNEE_LAST, carry

ROOT = Path(__file__).resolve().parents[2]
POSES, OUT = ROOT / ".data/motion/poses", ROOT / "public/anatomy/3d/motion"
QUANTUM = 5e-5  # metres per step: Int16 then spans 1.6 m either way


def yup(v):
    v = np.asarray(v)
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def zup(v):
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)


def hinge(name, point, axis, angles):
    half = [math.radians(a) / 2 for a in angles]
    return dict(name=name, centre=yup(point).round(6).tolist(), shifts=[[0, 0, 0]] * len(angles),
                turns=[[*(yup(axis) * math.sin(h)).round(9).tolist(), round(math.cos(h), 9)] for h in half])


def ids_of(part):
    """[left id, right id] of a structure. part: anything with .id and .english."""
    listed = json.loads((ROOT / "public/anatomy/3d/manifest.json").read_text())["structures"]
    # The catalogue has one ligament whose right copy carries no side; check-atlas-motion.mjs holds it to the right limb.
    pair = {s["side"] or "right": s["id"] for s in listed if s["english"] == part.english}
    assert pair.get("left") == part.id, part.english
    return [pair.get("left"), pair.get("right")]


class File:
    """Collects the parts of one joint and writes the pair of files."""

    def __init__(self, joint, angles, segments, last=None):
        """last: shown up to here; what was solved beyond it only smooths the angle before."""
        self.blob, self.parts = bytearray(), []
        self.head = dict(version=2, joint=joint, angles=angles, quantum=QUANTUM, segments=segments)
        self.shown = sum(last is None or a <= last for a in angles)

    def store(self, values, kind):
        self.blob.extend(b"\0" * (-len(self.blob) % 4))
        at = len(self.blob)
        self.blob.extend(np.ascontiguousarray(values).astype(kind).tobytes())
        return at

    def quantise(self, v):
        q = np.rint(v / QUANTUM)
        assert np.abs(q).max() < 32767
        return q

    def add(self, part, level, *, role=None, segment=0, share=None, poses=None, carry=None, held=None):
        """share: 0..1 per point. poses: the shape per angle (source axes). carry(points, angle): where the segment takes points."""
        order = np.arange(len(part.v))
        if poses is not None:                                 # the points that need a correction come first; the others store none
            order, bent, d = self.corrections(part, share, poses, carry, level, held)
        shape = yup(part.v)[order]
        if level == "rigid":
            shape = shape[np.unique(part.faces)]              # the source has stray points that belong to no face
        rest = self.quantise(np.stack([shape.min(0), shape.max(0)]) if level == "rigid" else shape)
        offsets = dict(rest=self.store(rest, "<i2"))
        entry = dict(ids=ids_of(part), english=part.english, level=level, role=role, segment=segment, vertices=len(rest), offsets=offsets)
        if share is not None:
            offsets["weight"] = self.store(np.rint(share * 255)[order], "u1")
        if poses is not None:
            entry["bent"] = bent
            offsets["deltas"] = self.store(d, "<i2")
        if held:
            place = np.argsort(order)
            entry["held"] = {k: sorted(place[np.asarray(v, int)].tolist()) for k, v in held.items() if len(v)}
        self.parts.append(entry)

    def corrections(self, part, share, poses, carry, level, held):
        """(order of the points, how many of them need a correction, those corrections per angle in steps)."""
        angles, share = self.head["angles"], np.rint(share * 255) / 255
        back = zup(self.quantise(yup(part.v)) * QUANTUM)      # the viewer starts from the rounded rest shape
        d = np.array([yup(p - (back + share[:, None] * (carry(back, a) - back))) for a, p in zip(angles, poses)])
        # Every angle was settled on its own, so single points can rest a little apart from one angle to the next.
        # Two fifths of each correction come from its neighbours; the source pose and both ends stay as they are.
        even = d.copy()
        for i in range(1, len(angles) - 1) if level != "carried" else ():
            if angles[i] != 0:
                before, after = angles[i] - angles[i - 1], angles[i + 1] - angles[i]
                even[i] = .6 * d[i] + .4 * (d[i - 1] * after + d[i + 1] * before) / (before + after)
        if level == "light":                                  # what is held follows its bone exactly
            fixed = np.concatenate([np.asarray(x, int) for x in held.values()])
            even[:, fixed] = d[:, fixed]
        even = self.quantise(even)[:self.shown]
        needs = np.abs(even).max((0, 2)) > 1                  # one step is 0.05 mm
        order = np.argsort(~needs, kind="stable")
        return order, int(needs.sum()), even[:, order[:needs.sum()]]

    def around(self, joint, poses):
        """Everything of the joint that has no solved shape: bones, light muscles, ligaments. poses: degrees -> side -> placement."""
        plan, pieces = JOINTS[joint], load_joint(joint)
        by = {p.english: p for p in pieces}
        centre = poses[self.head["angles"][-1]]["moving"][1]
        going = lambda x, a: carry(x, poses[a]["moving"])
        settled = {}
        for body in plan["light"]:
            told = pickle.loads((LIGHT / joint / f"{body}.pickle").read_bytes())
            assert all(r["converged"] for r in told["reports"].values()), f"{body} did not settle"
            for name in plan["light"][body][1]:
                settled[name] = [told["poses"][a][name] for a in self.head["angles"]]
        for p in pieces:
            if p.group == "rigid":
                self.add(p, "rigid", segment=int(p.bone == "patella"))
            elif p.group == "light":
                self.add(p, "light", role=plan["roles"].get(p.english), share=share_of(p.v, centre), poses=settled[p.english], carry=going, held=p.held)
            elif p.group == "carried" and len(p.v) > 5000:    # a sheet along the whole limb: too large to store shape by shape
                self.add(p, "carried", share=share_of(p.v, centre))
            elif p.group == "carried":
                bones = {n: Surface(by[n].v, by[n].faces) for n in (plan["still"], *plan["moving"])}
                shares = bone_shares(p, bones)
                at = [sum(w[:, None] * (p.v if n == plan["still"] else carry(p.v, poses[a]["patella" if n == "Patella" else "moving"])) for n, w in shares.items())
                      for a in self.head["angles"]]
                self.add(p, "carried", share=sum(w for n, w in shares.items() if n != plan["still"]), poses=at, carry=going)

    def slid(self, joint, pieces):
        """Everything that moves at the ankle or the wrist."""
        plan, by = JOINTS[joint], {p.english: p for p in pieces}
        angles, names = self.head["angles"], ankle_wrist.SEGMENTS[joint]
        placed, (shapes, shares) = ankle_wrist.placements(joint, pieces), ankle_wrist.settle(joint, pieces)
        going = lambda x, a: ankle_wrist.carry(x, placed[a]["moving"])
        for p in pieces:
            if p.group == "rigid":
                self.add(p, "rigid", segment=names.index(p.bone))
            elif p.english in shapes:
                self.add(p, "light" if p.group == "light" else "carried", role=plan["roles"].get(p.english), share=shares[p.english], poses=shapes[p.english],
                         carry=going, held=p.held)
            elif p.group == "carried":
                shares_of = bone_shares(p, {n: Surface(by[n].v, by[n].faces) for n in (*plan["fixed"], *plan["moving"]) if n != "Humerus"})
                at = [sum(w[:, None] * (p.v if n in plan["fixed"] else ankle_wrist.carry(p.v, placed[a][plan["segment"].get(n, "moving")])) for n, w in shares_of.items()) for a in angles]
                self.add(p, "carried", share=sum(w for n, w in shares_of.items() if n not in plan["fixed"]), poses=at, carry=going)

    def write(self, name):
        source = json.loads((ROOT / "public/anatomy/3d/manifest.json").read_text())["source"]
        cut = lambda s: {k: v[:self.shown] if k in ("turns", "shifts") else v for k, v in s.items()}
        head = dict(self.head, angles=self.head["angles"][:self.shown], segments=[cut(s) for s in self.head["segments"]])
        info = dict(**head, parts=self.parts, license="CC-BY-SA-4.0",
                    source={k: source[k] for k in ("repository", "commit") if k in source},
                    method="soft-tissue simulation for illustration; bulge and contact are estimated, not measured",
                    reviewedBy=None, sha256=hashlib.sha256(self.blob).hexdigest())
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / f"{name}.bin").write_bytes(self.blob)
        (OUT / f"{name}.json").write_text(json.dumps(info, ensure_ascii=False, separators=(",", ":")))
        print("EXPORTED", name, len(self.parts), "parts", len(self.blob), "bytes")


def elbow():
    data = load_source()
    point, axis = data["axis_point"], data["axis_dir"]
    angles = [a for a in ANGLES if a <= LAST]
    settled = []
    for a in angles:
        pose = pickle.loads((POSES / f"{a}.pickle").read_bytes())
        assert pose["report"]["converged"], f"{a} degrees did not settle"
        settled.append(pose["surface"])
    file = File("elbow", angles, [hinge("forearm", point, axis, angles)])
    by = {p.english: p for p in data["parts"]}
    for body, (members, _) in BODIES.items():
        at = 0
        for name in members:
            p = by[name]
            file.add(p, "solved", role="flexor" if name in FLEXORS else "extensor" if name in EXTENSORS else None,
                     share=forearm_share(p.v, data), poses=[s[body][at:at + len(p.v)] for s in settled],
                     carry=lambda x, a: rotate(x, point, axis, a), held=dict(still=p.origin, moving=p.insertion))
            at += len(p.v)
    poses, _ = placements("elbow", load_joint("elbow"))
    file.around("elbow", poses)
    file.write("elbow-left")


def segments_of(poses, angles, names):
    """names: side -> what the file calls it."""
    segments = []
    for name, called in names.items():
        turns = []
        for a in angles:
            q = Matrix(poses[a][name][0].tolist()).to_quaternion()
            if turns and sum(x * y for x, y in zip(q, turns[-1])) < 0:
                q.negate()
            turns.append(tuple(q))
        q = np.array(turns)                                   # w, x, y, z
        segments.append(dict(name=called, centre=yup(poses[0][name][1]).round(6).tolist(),
                             turns=np.c_[yup(q[:, 1:]), q[:, 0]].round(9).tolist(), shifts=[yup(poses[a][name][2]).round(6).tolist() for a in angles]))
    return segments


def knee():
    poses, angles = placements("knee", load_joint("knee"))
    file = File("knee", angles, segments_of(poses, angles, dict(moving="shank", patella="patella")), KNEE_LAST)
    file.around("knee", poses)
    file.write("knee-left")


def slid(joint, called):
    pieces, angles = load_joint(joint), ankle_wrist.ANGLES[joint]
    names = {s: called if s == "moving" else s for s in ankle_wrist.SEGMENTS[joint]}
    file = File(joint, angles, segments_of(ankle_wrist.placements(joint, pieces), angles, names))
    file.slid(joint, pieces)
    file.write(f"{joint}-left")


if __name__ == "__main__":
    for joint in sys.argv[sys.argv.index("--") + 1:]:
        {"elbow": elbow, "knee": knee, "ankle": lambda: slid("ankle", "foot"), "wrist": lambda: slid("wrist", "hand")}[joint]()
