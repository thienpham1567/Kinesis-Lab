"""Settled poses -> public/anatomy/3d/motion/elbow-left.{json,bin} for the web viewer.

Blender --background --factory-startup --python-exit-code 1 --python scripts/motion/export_elbow.py
A vertex is its rest place, carried by the forearm as much as `weight` says, plus a stored correction per angle.
"""
import hashlib, json, pickle, sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_elbow import ANGLES, BODIES, forearm_share
from elbow_source import EXTENSORS, FLEXORS, load_source, rotate

ROOT = Path(__file__).resolve().parents[2]
POSES, OUT = ROOT / ".data/motion/poses", ROOT / "public/anatomy/3d/motion"
LAST = 110      # past this the brachialis, pressed by the biceps, does not come to rest; see docs/superpowers/reviews/2026-12-24-elbow-motion.md
SHOWN = [a for a in ANGLES if a <= LAST]
QUANTUM = 5e-5  # metres per step: Int16 then spans 1.6 m either way


def yup(v):
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def main():
    data = load_source()
    point, axis = data["axis_point"], data["axis_dir"]
    poses = {}
    for a in SHOWN:
        pose = pickle.loads((POSES / f"{a}.pickle").read_bytes())
        assert pose["report"]["converged"], f"{a} degrees did not settle"
        poses[a] = pose["surface"]
    blob, parts = bytearray(), []

    def store(values, kind):
        blob.extend(b"\0" * (-len(blob) % 4))
        at = len(blob)
        blob.extend(np.ascontiguousarray(values).astype(kind).tobytes())
        return at

    def quantise(v):
        q = np.rint(v / QUANTUM)
        assert np.abs(q).max() < 32767
        return q

    place = {}
    for name, (members, _) in BODIES.items():
        at = 0
        for m in members:
            n = len(next(p for p in data["parts"] if p.english == m).v)
            place[m] = (name, slice(at, at + n))
            at += n

    for p in data["parts"]:
        muscle = p.layer == "muscle"
        if muscle and p.english not in place:
            continue
        order = np.argsort(p.kind, kind="stable")
        kinds, starts, counts = np.unique(p.kind[order], return_index=True, return_counts=True)
        rest = quantise(yup(p.v))
        offsets = dict(rest=store(rest, "<i2"))
        entry = dict(id=p.id, english=p.english, layer=p.layer, moves=bool(p.moves),
                     role="flexor" if p.english in FLEXORS else "extensor" if p.english in EXTENSORS else None,
                     vertices=len(p.v), offsets=offsets,
                     groups=[dict(kind=str(k), start=int(s) * 3, count=int(c) * 3) for k, s, c in zip(kinds, starts, counts)])
        offsets["index"] = store(p.faces[order], "<u2" if len(p.v) < 65536 else "<u4")
        if muscle:
            share = np.rint(forearm_share(p.v, data) * 255)
            offsets["weight"] = store(share, "u1")
            body, where = place[p.english]
            back = rest * QUANTUM                      # the viewer starts from the rounded rest shape
            z = np.stack([back[:, 0], -back[:, 2], back[:, 1]], 1)
            deltas = []
            for a in SHOWN:
                carried = z + (share / 255)[:, None] * (rotate(z, point, axis, a) - z)
                deltas.append(yup(poses[a][body][where] - carried))
            # Every angle was settled on its own, so single points can rest a little apart from one angle to the next.
            # Two fifths of each correction come from its neighbours; the source pose and both ends stay as they are.
            d = np.array(deltas)
            inner = [i for i, a in enumerate(SHOWN) if 0 < i < len(SHOWN) - 1 and a != 0]
            even = d.copy()
            for i in inner:
                even[i] = (d[i - 1] + 3 * d[i] + d[i + 1]) / 5
            offsets["deltas"] = store(quantise(even), "<i2")
            entry["held"] = dict(origin=p.origin.tolist(), insertion=p.insertion.tolist())
        parts.append(entry)

    source = json.loads((ROOT / "public/anatomy/3d/manifest.json").read_text())["source"]
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "elbow-left.bin").write_bytes(blob)
    info = dict(version=1, angles=SHOWN, axis=dict(point=yup(point).round(6).tolist(), dir=yup(axis).round(6).tolist()),
                quantum=QUANTUM, parts=parts, license="CC-BY-SA-4.0",
                source={k: source[k] for k in ("repository", "commit") if k in source},
                method="soft-tissue simulation for illustration; bulge and contact are estimated, not measured",
                reviewedBy=None, sha256=hashlib.sha256(blob).hexdigest())
    (OUT / "elbow-left.json").write_text(json.dumps(info, ensure_ascii=False, separators=(",", ":")))
    print("EXPORTED", len(parts), "parts", len(blob), "bytes")


if __name__ == "__main__":
    main()
