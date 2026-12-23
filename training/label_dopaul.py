"""Labels dopaul/chess-pieces-merged from its piece boxes. Takes a part number, 0 to 5."""
import sys
from find import *
import pyarrow.parquet as pq, os
CLS = 'bknpqrBKNPQR'
net = Find(False)
net.load_state_dict(torch.load('finder.pt', map_location='cpu'))
net.eval()
os.makedirs('real', exist_ok=True)
out = []
why = {}
SH = int(sys.argv[1])
N = 6


def one(a):
    j, r = a
    b = r['image']['bytes']
    im = cv2.imdecode(np.frombuffer(b, np.uint8), 1 | 128)
    h, w = im.shape[:2]
    if max(h, w) > 900:
        z = 900 / max(h, w)
        im = cv2.resize(im, None, fx=z, fy=z, interpolation=cv2.INTER_AREA)
        h, w = im.shape[:2]
    _, c, s = locate(net, im)
    if abs(s) < 0.6:
        return 'grid'
    M = np.linalg.inv(H(c))
    up_ = up(H(c), w, h)
    A = r['annotations']
    G = [['.'] * 8 for _ in range(8)]
    off = 0
    for cl, x, y, bw, bh in zip(A['class_id'], A['x_center'], A['y_center'], A['width'], A['height']):
        cx, cy = (x * w, y * h)
        q = M @ np.array([cx, cy, 1])
        q = q[:2] / q[2]
        d = (lambda p0, p1: p1 - p0)(*[(lambda v: v[:2] / v[2])(H(c) @ np.array([q[0], q[1], 1.0]) + up_ * z) for z in (0, 1)])
        n = np.linalg.norm(d) + 1e-06
        e = min(bw * w / 2 / max(1e-06, abs(d[0] / n)), bh * h / 2 / max(1e-06, abs(d[1] / n)))
        half = min(e, 99)
        sq = np.sqrt(abs(cv2.contourArea(np.float32(c)))) / 8
        bx, by = np.array([cx, cy]) - d / n * max(0, half - 0.3 * sq * (1 - min(1, n / sq) * 0.35))
        q = M @ np.array([bx, by, 1])
        q = q[:2] / q[2]
        if not (-0.15 < q[0] < 8.15 and -0.15 < q[1] < 8.15):
            off += 1
            continue
        fx, fy = q % 1
        i, k = (int(np.clip(q[1], 0, 7.99)), int(np.clip(q[0], 0, 7.99)))
        if G[i][k] != '.':
            return 'clash'
        if not (0.08 < fx < 0.92 and 0.05 < fy < 0.95):
            return 'edge'
        G[i][k] = CLS[cl]
    cv2.imwrite(f'real/{j}.jpg', im, [1, 92])
    return dict(id=j, rows=[''.join(g) for g in G], corners=np.asarray(c).tolist(), w=w, h=h)
rows = [r for s in ('train', 'valid', 'test') for r in pq.read_table(f'dl/data/{s}-00000-of-00001.parquet').to_pylist()]
torch.set_num_threads(1)
cv2.setNumThreads(1)
t0 = time.time()
lim = int(sys.argv[2]) if len(sys.argv) > 2 else 10 ** 9
for a in list(enumerate(rows))[SH::N][:lim]:
    o = one(a)
    if isinstance(o, str):
        why[o] = why.get(o, 0) + 1
    else:
        out.append(json.dumps(o))
open(f'real/labels_{SH}.jsonl', 'w').write('\n'.join(out) + '\n')
print('kept', len(out), why, round(time.time() - t0), 's of', len(rows))
