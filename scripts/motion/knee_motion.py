"""Where the left tibia and patella are as the knee bends. Turns and shifts of the source bones, femur still.

.data/motion/blender.sh --python-exit-code 1 --python scripts/motion/knee_motion.py -- [--check]

Tibia: MRI of six unloaded cadaver knees (Iwaki 2000, PubMed 11132285). The medial condyle keeps its place on the tibia, so
the tibia swings about the line through the centres of the two posterior condyles and turns inwards about the medial one:
about 5 degrees early on, little until 45, about 20 at 110. Loaded knees turn less (Victor 2010, PubMed 19890990).
Patella: its tendon keeps its length (DeFrate 2007, PubMed 17070815), the quadriceps draws it up along the thigh and the groove
of the femur holds it out. It lies where those three are in balance. No figure was found for how far it tips, so the tip that
comes out of this is an estimate.
"""
import math, sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from elbow_source import Surface, rotation, simplex_search
from joint_source import load_joint

# The MRI study describes the turn up to 110, but on this model the kneecap has no place past about 80 where it rests on the
# femur, clears the tibia, and its tendon both keeps its length and leans back. Between 70 and 80 the vastus medialis slips off the
# edge of the groove all at once. So 80 is solved, as the neighbour of 70, but the slider ends at 70.
ANGLES = [0, 10, 20, 30, 40, 50, 60, 70, 80]
LAST = 70
INWARD = ([0, 10, 45, 110], [0, 5, 6, 20])
ROOM = .0001                         # metres the kneecap keeps from the tibia
STIFF = 80000
STEADY, EVEN = .03, .4              # how much it keeps to its pace on the way, and then to the mean of the places around it
STRETCH = .018                       # how much the tendon may give before it pulls: with the stops' own give, under 2 %
BESIDE = np.array([1., 0, 0])       # x: to the left, y: to the back, z: up


def smooth(x, xs, ys):
    """Through the points without overshoot, level at both ends (monotone cubic)."""
    xs, ys = np.array(xs, float), np.array(ys, float)
    h, d = np.diff(xs), np.diff(ys) / np.diff(xs)
    m = np.r_[d[0], [2 * a * b / (a + b) if a * b > 0 else 0 for a, b in zip(d[:-1], d[1:])], d[-1]]
    i = int(np.clip(np.searchsorted(xs, x, "right") - 1, 0, len(h) - 1))
    t = np.clip((x - xs[i]) / h[i], 0, 1)
    return float((2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i]
                 + (3 * t**2 - 2 * t**3) * ys[i + 1] + (t**3 - t**2) * h[i] * m[i + 1])


def ball(points):
    """Centre and radius of the sphere that fits best."""
    a = np.c_[2 * points, np.ones(len(points))]
    x = np.linalg.lstsq(a, (points ** 2).sum(1), rcond=None)[0]
    return x[:3], math.sqrt(x[3] + x[:3] @ x[:3])


