"""Quasi-static soft muscle: a cube lattice around the mesh, solved by projective dynamics.

Every tetrahedron wants its rest shape shortened or lengthened along the line of pull, and its rest volume.
The line of pull is the gradient of a harmonic field from origin to insertion: a simulation convention, not
measured fibre anatomy. The belly takes up the change in length; tendon keeps its own.
"""
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

import numpy as np

from elbow_source import Surface

np.seterr(all="ignore")  # Accelerate raises spurious float flags in matmul; results are checked with isfinite
CUBE = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]])
TETS = (np.array([[0, 1, 2, 4], [3, 2, 1, 7], [5, 1, 4, 7], [6, 4, 2, 7], [1, 2, 4, 7]]),
        np.array([[1, 0, 5, 3], [2, 0, 3, 6], [4, 0, 6, 5], [7, 3, 5, 6], [0, 3, 6, 5]]))
# Against the belly's resistance to changing shape, which is 1.
VOLUME, TENDON, CONTACT, ATTACH = 100., 80., 4., 600.
LAYER = -.6    # tendon is this much softer than belly across the pull, so its layers can slide and bend
CORD = 400.    # tendon against being stretched along the pull
LOOSE, NEAR = .03, .007  # tissue beside `loose` vertices: how firmly it keeps its shape, and metres to where that starts to fade
FASCIA = .03   # sideways hold of the sleeve around a muscle
SLACK = .1     # tendon pushes back this much less than it pulls
EVEN = .5      # 1: every bundle of a head shortens alike; 0: each follows its own length, so a strap can bend
GLIDE = .93    # momentum of the iteration
LOOK = 40      # iterations between two checks that the shapes have come to rest
REACH = .02  # metres: how far a surface looks for a neighbour


@dataclass
class Report:
    converged: bool
    iterations: int
    move: float     # metres, what 99 in 100 nodes stayed under during the last LOOK iterations
    most: float     # metres, the same for the node that went furthest
    overlap: float  # metres, deepest overlap beyond the source model


class Collider:
    """A closed surface that others may not enter further than they do in the source model."""

    def __init__(self, v, faces, name=""):
        self.name, self.rest, self.faces, self.x = name, v, faces, v.copy()

    def surface(self):
        return self.x


def scatter_matrix(tets, K, n):
    H = np.zeros((n, n))
    np.add.at(H, (tets[:, :, None], tets[:, None, :]), K)
    return H


def occupancy(v, faces, low, cell, size, fine=3):
    """How full each cube is. A finer grid marks the surface, then the outside is flooded from the border."""
    t = v[faces]
    steps = int(np.ceil(np.linalg.norm(t - np.roll(t, 1, 1), axis=2).max() / cell * fine * 1.5)) + 1
    shape = size * fine
    shell = np.zeros(shape, bool)
    for i in range(steps + 1):
        for j in range(steps + 1 - i):
            at = ((np.array([i, j, steps - i - j]) / steps @ t - low) / cell * fine).astype(int)
            shell[tuple(at.T)] = True
    outside = np.zeros(shape + 2, bool)
    outside[[0, -1]] = outside[:, [0, -1]] = outside[:, :, [0, -1]] = True
    open_space = np.pad(~shell, 1, constant_values=True)
    count = 0
    while count != (count := outside.sum()):
        for axis in range(3):
            for way in (1, -1):
                outside |= np.roll(outside, way, axis) & open_space
    solid = np.where(shell, .5, 1.) * ~outside[1:-1, 1:-1, 1:-1]
    return solid.reshape(size[0], fine, size[1], fine, size[2], fine).mean((1, 3, 5))


def scatter(index, values, n):
    return np.stack([np.bincount(index.ravel(), values[..., k].ravel(), n) for k in range(3)], 1)


