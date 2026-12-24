"""The board finder: a small model that guesses the four corners. Run it to train: python find.py <rounds>"""
import sys
from data import *
from snap import refine, score
import os, torch.nn as nn, torchvision, time, torch.nn.functional as F
S = 256
PAD = 0.12


def prep(im, c=None):
    h, w = im.shape[:2]
    m = max(h, w)
    k = S * (1 - 2 * PAD) / m
    ox = (S - w * k) / 2
    oy = (S - h * k) / 2
    x = cv2.warpAffine(cv2.GaussianBlur(im, (0, 0), max(0.01, 0.4 / k)) if k < 0.6 else im, np.float32([[k, 0, ox], [0, k, oy]]), (S, S), flags=cv2.INTER_LINEAR)
    return (x, (k, ox, oy), None if c is None else np.float32(c) * k + [ox, oy])


class Find(nn.Module):

    def __init__(s, pre=True):
        super().__init__()
        f = torchvision.models.mobilenet_v3_small(weights='IMAGENET1K_V1' if pre else None).features
        s.a, s.b, s.c = (f[:4], f[4:9], f[9:])
        s.lc = nn.Conv2d(576, 96, 1)
        s.lb = nn.Conv2d(48, 96, 1)
        s.la = nn.Conv2d(24, 96, 1)
        blk = lambda: nn.Sequential(nn.Conv2d(96, 96, 3, padding=1, groups=96), nn.Conv2d(96, 96, 1), nn.BatchNorm2d(96), nn.ReLU())
        s.m1, s.m2, s.m3 = (blk(), blk(), blk())
        s.o = nn.Conv2d(96, 4, 1)
        s.register_buffer('mean', torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1))
        s.register_buffer('std', torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1))
        g = (torch.arange(32) + 0.5) / 32
        s.register_buffer('gx', g.view(1, 1, 1, 32))
        s.register_buffer('gy', g.view(1, 1, 32, 1))

    def forward(s, x):
        a = s.a((x - s.mean) / s.std)
        b = s.b(a)
        c = s.c(b)
        up = lambda t: F.interpolate(t, scale_factor=2.0, mode='nearest')
        z = s.m1(s.lc(c))
        z = s.m2(up(z) + s.lb(b))
        z = s.m3(up(z) + s.la(a))
        h = s.o(z)
        p = h.flatten(2).softmax(-1).view(h.shape)
        return (torch.stack([(p * s.gx).sum((2, 3)), (p * s.gy).sum((2, 3))], -1), h)


class FD(torch.utils.data.Dataset):

    def __init__(s, it, t=True):
        s.i = it
        s.t = t

    def __len__(s):
        return len(s.i)

    def __getitem__(s, k):
        rng = random.Random()
        it = s.i[k]
        im = cv2.imread(it['path'])
        c = np.float32(it['corners'])
        if s.t:
            h, w = im.shape[:2]
            if rng.random() < 0.7:
                x0, y0 = c.min(0)
                x1, y1 = c.max(0)
                cut = rng.random() < 0.25
                f = lambda a, b: rng.uniform(-0.06 * (x1 - x0), 0.05 * (x1 - x0)) + a if cut else rng.uniform(b, a)
                l = int(max(0, rng.uniform(0, max(0, x0)) + (rng.uniform(0, 0.05) * w if cut else 0)))
                t = int(max(0, rng.uniform(0, max(0, y0 - 0.1 * h))))
                r = int(min(w, rng.uniform(min(w, x1), w)))
                b = int(min(h, rng.uniform(min(h, y1), h)))
                im = im[t:b, l:r]
                c = c - [l, t]
            im = aug(im, rng)
            if rng.random() < 0.5:
                im = im[:, ::-1].copy()
                c[:, 0] = im.shape[1] - c[:, 0]
                c = c[[1, 0, 3, 2]]
        x, _, c = prep(im, c)
        return (torch.from_numpy(x[:, :, ::-1].transpose(2, 0, 1).copy()), torch.from_numpy(np.float32(c) / S))


def locate(net, im, dev='cpu', extra=True):
    x, (k, ox, oy), _ = prep(im)
    with torch.no_grad():
        c = net.eval()(torch.from_numpy(x[:, :, ::-1].transpose(2, 0, 1).copy())[None].to(dev).float() / 255)[0][0].cpu().numpy() * S
    c = (c - [ox, oy]) / k
    m = max(im.shape[:2])
    z = 900 / m
    g = cv2.cvtColor(cv2.resize(im, None, fx=z, fy=z), cv2.COLOR_BGR2GRAY)
    g = cv2.GaussianBlur(g, (0, 0), 1.2).astype(np.float32)
    H0 = H(c * z)
    best = None
    P = lambda pts: cv2.perspectiveTransform(np.float32([pts]), H0)[0]
    for dx in (0, -1, 1):
        for dy in (0, -1, 1):
            for s in (0, -0.5, 0.5):
                r, v = refine(g, P([[dx - s, dy - s], [8 + dx + s, dy - s], [8 + dx + s, 8 + dy + s], [dx - s, 8 + dy + s]]), 12)
                v = score(g, r, 0.12)
                if best is None or v > best[1] + 0.02:
                    best = (r, v)
        if best[1] > 0.8 and (not extra):
            break
    return (c, best[0] / z, best[1])

if __name__ == '__main__':
    dev = 'mps'
    it = load('syn')
    random.Random(0).shuffle(it)
    tr = it[min(100, len(it) // 5):]
    net = Find().to(dev)
    ep = int(sys.argv[1])
    dl = torch.utils.data.DataLoader(FD(tr), 48, shuffle=True, num_workers=7, drop_last=True, persistent_workers=True)
    opt = torch.optim.AdamW(net.parameters(), 0.0015, weight_decay=0.01)
    sch = torch.optim.lr_scheduler.OneCycleLR(opt, 0.0015, total_steps=ep * len(dl) + 1)
    t = time.time()
    C = {k: v['corners'] for k, v in json.load(open('img/test.json')).items()} if os.path.exists('img/test.json') else {}
    for e in range(ep):
        net.train()
        s = 0
        for x, c in dl:
            p, _ = net(x.to(dev).float() / 255)
            l = F.smooth_l1_loss(p, c.to(dev), beta=0.01)
            opt.zero_grad()
            l.backward()
            opt.step()
            sch.step()
            s += l.item()
        r = []
        net.eval()
        for k, c in C.items():
            im = cv2.imread(f'img/{k}.jpg')
            x, _, q = prep(im, c)
            with torch.no_grad():
                p = net(torch.from_numpy(x[:, :, ::-1].transpose(2, 0, 1).copy())[None].to(dev).float() / 255)[0][0].cpu().numpy() * S
            sq = np.sqrt(cv2.contourArea(np.float32(q))) / 8
            r.append(np.linalg.norm(p - q, axis=1).max() / sq)
        print(e, round(s / len(dl), 4), f'{time.time() - t:.0f}s worst corner in squares:', np.round(r, 2), flush=True)
        torch.save(net.state_dict(), 'finder.pt')
