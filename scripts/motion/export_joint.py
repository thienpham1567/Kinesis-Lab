"""Settled poses -> public/anatomy/3d/motion/<joint>-left.{json,bin}, which move the Atlas model itself.

Blender --background --factory-startup --python-exit-code 1 --python scripts/motion/export_joint.py -- elbow
A point is its rest place, carried by its bone segment as much as `weight` says, plus a stored correction per angle.
"""
import hashlib, json, math, pickle, sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_elbow import ANGLES, BODIES, forearm_share
from elbow_source import EXTENSORS, FLEXORS, load_source, rotate

ROOT = Path(__file__).resolve().parents[2]
POSES, OUT = ROOT / ".data/motion/poses", ROOT / "public/anatomy/3d/motion"
LAST = 110      # past this the brachialis, pressed by the biceps, does not come to rest; see docs/superpowers/reviews/2026-12-24-elbow-motion.md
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
    pair = {s["side"]: s["id"] for s in listed if s["english"] == part.english}
    assert part.id in pair.values() and None not in pair, part.english
    return [pair.get("left"), pair.get("right")]


class File:
    """Collects the parts of one joint and writes the pair of files."""

    def __init__(self, joint, angles, segments):
        self.blob, self.parts = bytearray(), []
        self.head = dict(version=2, joint=joint, angles=angles, quantum=QUANTUM, segments=segments)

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
        shape = yup(part.v)
        rest = self.quantise(np.stack([shape.min(0), shape.max(0)]) if level == "rigid" else shape)
        offsets = dict(rest=self.store(rest, "<i2"))
        entry = dict(ids=ids_of(part), english=part.english, level=level, role=role, segment=segment, vertices=len(rest), offsets=offsets)
        if share is not None:
            share = np.rint(share * 255)
            offsets["weight"] = self.store(share, "u1")
        if poses is not None:
            angles, back = self.head["angles"], zup(rest * QUANTUM)      # the viewer starts from the rounded rest shape
            d = np.array([yup(p - (back + (share / 255)[:, None] * (carry(back, a) - back))) for a, p in zip(angles, poses)])
            # Every angle was settled on its own, so single points can rest a little apart from one angle to the next.
            # Two fifths of each correction come from its neighbours; the source pose and both ends stay as they are.
            even = d.copy()
            for i in range(1, len(angles) - 1):
                if angles[i] != 0:
                    even[i] = (d[i - 1] + 3 * d[i] + d[i + 1]) / 5
            offsets["deltas"] = self.store(self.quantise(even), "<i2")
        if held:
            entry["held"] = {k: np.asarray(v).tolist() for k, v in held.items()}
        self.parts.append(entry)

    def write(self, name):
        source = json.loads((ROOT / "public/anatomy/3d/manifest.json").read_text())["source"]
        info = dict(**self.head, parts=self.parts, license="CC-BY-SA-4.0",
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
                     carry=lambda x, a: rotate(x, point, axis, a), held=dict(origin=p.origin, insertion=p.insertion))
            at += len(p.v)
    for p in data["parts"]:
        if p.layer == "bone" and p.moves:
            file.add(p, "rigid")
    file.write("elbow-left-v2")


if __name__ == "__main__":
    for joint in sys.argv[sys.argv.index("--") + 1:]:
        {"elbow": elbow}[joint]()