class SoftBody:
    def __init__(self, v, faces, tendon_mask, origin, insertion, cell=.003, *, name="", group=None, taper=None, hold=None, start=None, loose=(), via=(), attach=ATTACH):
        """tendon_mask: per vertex. group: per vertex, heads that shorten on their own. taper: see `shortening`.
        start: the part of the origin the line of pull runs from, if not all of it.
        via: vertices held by a third bone on the way, such as the kneecap.
        attach: how firmly the attached surface is held.
        loose: attached vertices with loose tissue beside them, so that the flesh above can slide past.
        hold: per vertex, how much fascia keeps its cross-section from drifting sideways, 0 to 1."""
        self.name, self.rest, self.faces, self.h, self.taper, self.even = name, v, faces, cell, taper, EVEN
        self.held_vertices = np.r_[origin, insertion, via].astype(int)
        self.untouched = self.held_vertices                   # these are not pushed out of what they lie in
        self.group = group = np.zeros(len(v), int) if group is None else group
        low = v.min(0) - cell * 1.01
        size = np.ceil((v.max(0) - low) / cell).astype(int) + 2
        filled = occupancy(v, faces, low, cell, size)
        cells = np.argwhere(filled > 0)
        fill = filled[filled > 0]

        key = lambda c: (c[..., 0] * size[1] + c[..., 1]) * size[2] + c[..., 2]
        corner = key(cells[:, None] + CUBE)
        ids, corner = np.unique(corner, return_inverse=True)
        corner = corner.reshape(-1, 8)
        self.nodes = low + np.stack([ids // size[2] // size[1], ids // size[2] % size[1], ids % size[2]], 1) * cell
        n = len(self.nodes)

        # Surface vertices ride on the cube they start in.
        lookup = {k: i for i, k in enumerate(key(cells))}
        at = (v - low) / cell
        home = at.astype(int)
        local = at - home
        self.ride = corner[[lookup[k] for k in key(home)]]
        self.weight = np.prod(np.where(CUBE[None], local[:, None], 1 - local[:, None]), 2)

        odd = cells.sum(1) % 2
        tets = np.concatenate([corner[odd == p][:, TETS[p]].reshape(-1, 4) for p in (0, 1)])
        owner = np.concatenate([np.repeat(np.flatnonzero(odd == p), 5) for p in (0, 1)])
        edges = (self.nodes[tets[:, 1:]] - self.nodes[tets[:, :1]]) / cell
        inverse = np.linalg.inv(edges)                       # rows of `edges` are edge vectors
        size_of = np.abs(np.linalg.det(edges)) / 6
        self.tets = tets
        self.grad = np.concatenate([-inverse.sum(2, keepdims=True), inverse], 2)  # (m,3,4): dN/dX

        # Tissue and head of each tetrahedron come from the nearest surface vertices.
        middle = self.nodes[tets].mean(1)
        tendon, head = np.empty(len(tets)), np.empty(len(tets), int)
        for i in range(0, len(tets), 2000):
            d = ((middle[i:i + 2000, None] - v[None]) ** 2).sum(2)
            close = np.argpartition(d, 6, 1)[:, :6]
            tendon[i:i + 2000] = np.asarray(tendon_mask, float)[close].mean(1)
            head[i:i + 2000] = group[np.argmin(d, 1)]
        self.tendon, self.head = np.clip(tendon * 1.5 - .25, 0, 1), head
        self.amount = size_of * np.maximum(fill[owner], .1)
        easy = 1.
        if len(loose):                                        # it still keeps its volume, or it would collapse into a torn flap
            far = np.sqrt(((middle[:, None] - v[loose][None]) ** 2).sum(2)).min(1)
            easy = LOOSE ** np.clip(2 - far / NEAR, 0, 1)
        self.stiff = self.amount * (1 + LAYER * self.tendon) * easy

        self.held = np.zeros(n, int)                          # 1 origin, 2 insertion
        self.held[self.ride[origin if start is None else start].ravel()] = 1
        free_end = self.ride[insertion].ravel()
        self.held[free_end[self.held[free_end] == 0]] = 2
        self.ends = tuple(np.asarray(end, int) for end in (origin, insertion, via))
        self.goal = v.copy()                                  # where the attached vertices belong now

        # Constant left side: elasticity, volume and the springs that hold the attached surface.
        a, b, c = (v[faces[:, i]] for i in range(3))
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 6
        self.patch = np.bincount(faces.ravel(), np.repeat(area, 3), len(v)) / cell ** 2
        self.patch = np.clip(self.patch, .05, 2)
        self.glue = np.zeros(len(v))                          # only the attached surface is held, not the flesh above it
        self.glue[self.held_vertices] = attach * self.patch[self.held_vertices]
        self.sleeve, self.home = None, v
        if hold is not None:                                  # cross-sections about 12 mm apart, per head
            sheets, self.rows, count = np.full(len(v), -1), [], 0
            for g in np.unique(group):
                mine = np.flatnonzero((group == g) & (hold > 0))
                far = np.linalg.svd(v[mine] - v[mine].mean(0), full_matrices=False)[2][0]
                t = v[mine] @ far
                cut = np.unique(((t - t.min()) / .012).astype(int), return_inverse=True)[1]
                sheets[mine] = cut + count
                self.rows.append(np.arange(count, count + cut.max() + 1))
                count += cut.max() + 1
            weight = np.zeros((count, len(v)))
            weight[sheets[sheets >= 0], np.flatnonzero(sheets >= 0)] = (self.patch * hold)[sheets >= 0]
            self.sleeve = FASCIA * weight.sum(1)              # strength per cross-section
            self.middle = weight / weight.sum(1, keepdims=True)
        self.patch = CONTACT * self.patch
        K = np.einsum("mki,mkj,m->mij", self.grad, self.grad, self.stiff + VOLUME * self.amount)
        H = np.zeros((n, n), "f")
        np.add.at(H, (tets[:, :, None], tets[:, None, :]), K)
        lap = H + (TENDON - 1) * scatter_matrix(tets, K * self.tendon[:, None, None], n)
        np.add.at(H, (self.ride[:, :, None], self.ride[:, None, :]),
                  self.weight[:, :, None] * self.weight[:, None, :] * self.glue[:, None, None])
        f = np.flatnonzero(self.held == 0)
        u = np.zeros(n)
        u[self.held == 2] = 1
        block = lap[np.ix_(f, f)]
        block[np.diag_indices(len(f))] += 1e-6
        u[f] = np.linalg.solve(block, -lap[np.ix_(f, np.flatnonzero(self.held == 2))].sum(1))
        assert np.isfinite(u).all(), name
        self.along = u
        pull = np.einsum("mki,mi->mk", self.grad, u[tets])
        length = np.linalg.norm(pull, axis=1, keepdims=True)
        self.pull = np.where(length > 1e-9, pull / np.maximum(length, 1e-9), [0, 0, 1])
        self.u = u[tets].mean(1)
        # Flesh that joins the two bones directly has no room for a tendon: it must be able to stretch.
        reach = np.clip((cell / np.maximum(length[:, 0], 1e-9) - .03) / .04, 0, 1)
        self.tendon *= reach
        self.stiff = self.amount * (1 + LAYER * self.tendon) * easy
        # Tendon resists being stretched along the pull but bends freely, like a strap.
        self.cord = self.amount * self.tendon * CORD * (length[:, 0] > 1e-9)
        self.lead = np.einsum("mji,mj->mi", self.grad, self.pull)
        np.add.at(H, (tets[:, :, None], tets[:, None, :]), self.lead[:, :, None] * self.lead[:, None, :] * self.cord[:, None, None])
        self.H, self.braced = (np.flatnonzero(H), H[H != 0]), None   # mostly zeros: the full table is large
        self.belly = self.amount * (1 - self.tendon) * (length[:, 0] > 1e-9)

        self.x = self.nodes.copy()
        self.turn = np.tile([1., 0, 0, 0], (len(tets), 1))
        self.reach, self.press, self.facing = {}, {}, {}

    def brace(self, touching):
        """Contact springs only where the surface is close to a neighbour: elsewhere they would act like syrup."""
        if self.braced is not None:                           # slow to redo, so keep it while it still fits
            missing, idle = (touching & ~self.braced).sum(), (self.braced & ~touching).sum()
            if max(missing, idle) <= .1 * touching.sum():
                return
        t = np.flatnonzero(touching)
        self.inverse = None
        H = np.zeros((len(self.nodes),) * 2, "f")
        H.ravel()[self.H[0]] = self.H[1]
        np.add.at(H, (self.ride[t][:, :, None], self.ride[t][:, None, :]),
                  self.weight[t][:, :, None] * self.weight[t][:, None, :] * self.patch[t][:, None, None])
        self.inverse, self.braced = np.linalg.inv(H), touching
        assert np.isfinite(self.inverse).all(), self.name
        if self.sleeve is not None:                           # how each cross-section's centre answers a force
            nodes = np.stack([np.bincount(self.ride.ravel(), (self.weight * row[:, None]).ravel(), len(self.nodes)) for row in self.middle])
            self.lever, self.average = (self.inverse @ nodes.T.astype("f")).astype("d"), nodes
            self.answer = nodes @ self.lever

    def surface(self, x=None):
        return np.einsum("ni,nik->nk", self.weight, (self.x if x is None else x)[self.ride])

    def volume(self, x=None):
        s = self.surface(x)
        a, b, c = (s[self.faces[:, i]] - s.mean(0) for i in range(3))
        return float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6)

    def deform(self):
        return np.einsum("mik,mji->mkj", self.x[self.tets], self.grad) / self.h

    def stretch(self, F=None):
        F = self.deform() if F is None else F
        return np.linalg.norm(np.einsum("mkj,mj->mk", F, self.pull), axis=1)

    def shortening(self, F, tension):
        """Wanted stretch along the pull: each head shares its present length change over its belly."""
        now = self.stretch(F)
        want = np.ones(len(now))
        share = np.ones(len(now)) if self.taper is None else self.taper(self)
        for g in np.unique(self.head):
            w = self.belly * (self.head == g)
            change = (w * (now - 1)).sum() / max((w * share).sum(), 1e-12)
            even = 1 + change * share
            want = np.where(self.head == g, self.even * even + (1 - self.even) * now, want)
        want = np.clip(want, .3, 3) * tension
        return 1 + (want - 1) * (1 - self.tendon)

    def steady(self, dx, skin):
        """Fascia and the ligament over the biceps groove: each cross-section's centre is drawn back to where the
        bones alone would carry it. Only sideways: along the muscle it is left free."""
        home, count = self.middle @ self.home, len(self.sleeve)
        along = np.concatenate([home[np.minimum(row + 3, row[-1])] - home[np.maximum(row - 3, row[0])] for row in self.rows])
        along /= np.linalg.norm(along, axis=1)[:, None]
        side = np.eye(3) - along[:, :, None] * along[:, None]
        off = np.einsum("sij,sj->si", side, self.middle @ skin - home)
        want = self.sleeve[:, None] * (off + np.einsum("sij,sj->si", side, self.average @ dx))
        block = np.einsum("s,sij,st,tjk->sitk", self.sleeve, side, self.answer, side).reshape(3 * count, 3 * count)
        pull = np.linalg.solve(np.eye(3 * count) + block, want.ravel()).reshape(count, 3)
        return dx - self.lever @ np.einsum("sij,sj->si", side, pull)

    def step(self, tension, push):
        F = self.deform()
        lam = self.shortening(F, tension)
        side = lam ** -.5
        A = side[:, None, None] * np.eye(3) + (lam - side)[:, None, None] * self.pull[:, :, None] * self.pull[:, None, :]
        self.turn = closest_rotation(np.einsum("mij,mkj->mik", F, A), self.turn)
        T = matrix(self.turn) @ A
        a, b, c = F[:, :, 0], F[:, :, 1], F[:, :, 2]
        cof = np.stack([np.cross(b, c), np.cross(c, a), np.cross(a, b)], 2)
        J = (a * cof[:, :, 0]).sum(1)
        volume_pull = ((J - 1) / np.maximum((cof ** 2).sum((1, 2)), .5))[:, None, None] * cof
        stress = self.stiff[:, None, None] * (F - T) + VOLUME * self.amount[:, None, None] * volume_pull
        line = np.einsum("mkj,mj->mk", F, self.pull)
        length = np.linalg.norm(line, axis=1, keepdims=True)
        excess = 1 - 1 / np.maximum(length, .05)
        taut = self.cord[:, None] * line * np.where(excess > 0, excess, SLACK * excess)
        force = scatter(self.tets, np.einsum("mkj,mji->mik", stress, self.grad) + taut[:, None] * self.lead[:, :, None], len(self.x))
        skin = self.surface()
        wanted = (skin - self.goal) * self.glue[:, None]
        for i, out, level, press, half in push or ():         # built-up pressure plus how deep the point is right now
            now = np.maximum(press + half * (level - (skin[i] * out).sum(1)), 0)
            wanted[i] -= out * (now * self.patch[i])[:, None]
        force += scatter(self.ride, self.weight[:, :, None] * wanted[:, None] / self.h, len(self.x))
        with np.errstate(all="ignore"):                       # threads do not inherit the setting above
            dx = -(self.inverse @ force.astype("f")).astype("d") * self.h
        return dx if self.sleeve is None else self.steady(dx, skin)


def matrix(q):
    w, x, y, z = q.T
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
                     2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
                     2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], 1).reshape(-1, 3, 3)


