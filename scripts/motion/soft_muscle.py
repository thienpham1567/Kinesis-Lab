"""Quasi-static soft muscle: a cube lattice around the mesh, solved by projective dynamics.

Every tetrahedron wants its rest shape shortened or lengthened along the line of pull, and its rest volume.
The line of pull is the gradient of a harmonic field from origin to insertion: a simulation convention, not
measured fibre anatomy. The belly takes up the change in length; tendon keeps its own.
"""
from dataclasses import dataclass

import numpy as np

from elbow_source import signed_distance, tree

np.seterr(all="ignore")  # Accelerate raises spurious float flags in matmul; results are checked with isfinite
CUBE = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]])
TETS = (np.array([[0, 1, 2, 4], [3, 2, 1, 7], [5, 1, 4, 7], [6, 4, 2, 7], [1, 2, 4, 7]]),
        np.array([[1, 0, 5, 3], [2, 0, 3, 6], [4, 0, 6, 5], [7, 3, 5, 6], [0, 3, 6, 5]]))
VOLUME, TENDON, CONTACT = 6.0, 80.0, 2.0  # stiffness against the belly's resistance to changing shape
REACH = .02  # metres: how far a surface looks for a neighbour


@dataclass
class Report:
    converged: bool
    iterations: int
    move: float     # metres, largest step of the last iteration
    overlap: float  # metres, deepest overlap beyond the source model


class Collider:
    """A closed surface that others may not enter further than they do in the source model."""

    def __init__(self, v, faces, name=""):
        self.name, self.rest, self.faces, self.x = name, v, faces, v.copy()

    def surface(self):
        return self.x


def scatter(index, values, n):
    return np.stack([np.bincount(index.ravel(), values[..., k].ravel(), n) for k in range(3)], 1)


class SoftBody:
    def __init__(self, v, faces, tendon_mask, origin, insertion, cell=.003, *, name="", group=None, taper=None):
        """tendon_mask: per vertex. group: per vertex, heads that shorten on their own. taper: see `shortening`."""
        self.name, self.rest, self.faces, self.h, self.taper = name, v, faces, cell, taper
        self.held_vertices = np.r_[origin, insertion].astype(int)
        group = np.zeros(len(v), int) if group is None else group
        low = v.min(0) - cell * 1.01
        size = np.ceil((v.max(0) - low) / cell).astype(int) + 2

        # Cells: everything a surface sample or an inside point falls in.
        t = v[faces]
        steps = int(np.ceil(np.linalg.norm(t - np.roll(t, 1, 1), axis=2).max() / cell * 1.5)) + 1
        bary = np.array([(i, j, steps - i - j) for i in range(steps + 1) for j in range(steps + 1 - i)]) / steps
        cells = {tuple(c) for b in bary for c in np.unique(((b @ t - low) / cell).astype(int), axis=0)}
        shells = [tree(v, faces[group[faces[:, 0]] == g]) for g in np.unique(group)]
        grid = np.stack(np.meshgrid(*[np.arange(s) for s in size], indexing="ij"), -1).reshape(-1, 3)
        def inside(points):
            return np.min([signed_distance(points, s) for s in shells], 0) < 0
        near = grid[inside(low + (grid + .5) * cell)]
        cells = np.array(sorted(cells | {tuple(c) for c in near}))
        fill = np.mean([inside(low + (cells + o) * cell) for o in (CUBE * .5 + .25)], 0)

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
        self.stiff = self.amount * (1 + (TENDON - 1) * self.tendon)

        self.held = np.zeros(n, int)                          # 1 origin, 2 insertion
        self.held[self.ride[origin].ravel()] = 1
        free_end = self.ride[insertion].ravel()
        self.held[free_end[self.held[free_end] == 0]] = 2
        self.free = np.flatnonzero(self.held == 0)

        # Constant left side: elasticity, volume and a contact spring on every surface vertex.
        a, b, c = (v[faces[:, i]] for i in range(3))
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 6
        self.patch = np.bincount(faces.ravel(), np.repeat(area, 3), len(v)) / cell ** 2
        self.patch = CONTACT * np.clip(self.patch, .05, 2)
        K = np.einsum("mki,mkj,m->mij", self.grad, self.grad, self.stiff + VOLUME * self.amount)
        H = np.zeros((n, n), "f")
        np.add.at(H, (tets[:, :, None], tets[:, None, :]), K)
        lap = H.astype("d")
        np.add.at(H, (self.ride[:, :, None], self.ride[:, None, :]),
                  self.weight[:, :, None] * self.weight[:, None, :] * self.patch[:, None, None])
        f = self.free
        self.inverse = np.linalg.inv(H[np.ix_(f, f)])
        u = np.zeros(n)
        u[self.held == 2] = 1
        block = lap[np.ix_(f, f)]
        block[np.diag_indices(len(f))] += 1e-6
        u[f] = np.linalg.solve(block, -lap[np.ix_(f, np.flatnonzero(self.held == 2))].sum(1))
        assert np.isfinite(self.inverse).all() and np.isfinite(u).all(), name
        self.along = u
        pull = np.einsum("mki,mi->mk", self.grad, u[tets])
        length = np.linalg.norm(pull, axis=1, keepdims=True)
        self.pull = np.where(length > 1e-9, pull / np.maximum(length, 1e-9), [0, 0, 1])
        self.u = u[tets].mean(1)
        self.belly = self.amount * (1 - self.tendon) * (length[:, 0] > 1e-9)

        self.x = self.nodes.copy()
        self.turn = np.tile([1., 0, 0, 0], (len(tets), 1))
        self.reach = {}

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
            want = np.where(self.head == g, .6 * even + .4 * now, want)
        want = np.clip(want, .35, 1.8) * tension
        return 1 + (want - 1) * (1 - self.tendon)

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
        force = scatter(self.tets, np.einsum("mkj,mji->mik", stress, self.grad), len(self.x))
        if push is not None:
            pushed = -push / self.h * self.patch[:, None]
            force += scatter(self.ride, self.weight[:, :, None] * pushed[:, None], len(self.x))
        return -(self.inverse @ force[self.free].astype("f")).astype("d") * self.h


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


