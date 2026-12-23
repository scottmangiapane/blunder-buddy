"""Snaps rough corners to the board, by lining a checkerboard up with the edges between squares. Same method as src/photo/snap.ts."""
import cv2, numpy as np


def H(c):
    return cv2.getPerspectiveTransform(np.float32([[0, 0], [8, 0], [8, 8], [0, 8]]), np.float32(c))
_T = (np.arange(8 * 12) + 0.5) / 12
_pts = []
_nrm = []
_sg = []
for k in range(9):
    for t in _T:
        s = 1 if (k + int(t)) % 2 else -1
        _pts.append((k, t))
        _nrm.append((1, 0))
        _sg.append(s)
        _pts.append((t, k))
        _nrm.append((0, 1))
        _sg.append(s)
_pts = np.float32(_pts)
_nrm = np.float32(_nrm)
_sg = np.float32(_sg)
_inner = np.array([0 < max(p * n) < 8 if False else True for p, n in zip(_pts, _nrm)])
_k = (_pts * _nrm).sum(1)
_inner = (_k > 0.5) & (_k < 7.5)


def score(gray, c, d=0.1, full=False):
    h = H(c)

    def smp(p):
        q = cv2.perspectiveTransform(p[None], h)[0]
        return cv2.remap(gray, q[:, 0].astype(np.float32), q[:, 1].astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).ravel()
    diff = (smp(_pts + _nrm * d) - smp(_pts - _nrm * d)) * _sg
    v = np.tanh(diff / 25)
    a = v[_inner].reshape(-1)
    return abs(a.mean())


def refine(gray, c, step=8, d=(0.25, 0.12, 0.06)):
    c = np.float32(c).copy()
    for dd, st in zip(d, (step, step / 2, step / 4)):
        s = score(gray, c, dd)
        while st >= 0.4:
            best = None
            for i in range(4):
                for j in range(2):
                    for sg in (st, -st):
                        n = c.copy()
                        n[i, j] += sg
                        v = score(gray, n, dd)
                        if v > s + 1e-05:
                            s = v
                            best = n
            if best is None:
                st /= 2
            else:
                c = best
    return (c, s)
