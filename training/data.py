"""Loads labeled boards and varies their colors, sharpness and corners for training."""
import sys
from crops import *
import json, glob, torch, random
CL = '.bknpqrBKNPQR'


def aug(im, rng):
    h, w = im.shape[:2]
    if rng.random() < 0.5:
        z = rng.uniform(0.4, 0.9)
        im = cv2.resize(cv2.resize(im, None, fx=z, fy=z, interpolation=cv2.INTER_AREA), (w, h), interpolation=cv2.INTER_LINEAR)
    if rng.random() < 0.25:
        im = cv2.GaussianBlur(im, (0, 0), rng.uniform(0.5, 1.8))
    f = im.astype(np.float32) / 255
    f = f ** rng.uniform(0.6, 1.6)
    f = f * np.float32([rng.uniform(0.8, 1.2) for _ in range(3)]) * rng.uniform(0.75, 1.25)
    m = f.mean()
    f = (f - m) * rng.uniform(0.7, 1.4) + m
    g = f.mean(2, keepdims=True)
    f = g + (f - g) * rng.uniform(0.3, 1.4)
    if rng.random() < 0.4:
        gx = np.linspace(-1, 1, w)[None, :, None] * rng.uniform(-0.3, 0.3) + np.linspace(-1, 1, h)[:, None, None] * rng.uniform(-0.3, 0.3)
        f = f * (1 + gx.astype(np.float32))
    if rng.random() < 0.5:
        f = f + np.random.randn(h, w, 1).astype(np.float32) * rng.uniform(0, 0.04) + cv2.resize(np.random.randn(h // 3, w // 3, 3).astype(np.float32), (w, h)) * rng.uniform(0, 0.025)
    im = (f.clip(0, 1) * 255).astype(np.uint8)
    if rng.random() < 0.6:
        im = cv2.imdecode(cv2.imencode('.jpg', im, [1, rng.randint(25, 85)])[1], 1)
    return im


class DS(torch.utils.data.Dataset):

    def __init__(s, items, train=True):
        s.i = items
        s.t = train

    def __len__(s):
        return len(s.i)

    def __getitem__(s, k):
        rng = random.Random()
        it = s.i[k]
        im = cv2.imread(it['path'])
        c = np.float32(it['corners'])
        y = np.array([CL.index(ch) for r in it['rows'] for ch in r])
        if s.t:
            im = aug(im, rng)
            q = np.sqrt(cv2.contourArea(c)) / 8
            c = c + np.random.randn(4, 2).astype(np.float32) * q * rng.choice([0.02, 0.04, 0.07])
            if rng.random() < 0.2:
                im = im[:, ::-1].copy()
                c[:, 0] = im.shape[1] - c[:, 0]
                c = c[[1, 0, 3, 2]]
                y = y.reshape(8, 8)[:, ::-1].reshape(64).copy()
        X, G = crops(im, c)
        return (torch.from_numpy(X[:, :, :, [2, 1, 0, 3]].transpose(0, 3, 1, 2).copy()), torch.from_numpy(G), torch.from_numpy(y))


def load(d):
    out = []
    for f in sorted(glob.glob(f'{d}/labels_*.jsonl')):
        for l in open(f):
            if not l.strip():
                continue
            o = json.loads(l)
            o['path'] = f"{d}/{o['id']}.jpg"
            out.append(o)
    return out