def near(points, other):
    """Vertices within reach of a surface: index, signed distance, outward direction there."""
    from mathutils import Vector
    s = other.surface()
    box = ((points > s.min(0) - REACH) & (points < s.max(0) + REACH)).all(1)
    bvh = tree(s, other.faces)
    index, depth, out = [], [], []
    for i in np.flatnonzero(box):
        at, normal, _, d = bvh.find_nearest(points[i], REACH)
        if at is None:
            continue
        away = Vector(points[i]) - at
        inside = away.dot(normal) < 0
        index.append(i)
        depth.append(-d if inside else d)
        out.append(normal if d < 1e-4 else (-away if inside else away) / d)
    return np.array(index, int), np.array(depth), np.array(out).reshape(-1, 3)


def contacts(body, others):
    """How far each surface vertex must move to be no deeper than in the source model."""
    points = body.surface()
    push = np.zeros_like(points)
    worst = 0.
    for other in others:
        if other.name not in body.reach:                      # source-model depth, kept once
            now, body.x, theirs, other.x = body.x, body.nodes, other.x, getattr(other, "nodes", other.rest)
            i, d, _ = near(body.surface(), other)
            body.x, other.x = now, theirs
            allowed = np.zeros(len(points))
            allowed[i] = np.minimum(d, 0)
            body.reach[other.name] = allowed
        i, d, out = near(points, other)
        if not len(i):
            continue
        need = body.reach[other.name][i] - d
        need[np.isin(i, body.held_vertices)] = 0
        hit = need > 0
        if hit.any():
            worst = max(worst, float(need[hit].max()))
            half = .5 if isinstance(other, SoftBody) else 1.
            np.add.at(push, i[hit], out[hit] * (need[hit] * half)[:, None])
    return push, worst


def solve(bodies, targets, colliders=(), *, tension=1., max_iterations=1500, tolerance=1.5e-5, log=None):
    """targets: per body, (origin, insertion) functions that place rest nodes. Starts from the present shape."""
    for body, (origin, insertion) in zip(bodies, targets):
        body.x = body.x.copy()
        for side, place in ((1, origin), (2, insertion)):
            at = body.held == side
            body.x[at] = place(body.nodes[at])
    push, worst, calm = [None] * len(bodies), 0., 0
    everything = [*bodies, *colliders]
    crowd = len(everything) > 1
    for iteration in range(1, max_iterations + 1):
        if crowd and iteration % 8 == 1:
            found = [contacts(b, [o for o in everything if o is not b]) for b in bodies]
            push, worst = [p for p, _ in found], max(w for _, w in found)
        move = 0.
        for body, p in zip(bodies, push):
            dx = body.step(tension, p)
            size = np.linalg.norm(dx, axis=1).max()
            dx *= min(1, 1.5 * body.h / max(size, 1e-12))
            body.x[body.free] += dx
            if p is not None:                                 # the push fades as the vertex obeys it
                length = np.linalg.norm(p, axis=1)
                gained = np.einsum("ni,ni->n", body.surface(_padded(body, dx)), p) / np.maximum(length, 1e-12)
                p *= np.clip(1 - gained / np.maximum(length, 1e-12), 0, 1.5)[:, None]
            move = max(move, size)
        assert np.isfinite(move), "solver diverged"
        if log and iteration % 50 == 0:
            log(iteration, move, worst)
        calm = calm + 1 if move < tolerance else 0
        if calm >= 10:
            return Report(True, iteration, move, worst)
    return Report(False, max_iterations, move, worst)


def _padded(body, dx):
    full = np.zeros_like(body.x)
    full[body.free] = dx
    return full
