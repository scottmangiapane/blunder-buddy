"""Trains the piece model on drawn boards, plus real photos with --real and drawn chess apps with --digital."""
import sys
from data import *
from net import Net
from evaluate import report, TESTS
import time, argparse, torch.nn.functional as F, os
a = argparse.ArgumentParser()
a.add_argument('--arch', default='small')
a.add_argument('--ep', type=int, default=6)
a.add_argument('--bs', type=int, default=8)
a.add_argument('--lr', type=float, default=0.001)
a.add_argument('--out', default='pieces.pt')
a.add_argument('--init')
a.add_argument('--real', type=int, default=0)
a.add_argument('--syn', default='syn')
a.add_argument('--digital', type=int, default=0, help='how many, with at most as many drawn boards')
a = a.parse_args()
dev = 'mps'


def samples(net, folder):
    net.eval()
    pred = {}
    with torch.no_grad():
        for k, v in TESTS[folder].items():
            X, G = crops(cv2.imread(f'{folder}/{k}.jpg'), v['corners'])
            x = torch.from_numpy(X[:, :, :, [2, 1, 0, 3]].transpose(0, 3, 1, 2).copy()).to(dev).float() / 255
            o = net(x, torch.from_numpy(G).to(dev))[0][0].argmax(-1).cpu().numpy()
            pred[k] = [''.join((CL[j] for j in o[r * 8:r * 8 + 8])) for r in range(8)]
    return pred

if __name__ == '__main__':
    it = load(a.syn)
    random.Random(0).shuffle(it)
    n = min(200, len(it) // 5)
    val = it[:n]
    tr = it[n:]
    if a.digital:
        tr = tr[:a.digital] + load('digital')[:a.digital]
    if a.real:
        tr = tr + load('real') * a.real + load('real_sam') + load('real_felix') * 2 + load('real_fenit') * 3
    print(len(tr), flush=True)
    net = Net(a.arch)
    if a.init:
        net.load_state_dict(torch.load(a.init))
    net.to(dev)
    opt = torch.optim.AdamW([{'params': net.f.parameters(), 'lr': a.lr * 0.5}, {'params': [p for n, p in net.named_parameters() if not n.startswith('f.')], 'lr': a.lr}], weight_decay=0.02)
    dl = torch.utils.data.DataLoader(DS(tr), a.bs, shuffle=True, num_workers=7, drop_last=True, persistent_workers=True, prefetch_factor=4)
    vl = torch.utils.data.DataLoader(DS(val, False), 8, num_workers=2)
    sch = torch.optim.lr_scheduler.OneCycleLR(opt, [a.lr * 0.5, a.lr], total_steps=a.ep * len(dl) + 1, pct_start=0.1)
    w = torch.ones(13, device=dev)
    w[0] = 0.35
    t = time.time()
    st = 0
    for e in range(a.ep):
        net.train()
        tot = 0
        for X, G, y in dl:
            X = X.to(dev).flatten(0, 1).float() / 255
            G = G.to(dev).flatten(0, 1)
            y = y.to(dev)
            o, x = net(X, G)
            l = F.cross_entropy(o.flatten(0, 1), y.flatten(), w, label_smoothing=0.05) + 0.3 * F.cross_entropy(x.flatten(0, 1), y.flatten(), w, label_smoothing=0.05)
            opt.zero_grad()
            l.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 2)
            opt.step()
            sch.step()
            st += 1
            if st % 100 == 0:
                print(st, round(l.item(), 3), round(time.time() - t), 's', flush=True)
        net.eval()
        ok = n = 0
        with torch.no_grad():
            for X, G, y in vl:
                o = net(X.to(dev).flatten(0, 1).float() / 255, G.to(dev).flatten(0, 1))[0].argmax(-1).cpu()
                ok += (o == y).sum().item()
                n += y.numel()
        print(f'epoch {e} syn val {100 * ok / n:.2f}% ({(1 - ok / n) * 64:.2f}/board) {time.time() - t:.0f}s', flush=True)
        for folder in TESTS:
            report(folder, samples(net, folder))
        sys.stdout.flush()
        torch.save(net.state_dict(), a.out)