def closest_rotation(F, q, rounds=3):
    """Müller 2016: turn last iteration's rotation towards the closest one; never flips."""
    for _ in range(rounds):
        R = matrix(q)
        omega = np.cross(R, F, axis=1).sum(2) / (np.abs((R * F).sum((1, 2))) + 1e-9)[:, None]
        angle = np.linalg.norm(omega, axis=1)
        axis = omega / np.maximum(angle, 1e-12)[:, None]
        w1, v1 = np.cos(angle / 2), axis * np.sin(angle / 2)[:, None]
        w2, v2 = q[:, 0], q[:, 1:]
        q = np.c_[w1 * w2 - (v1 * v2).sum(1), w1[:, None] * v2 + w2[:, None] * v1 + np.cross(v1, v2)]
        q /= np.linalg.norm(q, axis=1)[:, None]
    return q


def near(points, other, allowed=None, trees=None):
    """Vertices within reach of a surface: index, signed distance, outward direction there.
    trees: search trees already made for the present shapes, by name."""
    trees = {} if trees is None else trees
    s = trees[other.name].v if other.name in trees else other.surface()
    box = np.flatnonzero(((points > s.min(0) - REACH) & (points < s.max(0) + REACH)).all(1))
    if not len(box):
        return box, np.zeros(0), np.zeros((0, 3))
    if other.name not in trees:
        trees[other.name] = Surface(s, other.faces)
    index, depth, out = trees[other.name].nearest(points[box], REACH, 0. if allowed is None else allowed[box])
    return box[index], depth, out


