"""Soft muscle on plain shapes. Run: Blender --background --factory-startup --python-exit-code 1 --python scripts/motion/check_soft_muscle.py"""
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from soft_muscle import Collider, SoftBody, contacts, solve

LENGTH, TENDON = .2, .04


def spindle(shift=(0, 0, 0), rings=60, around=20):
    """200 mm long, 40 mm thick belly, a 40 mm tendon at each end."""
    z = np.linspace(0, LENGTH, rings)
    s = np.clip((z - TENDON) / (LENGTH - 2 * TENDON), 0, 1)
    r = .005 + .015 * np.sin(np.pi * s) ** 1.2
    a = np.linspace(0, 2 * np.pi, around, endpoint=False)
    v = np.stack([np.outer(r, np.cos(a)), np.outer(r, np.sin(a)), np.repeat(z[:, None], around, 1)], 2).reshape(-1, 3)
    v = np.r_[v, [[0, 0, 0]], [[0, 0, LENGTH]]] + shift
    f = []
    for i in range(rings - 1):
        for j in range(around):
            p, q, k = i * around + j, i * around + (j + 1) % around, around
            f += [(p, q, q + k), (p, q + k, p + k)]
    bottom, top, last = rings * around, rings * around + 1, (rings - 1) * around
    for j in range(around):
        f += [(bottom, (j + 1) % around, j), (top, last + j, last + (j + 1) % around)]
    height = v[:, 2] - shift[2]
    return v, np.array(f), (height < TENDON) | (height > LENGTH - TENDON), np.flatnonzero(height < .004), np.flatnonzero(height > LENGTH - .004)


def ball(centre, radius, n=16):
    t, p = np.meshgrid(np.linspace(0, np.pi, n), np.linspace(0, 2 * np.pi, 2 * n, endpoint=False), indexing="ij")
    v = np.stack([np.sin(t) * np.cos(p), np.sin(t) * np.sin(p), np.cos(t)], 2).reshape(-1, 3) * radius + centre
    f = []
    for i in range(n - 1):
        for j in range(2 * n):
            a, b, k = i * 2 * n + j, i * 2 * n + (j + 1) % (2 * n), 2 * n
            f += [(a, a + k, b + k), (a, b + k, b)]
    f = [t for t in f if np.linalg.norm(np.cross(v[t[1]] - v[t[0]], v[t[2]] - v[t[0]])) > 1e-12]
    return Collider(v, np.array(f), "ball")


def still(x):
    return x


def moved(z):
    return lambda x: x + [0, 0, z]


def thickness(body, height, x=None):
    """Mean width of the vertices that start in a band."""
    band = np.abs(body.rest[:, 2] - height) < .006
    s = body.surface(x)[band]
    return 2 * np.linalg.norm(s[:, :2] - s[:, :2].mean(0), axis=1).mean()


def ring_height(body, height):
    band = np.abs(body.rest[:, 2] - height) < .003
    return body.surface()[band][:, 2].mean()


def make(**k):
    v, f, tendon, a, b = spindle(**k)
    return SoftBody(v, f, tendon, a, b, name=str(k))


def bent(shift):
    """Runs in steps, as the elbow does."""
    body = make()
    for part in (1 / 3, 2 / 3, 1):
        # As in the elbow: the muscle that shortens pulls, the one that lengthens is passive.
        report = solve([body], [(still, moved(shift * part))], tension=.9 if shift < 0 else 1.)
        assert report.converged, report
    return body


def test_rest_pose_stays_put():
    body = make()
    assert solve([body], [(still, still)]).converged
    assert np.abs(body.surface() - body.rest).max() < 1e-4


def test_shorter_muscle_bulges():
    body = bent(-.03)
    mid = thickness(body, .1) / thickness(body, .1, body.nodes) - 1
    end = thickness(body, .052) / thickness(body, .052, body.nodes) - 1
    print("   volume", round(body.volume() / body.volume(body.nodes), 3), "mid", round(mid, 3), "near tendon", round(end, 3))
    assert abs(body.volume() / body.volume(body.nodes) - 1) < .03
    assert mid > .05
    assert mid > 2 * end


def test_longer_muscle_thins():
    body = bent(.02)
    assert thickness(body, .1) < thickness(body, .1, body.nodes)
    assert abs(body.volume() / body.volume(body.nodes) - 1) < .03


def test_tendon_keeps_length():
    for shift in (-.03, .02):
        body = bent(shift)
        low, high = ring_height(body, .034) - ring_height(body, .004), ring_height(body, .196) - ring_height(body, .166)
        print("   tendons", round(low / .030, 3), round(high / .030, 3))
        rest = [np.ptp([body.rest[np.abs(body.rest[:, 2] - h) < .003][:, 2].mean() for h in pair]) for pair in ((.004, .034), (.166, .196))]
        assert abs(low / rest[0] - 1) < .03 and abs(high / rest[1] - 1) < .03


def test_muscle_goes_around_bone():
    body = make()
    # The ball starts 1 mm clear of the belly; pulling the far end sideways drags the muscle over it.
    bone = ball(np.array([.036, 0, .1]), .015)
    for part in (.25, .5, .75, 1):
        report = solve([body], [(still, lambda x: x + [.05 * part, 0, 0])], [bone], tension=.9)
    assert report.converged, report
    _, deep, _ = contacts(body, [bone])
    assert deep < .001, deep
    assert body.surface()[np.abs(body.rest[:, 2] - .1) < .006][:, 0].mean() < .02


def test_two_muscles_do_not_overlap():
    a, b = make(), make(shift=(.0405, 0, 0))
    for part in (.5, 1):
        report = solve([a, b], [(still, moved(-.03 * part))] * 2, tension=.9)
    assert report.converged, report
    deep = max(contacts(a, [b])[1], contacts(b, [a])[1])
    assert deep < .001, deep


def test_held_in_the_middle_too():
    """The quadriceps: held at the thigh, at the kneecap on the way and at the shin."""
    v, f, tendon, a, b = spindle()
    middle = np.flatnonzero(np.abs(v[:, 2] - .1) < .003)
    body = SoftBody(v, f, tendon, a, b, name="via", via=middle)
    report = solve([body], [(still, moved(-.01), lambda x: x + [.01, 0, 0])])
    assert report.converged, report
    off = body.surface() - body.rest
    for held, want in ((a, (0, 0, 0)), (b, (0, 0, -.01)), (middle, (.01, 0, 0))):
        assert np.linalg.norm(off[held] - want, axis=1).max() < .001, (want, np.linalg.norm(off[held] - want, axis=1).max())
    beside = np.abs(body.rest[:, 2] - .08) < .006
    assert .002 < off[beside][:, 0].mean() < .01, "the rest follows without a tear"


def test_reports_when_it_cannot_settle():
    assert not solve([make()], [(still, moved(-.03))], max_iterations=2).converged


if __name__ == "__main__":
    failed = 0
    only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    for name, test in [(n, t) for n, t in list(globals().items()) if n.startswith("test_") and (not only or n in only)]:
        start = time.time()
        try:
            test()
            print("ok  ", name, round(time.time() - start, 1), "s", flush=True)
        except AssertionError as error:
            failed += 1
            print("FAIL", name, error, round(time.time() - start, 1), "s", flush=True)
    print(failed, "failed")
    sys.exit(1 if failed else 0)
