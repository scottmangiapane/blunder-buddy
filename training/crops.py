"""Cuts out one picture per square, big enough for a tall piece. Must match src/photo/geometry.ts, or the model does worse in the app."""
import cv2, numpy as np
N = 112


def H(c):
    return cv2.getPerspectiveTransform(np.float32([[0, 0], [8, 0], [8, 8], [0, 8]]), np.float32(c)).astype(np.float64)


def up(h, w, ht):
    """Third column: moving one square-width up from the board, in the same scale as h."""
    cx, cy = (w / 2, ht / 2)
    a = h.copy()
    a[0] -= cx * a[2]
    a[1] -= cy * a[2]
    m = max(w, ht)
    a[:2] /= m
    A = np.array([a[0, 0] * a[0, 1] + a[1, 0] * a[1, 1], (a[0, 0] ** 2 + a[1, 0] ** 2 - a[0, 1] ** 2 - a[1, 1] ** 2) / 2])
    B = np.array([a[2, 0] * a[2, 1], (a[2, 0] ** 2 - a[2, 1] ** 2) / 2])
    prior = 1 / 1.1 ** 2
    reg = 2e-10 ** 0.5 * 0 + 1e-08
    k = (-(A * B).sum() + reg * prior) / ((A * A).sum() + reg)
    f = 1 / np.sqrt(np.clip(k, 1 / 3.0 ** 2, 1 / 0.55 ** 2))
    r1 = np.array([a[0, 0] / f, a[1, 0] / f, a[2, 0]])
    r2 = np.array([a[0, 1] / f, a[1, 1] / f, a[2, 1]])
    n = np.cross(r1, r2) / ((np.linalg.norm(r1) + np.linalg.norm(r2)) / 2)
    if n[2] > 0:
        n = -n
    u = np.array([n[0] * f * m, n[1] * f * m, n[2]])
    u[0] += cx * u[2]
    u[1] += cy * u[2]
    return u


def boxes(c, w, h):
    M = H(c)
    u = up(M, w, h)
    out = []
    for r in range(8):
        for q in range(8):
            p = lambda x, y, z: (lambda v: v[:2] / v[2])(M @ np.array([x, y, 1.0]) + u * z)
            b = p(q + 0.5, r + 0.5, 0)
            v = p(q + 0.5, r + 0.5, 1.7) - b
            k = np.array([p(q, r, 0), p(q + 1, r, 0), p(q + 1, r + 1, 0), p(q, r + 1, 0)])
            x, y = (k[:, 0], k[:, 1])
            s = np.sqrt(abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2)
            L = 1.35 * s + 0.8 * np.hypot(*v)
            out.append((*b + v / 2 - L / 2, L, *v / L, s / L, k))
    return out


def crops(im, c):
    h, w = im.shape[:2]
    B = boxes(c, w, h)
    X = np.zeros((64, N, N, 4), np.uint8)
    G = np.zeros((64, 3), np.float32)
    for i, (x, y, L, vx, vy, s, k) in enumerate(B):
        z = N / L
        A = np.float32([[z, 0, -x * z], [0, z, -y * z]])
        X[i, :, :, :3] = cv2.warpAffine(im, A, (N, N), flags=cv2.INTER_AREA if z < 1 else cv2.INTER_LINEAR)
        mk = np.zeros((N, N), np.uint8)
        cv2.fillConvexPoly(mk, np.int32(((k - [x, y]) * z).round()), 255)
        X[i, :, :, 3] = mk
        G[i] = (vx, vy, s)
    return (X, G)
