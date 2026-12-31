"""What has to move when a left joint bends: shapes, attachments and which bone each piece goes with.

.data/motion/blender.sh .data/z-anatomy/Startup.blend --python-exit-code 1 --python scripts/motion/joint_source.py -- knee elbow [--list]
Reads the pinned Z-Anatomy file and never writes to it. Leaves .data/motion/<joint>-pieces.pickle.
"""
import hashlib, json, pickle, re, sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from elbow_source import MIRRORED, PATCHES, TOUCH, Surface, volume

ROOT = Path(__file__).resolve().parents[2]
EXTENSOR, FLEXOR = "Common extensor tendon.ol", "Common flexor tendon.ol"
FOREARM = dict(still=(EXTENSOR,), beyond=.12)
CALF = ("Soleus muscle", "Medial head of gastrocnemius", "Lateral head of gastrocnemius", "Calcaneal tendon")
FCU = ("Humeral head of flexor carpi ulnaris", "Ulnar head of flexor carpi ulnaris")
ECU = ("Humeral head of extensor carpi ulnaris", "Ulnar head of extensor carpi ulnaris")
# light: body -> (cell size: fine enough for its tendon, coarse enough for about 3,000 points; members). A member's ends: patches on the bone that stays, patches on the bones that move, and from
# how far past the joint everything is tied down. The forearm muscles run on over the wrist, which does not move here.
JOINTS = {
    "elbow": dict(
        area="upper", height=1.10, beside=.20, still="Humerus", moving=("Ulna", "Radius"),
        solved=tuple(PATCHES),
        light={
            "extensor carpi radialis longus": (.003, {"Extensor carpi radialis longus": dict(still=("Extensor carpi radialis longus.ol",), beyond=.12)}),
            "extensor carpi radialis brevis": (.003, {"Extensor carpi radialis brevis": FOREARM}),
            "extensor digitorum": (.0035, {"Extensor digitorum": FOREARM}),
            "extensor digiti minimi": (.0025, {"Extensor digiti minimi": FOREARM}),
            "extensor carpi ulnaris": (.0025, {"Humeral head of extensor carpi ulnaris": FOREARM}),
            "pronator teres": (.0025, {"Superficial head of pronator teres": dict(still=("Pronator teres.ol",), moving=("Pronator teres.el",))}),
            "flexor carpi radialis": (.003, {"Flexor carpi radialis": dict(still=(FLEXOR,), beyond=.12)}),
            "palmaris longus": (.003, {"Palmaris longus muscle": dict(still=(FLEXOR,), beyond=.12)}),
            "flexor digitorum superficialis": (.004, {"Humero-ulnar head of flexor digitorum superficialis": dict(still=(FLEXOR,), beyond=.12)}),
            "flexor carpi ulnaris": (.003, {"Humeral head of flexor carpi ulnaris": dict(still=(FLEXOR,), beyond=.12)}),
            "supinator": (.0025, {"Supinator": dict(still=(EXTENSOR,), moving=("Supinator.el", "Supinator.ol"))}),
        },
        carried=("Articular capsule of elbow joint", "Radial collateral ligament", "Ulnar collateral ligament"),
        # Drawn from the ulna alone.
        rigid=("Ulna", "Ulnar head of flexor carpi ulnaris"),
        roles={}),
    "knee": dict(
        area="lower", height=.455, beside=0, still="Femur", moving=("Tibia", "Fibula", "Patella"),
        solved=(),
        light={
            # Apart, so that the heads can slide past each other. Each has its own strip of the tendon.
            **{x: (.006, {f"{x} muscle": dict(still=(f"{x} muscle.ol",), patella=("Quadriceps femoris muscle.el", "Patellar ligament.ol"), moving=("Patellar ligament.el",))})
               for x in ("Rectus femoris", "Vastus lateralis", "Vastus intermedius", "Vastus medialis")},
            "biceps femoris": (.006, {
                "Long head of biceps femoris": dict(still=("Long head of biceps femoris.ol",), moving=("Biceps femoris muscle.el",)),
                # The source files this head's origin as an insertion, on the other side.
                "Short head of biceps femoris": dict(still=("Short head of biceps femoris.el",), moving=("Biceps femoris muscle.el",))}),
            "semimembranosus": (.006, {"Semimembranosus muscle": dict(still=("Semimembranosus muscle.ol",), moving=("Semimembranosus muscle.el",))}),
            "semitendinosus": (.0045, {"Semitendinosus muscle": dict(still=("Semitendinosus muscle.ol",), moving=("Semitendinosus muscle.el",))}),
            "gracilis": (.0045, {"Gracilis muscle": dict(still=("Gracilis muscle.ol",), moving=("Gracilis muscle.el",))}),
            "sartorius": (.0045, {"Sartorius muscle": dict(still=("Sartorius muscle.ol",), moving=("Sartorius muscle.el",))}),
            "popliteus": (.003, {"Popliteus muscle": dict(still=("Popliteus muscle.ol",), moving=("Popliteus muscle.el",))}),
            # They end in the Achilles tendon, which stays with the heel.
            "medial gastrocnemius": (.0055, {"Medial head of gastrocnemius": dict(still=("Medial head of gastrocnemius.ol",), end=.02)}),
            "lateral gastrocnemius": (.005, {"Lateral head of gastrocnemius": dict(still=("Lateral head of gastrocnemius.ol",), end=.02)}),
            "plantaris": (.003, {"Plantaris muscle": dict(still=("Plantaris muscle.ol",), beyond=.12)}),
        },
        carried=("Articular capsule of knee joint", "Oblique popliteal ligament", "Arcuate popliteal ligament", "Fibular collateral ligament",
                 "Deep part of tibial collateral ligament", "Superficial part of tibial collateral ligament", "Anterior cruciate ligament",
                 "Posterior cruciate ligament", "Lateral patellar retinaculum", "Medial patellar retinaculum", "Infrapatellar fat pad",
                 "Meniscopatellar ligament", "Iliotibial tract"),
        rigid=("Patella",),
        # Ends on the femur itself.
        stays=("Adductor magnus",),
        roles={**{x: "extensor" for x in ("Rectus femoris muscle", "Vastus lateralis muscle", "Vastus intermedius muscle", "Vastus medialis muscle")},
               # Not the sartorius: it bends the knee, but the source draws it 16 mm in front of the axis, where it cannot shorten.
               **{x: "flexor" for x in ("Long head of biceps femoris", "Short head of biceps femoris", "Semimembranosus muscle", "Semitendinosus muscle",
                                        "Gracilis muscle", "Popliteus muscle", "Medial head of gastrocnemius",
                                        "Lateral head of gastrocnemius", "Plantaris muscle")}}),
    # sliding: muscle -> what it shares a tendon with, None if it has its own, all of them where they slide as one; straight: no sheath holds it to the bones.
    "ankle": dict(
        area="lower", height=.0865, beside=0, still="Tibia", fixed=("Tibia", "Fibula"),
        moving=("Talus", "Calcaneus", "Navicular bone", "Cuboid bone", "Medial cuneiform bone", "Intermediate cuneiform bone", "Lateral cuneiform bone",
                "First metatarsal bone", "Second metatarsal bone", "Third metatarsal bone", "Fourth metatarsal bone", "Fifth metatarsal bone"),
        segment={}, solved=(), light={}, rigid=(), stays=("Tibia", "Fibula"),
        sliding={**{x: None for x in ("Tibialis anterior muscle", "Tibialis posterior muscle", "Extensor hallucis longus", "Flexor hallucis longus",
                                      "Flexor digitorum longus", "Fibularis longus muscle", "Fibularis brevis muscle", "Fibularis tertius muscle")},
                 "Extensor digitorum longus": "Tendon of extensor digitorum longus", "Tendon of extensor digitorum longus": "Extensor digitorum longus",
                 **{x: CALF for x in CALF}, "Plantaris muscle": None},
        straight=(*CALF, "Plantaris muscle"),
        carried=("Flexor retinaculum of ankle", "Inferior extensor retinaculum of ankle", "Superior fibular retinaculum"),
        roles={**{x: "flexor" for x in ("Soleus muscle", "Medial head of gastrocnemius", "Lateral head of gastrocnemius", "Tibialis posterior muscle",
                                        "Flexor digitorum longus", "Flexor hallucis longus", "Fibularis longus muscle", "Fibularis brevis muscle", "Plantaris muscle")},
               **{x: "extensor" for x in ("Tibialis anterior muscle", "Extensor hallucis longus", "Extensor digitorum longus", "Fibularis tertius muscle")}}),
    "wrist": dict(
        area="upper", height=.8655, beside=.20, still="Radius", fixed=("Radius", "Ulna", "Humerus"),
        moving=("Capitate bone", "Hamate bone", "Trapezium bone", "Trapezoid bone", "Pisiform bone", "First metacarpal bone", "Second metacarpal bone",
                "Third metacarpal bone", "Fourth metacarpal bone", "Fifth metacarpal bone", "Scaphoid bone", "Lunate bone", "Triquetrum bone"),
        segment={"Scaphoid bone": "scaphoid", "Lunate bone": "lunate", "Triquetrum bone": "triquetrum", "Pisiform bone": "pisiform"}, solved=(), light={}, rigid=(), stays=("Radius", "Ulna", "Humerus", "Brachioradialis muscle"),
        sliding={**{x: None for x in ("Flexor carpi radialis", "Palmaris longus muscle", "Flexor digitorum profundus", "Flexor pollicis longus",
                                      "Humero-ulnar head of flexor digitorum superficialis",
                                      "Extensor carpi radialis longus", "Extensor carpi radialis brevis", "Extensor digitorum", "Extensor digiti minimi", "Extensor indicis",
                                      "Extensor pollicis longus", "Extensor pollicis brevis", "Abductor pollicis longus")},
                 "Radial head of flexor digitorum superficialis": "Humero-ulnar head of flexor digitorum superficialis",
                 **{x: FCU for x in FCU}, **{x: ECU for x in ECU}},
        straight=(),
        carried=("Flexor retinaculum of wrist", "Extensor retinaculum of wrist"),
        roles={**{x: "flexor" for x in ("Flexor carpi radialis", "Palmaris longus muscle", "Humeral head of flexor carpi ulnaris", "Ulnar head of flexor carpi ulnaris",
                                        "Humero-ulnar head of flexor digitorum superficialis", "Radial head of flexor digitorum superficialis")},
               **{x: "extensor" for x in ("Extensor carpi radialis longus", "Extensor carpi radialis brevis", "Extensor digitorum",
                                          "Humeral head of extensor carpi ulnaris", "Ulnar head of extensor carpi ulnaris")}}),
}


