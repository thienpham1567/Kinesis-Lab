"""Muscles with long tendons: each point slides along its muscle's own path and is then carried round the joint.

The path is a tree of cross-section centres from the origin to every far end. Bent round the joint it gets longer or shorter by
the tendon's distance from the axis times the turn. Beyond the belly nothing changes length; the belly takes all of it, and its
girth goes with one over the root of its length. Bulging and gliding are estimates, not measured tissue behaviour.
"""
import heapq

import numpy as np

STEP = .005        # between two cross-sections
SPUR = 4           # sections: a shorter side branch is part of the surface, not a strand
PIN = .012         # metres over which a tendon gives way beside the bone it ends on
GRIP = .020        # and flesh beside the bone it grows from
ROOM = .0008       # how much deeper than in the source a point may lie in a bone before it is moved out
EASE = 8           # rounds of evening out the slide between neighbours


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


class Path:
    """faces: triangles. red: triangles of flesh. far: per vertex, whether it lies beyond the joint. top: vertex the path starts from.
    upright: one section per height, for layers that lie on each other and run straight down."""

    def __init__(self, v, faces, red, far, top=None, upright=False):
        used = np.unique(faces)
        self.v, self.faces = v, faces
        key = np.unique(np.rint(v / 2e-5).astype(int), axis=0, return_inverse=True)[1].ravel()   # tissue seams share a place
        n = key.max() + 1
        p, seen = np.zeros((n, 3)), np.zeros(n, bool)
        p[key], seen[key[used]] = v, True
        edges = key[np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])]
        self.edges = np.unique(np.sort(edges[edges[:, 0] != edges[:, 1]], 1), axis=0)
        near = [{} for _ in range(n)]
        for (a, b), d in zip(self.edges.tolist(), np.linalg.norm(p[self.edges[:, 0]] - p[self.edges[:, 1]], axis=1).tolist()):
            near[a][b] = near[b][a] = d
        self.key, self.p = key, p
        flesh, beyond = np.zeros(n), np.zeros(n, bool)
        flesh[key[faces[red].ravel()]] = 1
        beyond[key[far]] = True
        if upright:
            return self.sections(p, near, np.where(seen, p[seen, 2].max() - p[:, 2], np.inf), seen, flesh, beyond, True)
        start = int(key[top if top is not None else used[v[used, 2].argmax()]])
        u = self.walk(near, start)
        while np.isinf(u[seen]).any():                        # loose pieces hang on to what is nearest
            on, off = np.flatnonzero(seen & np.isfinite(u)), np.flatnonzero(seen & np.isinf(u))
            d = [((p[on] - p[i]) ** 2).sum(1).min() for i in off]
            i = off[int(np.argmin(d))]
            j = on[((p[on] - p[i]) ** 2).sum(1).argmin()]
            near[i][j] = near[j][i] = float(np.linalg.norm(p[i] - p[j]))
            u = self.walk(near, start)
        self.sections(p, near, u, seen, flesh, beyond)

    @staticmethod
    def walk(near, start):
        u, heap = np.full(len(near), np.inf), [(0., start)]
        u[start] = 0
        while heap:
            d, i = heapq.heappop(heap)
            if d > u[i]:
                continue
            for j, w in near[i].items():
                if d + w < u[j]:
                    u[j] = d + w
                    heapq.heappush(heap, (d + w, j))
        return u

    def sections(self, p, near, u, seen, flesh, beyond, upright=False):
        level = np.where(seen, np.nan_to_num(u, posinf=0) / STEP, 0).astype(int)
        node, rows = np.full(len(p), -1), []
        if upright:
            at, node[seen] = np.unique(level[seen], return_inverse=True)
            rows = [np.flatnonzero(node == k).tolist() for k in range(len(at))]
        for i in np.argsort(u):
            if node[i] >= 0 or not seen[i]:
                continue
            node[i], stack, row = len(rows), [i], [i]
            while stack:
                for y in near[stack.pop()]:
                    if node[y] < 0 and level[y] == level[i]:
                        node[y] = len(rows)
                        stack.append(y), row.append(y)
            rows.append(row)
        lev = np.array([level[r[0]] for r in rows])
        up = np.arange(len(rows)) - 1 if upright else np.full(len(rows), -1)
        for k, r in enumerate(rows if not upright else ()):
            before = [node[y] for i in r for y in near[i] if level[y] < lev[k]]
            if before:
                up[k] = np.bincount(before).argmax()
        # Strands: from every real far end up to one that is already there. The deepest ends come first.
        keep, leaf = np.zeros(len(rows), bool), np.ones(len(rows), bool)
        leaf[up[up >= 0]] = False
        for k in sorted(np.flatnonzero(leaf), key=lambda k: -lev[k]):
            way = []
            while k >= 0 and not keep[k]:
                way.append(k)
                k = up[k]
            if beyond[rows[way[0]]].any() and (len(way) >= SPUR or not keep.any()):
                keep[way] = True
        assert keep.any(), "no far end beyond the joint"
        middle = np.array([p[r].mean(0) for r in rows])
        kept = np.flatnonzero(keep)
        for k in np.flatnonzero(~keep):
            close = kept[np.abs(lev[kept] - lev[k]) <= 3]
            close = close if len(close) else kept
            rows[close[np.linalg.norm(middle[close] - middle[k], axis=1).argmin()]] += rows[k]
        new = np.full(len(rows), -1)
        new[kept] = np.arange(len(kept))
        self.up = np.where(up[kept] >= 0, new[up[kept]], -1)
        rows = [rows[k] for k in kept]
        self.count, self.order = len(rows), np.argsort(lev[kept], kind="stable")
        self.node = np.zeros(len(p), int)
        for k, r in enumerate(rows):
            self.node[r] = k
        self.down = [[] for _ in rows]
        for k in range(self.count):
            if self.up[k] >= 0:
                self.down[self.up[k]].append(k)
        self.weight = np.array([len(r) for r in rows], float)
        for k in self.order[::-1]:
            self.weight[k] += sum(self.weight[x] for x in self.down[k])
        self.main = np.array([max(d, key=lambda x: self.weight[x]) if d else -1 for d in self.down])
        self.centre = np.array([p[r].mean(0) for r in rows])
        self.even(self.centre, 6)
        self.length = self.along(self.centre)
        # What the belly has given by each section, 0 at the origin, 1 where only tendon is left.
        red = np.array([flesh[r].sum() for r in rows])
        below = red.copy()
        for k in self.order[::-1]:
            if self.main[k] >= 0:
                below[k] += below[self.main[k]]
        self.given = np.zeros(self.count)
        for k in self.order:
            above = self.given[self.up[k]] if self.up[k] >= 0 else 0
            rest = below[k]
            self.given[k] = 1 - (1 - above) * (1 - red[k] / rest if rest > 1e-9 else 0)
        if red.sum() == 0:
            self.given[:] = 1

    def even(self, field, rounds):
        inner = np.flatnonzero((self.up >= 0) & (self.main >= 0))
        for _ in range(rounds):
            field[inner] = .5 * field[inner] + .25 * (field[self.up[inner]] + field[self.main[inner]])

    def along(self, centre):
        out = np.zeros(self.count)
        for k in self.order:
            if self.up[k] >= 0:
                out[k] = out[self.up[k]] + np.linalg.norm(centre[k] - centre[self.up[k]])
        return out

    def place(self, k, want, length):
        """The rest place whose distance along the bent path is `want`, looked for from section k. Where strands part, their mean."""
        at = self.centre
        if want < length[k]:
            while self.up[k] >= 0:
                a = self.up[k]
                if length[a] <= want:
                    return at[a] + (at[k] - at[a]) * (want - length[a]) / max(length[k] - length[a], 1e-9)
                k = a
            return at[k]
        if not self.down[k]:
            return at[k]
        out, total = 0, 0
        for b in self.down[k]:
            got = at[k] + (at[b] - at[k]) * (want - length[k]) / max(length[b] - length[k], 1e-9) if length[b] >= want else self.place(b, want, length)
            out, total = out + self.weight[b] * got, total + self.weight[b]
        return out / total

    def excursion(self, carry):
        """How much longer the way to each far end gets; at a section above several ends, their mean."""
        out = self.along(carry(self.centre)) - self.length
        for k in self.order[::-1]:
            if self.down[k]:
                w = [self.weight[x] for x in self.down[k]]
                out[k] = np.average([out[x] for x in self.down[k]], weights=w)
        return out

    def slide(self, carry, thick=1.):
        """Rest shape with every point slid to the rest place that `carry` will take to where it belongs."""
        bent, want = self.along(carry(self.centre)), self.length + self.excursion(carry) * self.given
        move = np.array([self.place(k, want[k], bent) - self.centre[k] for k in range(self.count)])
        girth = np.ones(self.count)
        k = np.flatnonzero(self.up >= 0)
        a = self.up[k]
        girth[k] = np.clip((want[k] - want[a]) / np.maximum(self.length[k] - self.length[a], 1e-6), .6, 1.6) ** -.5
        self.even(move, 4), self.even(girth, 6)
        own = self.node
        near = np.stack([own, np.where(self.up[own] >= 0, self.up[own], own), np.where(self.main[own] >= 0, self.main[own], own)], 1)
        w = 1 / (np.linalg.norm(self.p[:, None] - self.centre[near], axis=2) + 1e-4) ** 2
        w /= w.sum(1, keepdims=True)
        way = np.array([self.centre[m] - self.centre[k] if m >= 0 else self.centre[k] - self.centre[self.up[k]] for k, m in enumerate(self.main)])
        way /= np.maximum(np.linalg.norm(way, axis=1), 1e-9)[:, None]
        mix = lambda f: np.einsum("nk,nk...->n...", w, f[near])
        axis = mix(way)
        axis /= np.maximum(np.linalg.norm(axis, axis=1), 1e-9)[:, None]
        off = self.p - mix(self.centre)
        across = off - (off * axis).sum(1)[:, None] * axis
        moved = mix(move) + across * (mix(girth) * thick - 1)[:, None]
        return self.p + self.spread(moved, EASE)

    def spread(self, field, rounds):
        a, b = self.edges.T
        count = np.maximum(np.bincount(self.edges.ravel(), minlength=len(self.p)), 1)[:, None]
        for _ in range(rounds):
            total = np.zeros_like(field)
            np.add.at(total, a, field[b]), np.add.at(total, b, field[a])
            field = np.where(count > 0, .5 * field + .5 * total / count, field)
        return field