def contacts(body, others, gain=1., trees=None):
    """What presses on each surface vertex: per neighbour the vertices, the way out, the level along it to stay
    above, and the pressure. That builds up until neither is deeper in the other than in the source model."""
    points = body.surface()
    push, touching = [], np.zeros(len(points), bool)
    worst = 0.
    for other in others:
        if other.name not in body.reach:                      # source-model depth, kept once
            now, body.x, theirs, other.x = body.x, body.nodes, other.x, getattr(other, "nodes", other.rest)
            i, d, _ = near(body.surface(), other)
            body.x, other.x = now, theirs
            allowed = np.zeros(len(points))
            allowed[i] = np.minimum(d, 0)
            body.reach[other.name] = allowed
            body.press[other.name] = np.zeros(len(points))
            body.facing[other.name] = np.zeros((len(points), 3))
        i, d, out = near(points, other, body.reach[other.name], trees)
        need = body.reach[other.name][i] - d
        # A vertex pushed past the middle of a thin tendon would be sent out the far side: keep the side it came from.
        came = body.facing[other.name][i]
        lost = (d < 0) & ((came * out).sum(1) < 0)
        out[lost], need[lost] = came[lost], .001
        clear = (d > -.0003) | ~came.any(1)
        body.facing[other.name][i[clear]] = out[clear]
        touching[i] |= need > -.002
        need[np.isin(i, body.untouched)] = 0
        press = np.zeros(len(points))
        half = .5 if isinstance(other, SoftBody) else 1.
        press[i] = np.maximum(body.press[other.name][i] + gain * half * np.minimum(need, .001), 0)
        press[body.untouched] = 0
        body.press[other.name] = press
        close = (need > -.002) & ~np.isin(i, body.untouched)
        push.append((i[close], out[close], (points[i] * out).sum(1)[close] + need[close], press[i][close], half))
        worst = max(worst, float(need.max(initial=0)))
    return push, worst, touching