class Knee:
    def __init__(self, pieces):
        by = {p.english: p for p in pieces}
        self.femur = by["Femur"].v
        self.bone = Surface(by["Femur"].v, by["Femur"].faces)
        self.tibia, self.patella = by["Tibia"].v, by["Patella"].v
        self.shin = Surface(by["Tibia"].v, by["Tibia"].faces)
        low = self.femur[self.femur[:, 2] < .475]
        middle = (low[:, 0].min() + low[:, 0].max()) / 2
        self.centres, self.radii = [], []
        for side in (-1, 1):                                  # medial, then lateral: the backs of the condyles are round
            own = low[(low[:, 0] - middle) * side > .008]
            back = own[own[:, 1] > np.quantile(own[:, 1], .55)]
            for _ in range(8):                                # leave out what is not on the round part
                c, r = ball(back)
                off = np.abs(np.linalg.norm(back - c, axis=1) - r)
                back = back[off <= max(np.quantile(off, .9), .0015)]
            self.centres.append(c), self.radii.append(r)
        self.medial, self.lateral = self.centres
        self.axis = (self.lateral - self.medial) / np.linalg.norm(self.lateral - self.medial)
        shaft = self.tibia[self.tibia[:, 2] < .15].mean(0) - self.tibia[self.tibia[:, 2] > .40].mean(0)
        self.down = shaft / np.linalg.norm(shaft)
        # Joint surfaces: what faces the femur in the source, in each half.
        plateau = self.tibia[self.tibia[:, 2] > .405]
        gap = self.bone.nearest(plateau)[1]
        self.halves = [plateau[((plateau[:, 0] - middle) * s > .006) & (gap < .012)] for s in (-1, 1)]
        self.gaps = [self.near(h) for h in self.halves]
        # The tendon runs from the tip of the patella to the bump on the tibia.
        rectus = by["Rectus femoris muscle"]
        self.tip = self.patella[self.patella[:, 2] < self.patella[:, 2].min() + .004].mean(0)
        self.bump = rectus.v[rectus.held["moving"]].mean(0)
        self.tendon = np.linalg.norm(self.tip - self.bump)
        self.top = self.patella[self.patella[:, 2] > self.patella[:, 2].max() - .004].mean(0)
        front = self.femur[(self.femur[:, 2] > .62) & (self.femur[:, 2] < .66)]
        self.pull = np.array([front[:, 0].mean(), front[:, 1].min() - .015, .64])      # where the quadriceps draws it to
        self.face_gap = self.bone.nearest(self.patella)[1].min()

    def near(self, points):
        return float(np.sort(self.bone.nearest(points)[1])[:6].mean())

    def tibia_pose(self, degrees):
        swing = rotation(self.axis, degrees * self.way)
        inward = smooth(degrees, *INWARD)
        turn = swing @ rotation(self.down, inward * self.inward)
        # The front of the condyles is flatter than their backs, so the gap is kept by easing the tibia along the shaft and tilting it.
        ahead = np.cross(self.axis, self.down)
        def place(p):
            r = swing @ rotation(ahead, p[1] * 1000) @ rotation(self.down, inward * self.inward)
            return r, swing @ self.down * p[0]
        def cost(p):
            r, shift = place(p)
            return sum((self.near((h - self.medial) @ r.T + self.medial + shift) - g) ** 2 for h, g in zip(self.halves, self.gaps)) * 1e6
        p = simplex_search(cost, [0., 0.], .001, rounds=50)[0] if degrees else np.zeros(2)
        r, shift = place(p)
        return r, self.medial, shift, inward

    way, inward = 1, 1                                       # which way round the axis is a bend, and which an inward turn

    def patella_pose(self, tibia, guess, steady=0.):
        r, centre, shift = tibia[:3]
        bump = r @ (self.bump - centre) + centre + shift
        middle = self.patella.mean(0)
        def cost(p):
            q = rotation(BESIDE, p[0] * 1000)
            at = middle + p[1:]
            here = (self.patella - middle) @ q.T + at
            off = self.bone.nearest(here)[1] - self.face_gap
            sunk = np.minimum(np.r_[off, self.off_shin(here, tibia) - ROOM], 0)
            long = max(np.linalg.norm(q @ (self.tip - middle) + at - bump) - self.tendon * (1 + STRETCH), 0)
            # A steady pull, pressed onto the femur, against stiff stops that give a hundredth of a millimetre.
            return np.linalg.norm(q @ (self.top - middle) + at - self.pull) + steady * np.linalg.norm(p - guess) + 3 * max(off.min(), 0) + STIFF * (long ** 2 + (sunk ** 2).sum())
        p = np.array(guess, float)
        for step in (.006, .003, .001):
            p = simplex_search(cost, p, step, rounds=200)[0]
        return rotation(BESIDE, p[0] * 1000), middle, p[1:], p

    def off_shin(self, points, tibia):
        """How far points are from the tibia as it stands."""
        r, centre, shift = tibia[:3]
        return self.shin.nearest((points - centre - shift) @ r + centre)[1]

    def poses(self, angles=ANGLES):
        """{degrees: dict(tibia=(turn, centre, shift), patella=(turn, centre, shift), inward=, tip=)}"""
        # One walk in steps of five, whatever is asked for: each place starts from the one before, so another walk could end elsewhere.
        walk, shins = [np.zeros(4)], [self.tibia_pose(a) for a in range(0, ANGLES[-1] + 1, 5)]
        for shin in shins[1:]:
            pace = walk[-1] - walk[-2] if len(walk) > 1 else 0
            walk.append(self.patella_pose(shin, walk[-1] + pace * .8, STEADY)[3])
        # The stops let it wait and then lurch. Twice more, drawn to the middle of a straight line through its neighbours.
        for _ in range(2):
            steps, x = np.arange(len(walk)), np.array(walk)
            near = [np.abs(steps - i) <= min(3, len(walk) - 1 - i, i) if 0 < i < len(walk) - 1 else np.abs(steps - i) <= 2 for i in steps]
            line = [[np.polyval(np.polyfit(steps[n], column[n], 1), i) for column in x.T] for i, n in zip(steps, near)]
            walk[1:] = [self.patella_pose(shin, np.array(line[i]), EVEN)[3] for i, shin in enumerate(shins) if i]
        found = {}
        for a in angles:
            t = self.tibia_pose(a)
            x = np.array([np.interp(a / 5, range(len(walk)), column) for column in np.transpose(walk)])
            found[a] = dict(tibia=t[:3], patella=(rotation(BESIDE, x[0] * 1000), self.patella.mean(0), x[1:]), inward=t[3], tip=x[0] * 1000)
        return {a: found[a] for a in angles}