def pose(path, carry, held=(), bones=(), thick=1.):
    """The muscle at one angle. carry(points): where a point beside the bones goes. held: (vertices, carry of their bone, metres over which it fades).
    bones: (surface, carry back into the surface's own place, signed distance of every welded point at rest)."""
    out = carry(path.slide(carry, thick))

    def pin(out):
        change, places = np.zeros_like(out), [(path.key[i], go(path.p[path.key[i]]), reach) for i, go, reach in held if len(i)]
        for at, goal, reach in places:
            off = goal - out[at]
            for k in range(0, len(out), 500):
                d = np.linalg.norm(path.p[k:k + 500, None] - path.p[at][None], axis=2)
                pull = 1 / (d + 1e-4) ** 4                    # the nearest places count, so nothing steps at their edge
                change[k:k + 500] += (pull @ off) / pull.sum(1, keepdims=True) * (1 - smooth(d.min(1) / reach))[:, None]
        out = out + change
        for at, goal, _ in places:
            out[at] = goal
        return out

    out = pin(out)
    for _ in range(6):
        push = np.zeros_like(out)
        for surface, back, rest, turn in bones:
            here = back(out)
            i, d, way = surface.nearest(here, .012)
            deeper = np.minimum(rest[i], 0) - ROOM - d
            i, way, deeper = i[deeper > 0], way[deeper > 0], deeper[deeper > 0]
            push[i] += (way * deeper[:, None]) @ turn.T
        if not (push != 0).any():
            break
        eased = path.spread(push, 3)
        most, now = np.linalg.norm(push, axis=1, keepdims=True), np.linalg.norm(eased, axis=1, keepdims=True)
        out = pin(out + np.where(most > now, push, eased))
    return out[path.key]