def solve(bodies, targets, colliders=(), *, tension=1., max_iterations=1500, tolerance=1e-4, log=None):
    """targets: per body, (origin, insertion[, via]) functions that place rest points. Starts from the present shape.
    Settled: in LOOK iterations 99 in 100 nodes moved less than `tolerance` and none ten times that.
    tension: below 1 a muscle pulls itself shorter than its path; one number, or one per body."""
    pulls = np.broadcast_to(tension, len(bodies))
    for body, places in zip(bodies, targets):
        for at, place in zip(body.ends, places):
            body.goal[at] = place(body.rest[at])
    push, worst, move, most = [None] * len(bodies), 0., np.inf, np.inf
    before = [body.x for body in bodies]
    glide = [0.] * len(bodies)
    everything, still = [*bodies, *colliders], {}            # bones do not move during a solve
    crowd = len(everything) > 1
    pool = ThreadPoolExecutor(len(bodies))                    # numpy lets go of the interpreter in the heavy parts
    if not crowd:
        bodies[0].brace(np.zeros(len(bodies[0].rest), bool))
    for iteration in range(1, max_iterations + 1):
        if crowd and iteration % 4 == 1:
            gain = max(.01, min(1, 60 / iteration) ** 1.5)         # ever gentler, so pressed surfaces come to rest
            trees = {o.name: t for o in colliders if (t := still.get(o.name))}
            found = [contacts(b, [o for o in everything if o is not b], gain, trees) for b in bodies]
            still = trees
            push, worst = [f[0] for f in found], max(f[1] for f in found)
            if iteration == 1:
                for body, f in zip(bodies, found):            # one at a time: each needs a lot of memory
                    body.brace(f[2])
        steps = list(pool.map(lambda b, pull, pressed: b.step(pull, pressed), bodies, pulls, push))
        for k, (body, dx) in enumerate(zip(bodies, steps)):
            if (dx * glide[k]).sum() < 0:                     # overshot: start again from rest
                glide[k] = 0.
            dx = glide[k] = dx + GLIDE * glide[k]
            reach = np.linalg.norm(dx, axis=1).max()
            dx = dx * min(1, 1.5 * body.h / max(reach, 1e-12))
            body.x = body.x + dx
            assert np.isfinite(reach), "solver diverged"
        if iteration % LOOK == 0:
            went = [np.linalg.norm(b.x - x, axis=1) for b, x in zip(bodies, before)]
            move, most = max(float(np.percentile(w, 99)) for w in went), max(float(w.max()) for w in went)
            before = [body.x for body in bodies]
            if log:
                log(iteration, move, worst)
            if move < tolerance and most < 10 * tolerance:
                return Report(True, iteration, move, most, worst)
    return Report(False, max_iterations, move, most, worst)