@dataclass
class Piece:
    id: str
    english: str
    layer: str
    v: np.ndarray
    faces: np.ndarray      # triangles, wound outwards where the shape is closed
    kind: np.ndarray       # tissue per triangle
    group: str             # still, rigid, solved, light or carried
    bone: str = ""         # rigid: what it goes with
    held: dict = field(default_factory=dict)   # still/patella/moving -> vertices


ATTACHED = re.compile(r"\.([oe])\d*l$")
FIXED = .0006          # metres: a ligament point, or flesh, this close to a bone is on it

CLUSTER = 6            # points within a centimetre of each other that make a place where flesh grows from bone


def sort_sliding(plan, pieces, by, patches):
    """Gives every piece of the ankle or wrist its group, its bone and its attachments."""
    for name in (*plan["sliding"], *plan["carried"], *plan["fixed"], *plan["moving"], *plan["stays"]):
        assert name in by, name
    surface = {n: Surface(by[n].v, by[n].faces) for n in (*plan["fixed"], *plan["moving"])}
    goes = {n: "" if n in plan["fixed"] else plan["segment"].get(n, "moving") for n in surface}
    far = lambda points, n, reach: np.array([(surface[n].bvh.find_nearest(p, reach)[3] or reach) if surface[n].bvh.find_nearest(p, reach)[0] is not None else reach for p in points])
    for p in pieces:
        name, low, high = p.english, p.v[:, 2].min(), p.v[:, 2].max()
        if name in plan["stays"] or low > plan["height"] + .02 and name not in plan["sliding"]:
            p.group = "still"
        elif name in plan["sliding"]:
            p.group = "light"
            base = re.sub(r"^((?:Humeral|Ulnar|Radial|Humero-ulnar) head|Tendon) of (.)", lambda m: m[2].upper(), name)
            for side, letter in (("still", "o"), ("moving", "e")):
                held = np.zeros(0, int)
                for label, points in patches.items():
                    if ATTACHED.search(label)[1] == letter and label.rsplit(".", 1)[0] in (name, base):
                        points = points * [-1, 1, 1] if points[:, 0].mean() < 0 else points
                        d = np.array([np.linalg.norm(points - x, axis=1).min() for x in p.v])
                        held = np.union1d(held, np.flatnonzero(d < TOUCH / 2))
                p.held[side] = held
            # Flesh that lies on the still bone above the joint grows from it, whether or not the source marks the place.
            red = np.setdiff1d(p.faces[p.kind == "muscle"], p.faces[p.kind == "tendon"])
            red = red[p.v[red, 2] > plan["height"] + .14]
            on = np.min([far(p.v[red], n, .01) for n in plan["fixed"]], 0) < FIXED if len(red) else np.zeros(0, bool)
            top = np.flatnonzero(p.v[:, 2] > high - .008) if high > plan["height"] + .06 and (p.kind == "muscle").any() else []
            on = np.union1d(p.held["still"], red[on]).astype(int)
            # Only where points lie close together: a lone one would hold back all the flesh round it, which in life slides past.
            on = on[[(np.linalg.norm(p.v[on] - p.v[i], axis=1) < .01).sum() >= CLUSTER for i in on]] if len(on) else on
            p.held["still"] = np.setdiff1d(np.union1d(on, top), p.held["moving"]).astype(int)
            if name == "Calcaneal tendon":
                p.held["moving"] = np.flatnonzero(far(p.v, "Calcaneus", .01) < FIXED)
            if len(p.held["moving"]) and plan["segment"]:     # each place goes with the bone it is on
                off = {n: far(p.v[p.held["moving"]], n, .03) for n in plan["moving"] if goes[n] in ("moving", "pisiform")}   # no forearm muscle ends on the other three
                on = np.array([goes[n] for n in off])[np.argmin(list(off.values()), 0)]
                p.held = {"still": p.held["still"], **{s: p.held["moving"][on == s] for s in np.unique(on)}}
            print("HELD", name, {k: len(x) for k, x in p.held.items()}, "of", len(p.v), flush=True)
        elif name in plan["carried"]:
            p.group = "carried"
        elif name in surface:
            p.group, p.bone = "rigid", goes[name]
        elif p.layer != "muscle" and p.layer != "bone":
            on = {goes[n] for n in surface if (far(p.v, n, .01) < .0015).any()}
            p.group = "carried" if len(on) > 1 else "still" if on == {""} else "rigid"
            p.bone = next(iter(on), "moving") or "moving"
        else:
            assert high < plan["height"] or low > plan["height"], f"{name} crosses the joint and has no place"
            p.group = "rigid" if high < plan["height"] else "still"