def carry(points, pose):
    turn, centre, shift = pose
    return (points - centre) @ turn.T + centre + shift


def check(knee):
    print("CONDYLES mm medial", np.round(knee.medial * 1000, 1), "r", round(knee.radii[0] * 1000, 1), "lateral", np.round(knee.lateral * 1000, 1), "r", round(knee.radii[1] * 1000, 1))
    poses = knee.poses()
    def deepest(p):
        return -knee.bone.nearest(p)[1].min()
    base = [deepest(knee.tibia[knee.tibia[:, 2] > .39]), deepest(knee.patella)]
    print("source overlap mm", np.round(np.array(base) * 1000, 2), "tendon mm", round(knee.tendon * 1000, 1))
    lines, bad = [], []
    for a, pose in poses.items():
        turn, centre, shift = pose["tibia"]
        head = carry(knee.tibia[knee.tibia[:, 2] > .39], pose["tibia"])
        over = deepest(head) - base[0], deepest(carry(knee.patella, pose["patella"])) - base[1]
        clear = knee.off_shin(carry(knee.patella, pose["patella"]), pose["tibia"]).min()
        # Condyle centres seen from the tibia: + is towards the back.
        seen = [(turn.T @ (c - centre - shift) + centre - c)[1] * 1000 for c in (knee.medial, knee.lateral)]
        tip, bump = carry(knee.tip[None], pose["patella"])[0], carry(knee.bump[None], pose["tibia"])[0]
        length = np.linalg.norm(tip - bump) / knee.tendon
        shaft = turn @ -knee.down
        string = (tip - bump) / np.linalg.norm(tip - bump)
        side = np.cross(shaft, turn @ BESIDE)
        lean = math.degrees(math.asin(np.clip(string @ side, -1, 1))) * (1 if (turn @ np.array([0, -1., 0])) @ side > 0 else -1)
        # Lever: from the tendon's line to the axis through the condyles.
        n = np.cross(string, knee.axis)
        lever = abs((bump - knee.medial) @ n) / np.linalg.norm(n) * 1000
        print(f"{a:4d}: overlap tibia {over[0]*1000:5.2f} patella {over[1]*1000:5.2f}, patella off tibia {clear*1000:5.1f} | inward {pose['inward']:5.1f} | medial back {seen[0]:5.1f} lateral back {seen[1]:5.1f} | patella tip {pose['tip']:6.1f} tendon {length:.3f} lean forward {lean:5.1f} lever {lever:.1f}")
        for ok, what in ((over[0] <= .001, "tibia overlap"), (over[1] <= .001, "patella overlap"), (clear >= 0, "patella against tibia"), (abs(seen[0]) <= 3, "medial condyle moved"),
                         (abs(length - 1) <= .02, "tendon length"), (a < 10 or seen[1] > 0, "lateral condyle not back"),
                         (a < 60 or lean < 0, "tendon should lean back")):
            if not ok:
                bad.append(f"{what} at {a}")
        lines.append(lean)
    # In vivo the tendon leans forward until about 60 degrees (DeFrate 2007). In the source model it is almost upright to begin
    # with, so it passes upright much earlier, near 15: a difference of the model, kept and written down, not tuned away.
    print("LEVER measured in vivo at 0/20/40/60 degrees (Hosseinzadeh 2020): 42.6 39.9 37.7 36.2 mm")
    assert abs(np.interp(110, *INWARD) - 20) <= 1 and min(p["inward"] for p in poses.values()) >= 0
    foot = knee.tibia[knee.tibia[:, 2] < .1].mean(0)
    assert carry(foot[None], poses[50]["tibia"])[0][1] > foot[1] + .1, "bending must take the foot back"
    front = np.array([0, -1., 0])
    toes = poses[ANGLES[-1]]["tibia"][0] @ front
    axis_part = toes @ BESIDE
    assert axis_part < 0, "the turn must be inwards"
    print("NOT MET", bad)
    return bad


if __name__ == "__main__":
    knee = Knee(load_joint("knee"))
    bad = check(knee)
    assert not bad, bad