def part_surfaces(bodies, colliders, rounds=20):
    """Skin positions with the last fractions of a millimetre of overlap taken out, and what overlap is left.
    Heads that move as one body are kept apart from each other here."""
    skins = {b.name: b.surface() for b in bodies}
    worst, heads = {}, []
    for b in bodies:
        for g in np.unique(b.group):
            mine = np.flatnonzero(b.group == g)
            faces = b.faces[(b.group[b.faces] == g).all(1)] - mine[0]     # heads follow one another in the mesh
            free = ~np.isin(mine, b.held_vertices)
            heads.append((b, mine, free, Collider(b.rest[mine], faces, f"{b.name} {g}")))
    pairs = []
    for b, mine, free, skin in heads:
        for other in [h[3] for h in heads if h[3] is not skin] + list(colliders):
            now, other.x = other.x, other.rest
            i, d, _ = near(skin.rest, other)
            other.x = now
            allowed = np.zeros(len(mine))
            allowed[i] = np.minimum(d, 0)
            owner = other.name if other in colliders else other.name.rsplit(" ", 1)[0]
            pairs.append((b, mine, free, skin, other, allowed, b.facing.get(owner)))
    for turn in range(rounds + 1):
        for b, mine, _, skin in heads:
            skin.x = skins[b.name][mine]
        trees = {}
        moved = {name: x.copy() for name, x in skins.items()}
        for b, mine, free, skin, other, allowed, facing in pairs:
            i, d, out = near(skin.x, other, allowed, trees)
            need = np.where(free[i], allowed[i] - d, 0)
            worst[skin.name, other.name] = (float(need.max(initial=0)), int((need > .001).sum()))
            if facing is not None:
                came = facing[mine[i]]
                past = (d < 0) & ((came * out).sum(1) < 0)         # beyond the middle: back the way it came
                out[past] = came[past]
            push = np.clip(need, 0, .0005) * (1. if other in colliders else .5)
            np.add.at(moved[b.name], mine[i], out * push[:, None])
        if turn < rounds:
            skins = moved
    return skins, worst