def extract(joint):
    import bpy
    sys.path.insert(0, str(ROOT / "scripts"))
    from z_anatomy_surfaces import classify_surface
    plan = JOINTS[joint]
    known = json.loads((ROOT / "public/anatomy/3d/manifest.json").read_text())["structures"]
    objects = {"za-" + hashlib.sha256(o.name.encode()).hexdigest()[:12]: o for o in bpy.data.objects}

    def world(o):
        v = np.empty(len(o.data.vertices) * 3)
        o.data.vertices.foreach_get("co", v)
        m = np.array(o.matrix_world)
        return v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]

    pieces = []
    light = {name: ends for _, members in plan["light"].values() for name, ends in members.items()}
    for s in known:
        if s["side"] != "left" or plan["area"] not in s["areas"]:
            continue
        o, name = objects[s["id"]], s["english"]
        v = world(o)
        if v[:, 0].max() < plan["beside"]:                    # on the trunk, beside a hanging arm
            continue
        o.data.calc_loop_triangles()
        tris = o.data.loop_triangles
        faces = np.array([t.vertices for t in tris])
        slots = [classify_surface(x.material.name if x.material else "", s["layer"]) for x in o.material_slots]
        kind = np.array([slots[t.material_index] if t.material_index < len(slots) else s["layer"] for t in tris])
        if volume(v, faces) < 0:                              # the left side is a mirrored copy
            faces = faces[:, ::-1]
        if "sliding" in plan:
            pieces.append(Piece(s["id"], name, s["layer"], v, faces, kind, "", "moving"))
            continue
        group = ("solved" if name in plan["solved"] else "light" if name in light else "carried" if name in plan["carried"] else
                 "still" if name in plan.get("stays", ()) else "rigid" if name in plan["rigid"] or v[:, 2].max() < plan["height"] else "still")
        assert group != "still" or name in (plan["still"], *plan.get("stays", ())) or v[:, 2].min() > plan["height"], f"{name} crosses the joint and has no place"
        pieces.append(Piece(s["id"], name, s["layer"], v, faces, kind, group, "patella" if name == "Patella" else "moving"))
    by = {p.english: p for p in pieces}
    if "sliding" in plan:
        sort_sliding(plan, pieces, by, {o.name: world(o) for o in bpy.data.objects if o.type == "MESH" and ATTACHED.search(o.name)})
        path = ROOT / f".data/motion/{joint}-pieces.pickle"
        path.write_bytes(pickle.dumps(dict(joint=joint, pieces=pieces)))
        return pieces
    for wanted in (*plan["solved"], *light, *plan["carried"], *plan["rigid"], plan["still"], *plan["moving"]):
        assert wanted in by, wanted

    def patch(name):
        p = world(bpy.data.objects[name])
        # A few left patches are filed on the right side.
        return p * [-1, 1, 1] if p[:, 0].mean() < 0 else p

    bones = {n: Surface(by[n].v, by[n].faces) for n in (plan["still"], *plan["moving"])}
    for name, ends in light.items():
        m, taken = by[name], np.zeros(0, int)
        for side in ("still", "patella", "moving"):
            held = np.zeros(0, int)
            for label in ends.get(side, ()):
                p = patch(label)
                d = np.array([np.linalg.norm(p - x, axis=1).min() for x in m.v])
                held = np.union1d(held, np.flatnonzero(d < TOUCH))
                print("PATCH", name, side, label, "nearest mm", round(d.min() * 1000, 1), "vertices", int((d < TOUCH).sum()), flush=True)
            if side == "moving":
                if "beyond" in ends:
                    held = np.union1d(held, np.flatnonzero(m.v[:, 2] < plan["height"] - ends["beyond"]))
                if "end" in ends:
                    held = np.union1d(held, np.flatnonzero(m.v[:, 2] < m.v[:, 2].min() + ends["end"]))
            m.held[side] = np.setdiff1d(held, taken)
            taken = np.union1d(taken, held)
        # Flesh the source draws inside a bone where the muscle is fixed goes where that bone goes; it is out of sight either way.
        for bone, surface in bones.items():
            i, d, _ = surface.nearest(m.v, .02)
            side = "still" if bone == plan["still"] else "patella" if bone == "Patella" else "moving"
            sunk = np.setdiff1d(i[d < -.0002], taken)
            fixed = m.v[m.held[side]]
            if "patella" not in ends and len(sunk) and len(fixed):   # not where a tendon only passes the bone: there it slides
                sunk = sunk[[np.linalg.norm(fixed - x, axis=1).min() < .03 for x in m.v[sunk]]]
            if "patella" in ends and side == "still":         # behind the kneecap it is the kneecap's tendon, which leaves the femur
                top, height = by["Patella"].v[:, 2].max(), m.v[sunk, 2]
                m.held["patella"] = np.union1d(m.held["patella"], sunk[height < top + .005])
                sunk = sunk[height > top + .06]               # just above it, flesh glides down over the femur with the kneecap
                # Below its tip the tendon has left the kneecap and turns towards the shin.
                m.held["patella"] = m.held["patella"][m.v[m.held["patella"], 2] > by["Patella"].v[:, 2].min() + .0025]
                taken = np.union1d(taken, m.held["patella"])
            m.held[side] = np.union1d(m.held[side], sunk)
            taken = np.union1d(taken, sunk)
        print("HELD", name, {k: len(x) for k, x in m.held.items()}, "of", len(m.v), flush=True)
        assert len(m.held["still"]) >= 3 and len(m.held["moving"]) >= 3 or name.startswith("Vastus"), name
    path = ROOT / f".data/motion/{joint}-pieces.pickle"
    path.write_bytes(pickle.dumps(dict(joint=joint, pieces=pieces)))
    return pieces


def bone_shares(piece, bones):
    """How much of each bone's movement every point of a ligament or capsule takes: all of it where it is fixed, eased between.
    bones: name -> Surface."""
    near = np.stack([np.abs(s.nearest(piece.v)[1]) for s in bones.values()], 1) + .0003
    w = near ** -3.
    return dict(zip(bones, (w / w.sum(1, keepdims=True)).T))


def load_joint(joint):
    sys.modules["joint_source"] = sys.modules[__name__]
    return pickle.loads((ROOT / f".data/motion/{joint}-pieces.pickle").read_bytes())["pieces"]


if __name__ == "__main__":
    sys.modules["joint_source"] = sys.modules[__name__]
    Piece.__module__ = "joint_source"
    for joint in [a for a in sys.argv[sys.argv.index("--") + 1:] if a in JOINTS]:
        pieces = extract(joint)
        for group in ("still", "rigid", "solved", "light", "carried"):
            own = [p.english for p in pieces if p.group == group]
            print(joint, group.upper(), len(own), own if group != "rigid" or "--list" in sys.argv else "")
