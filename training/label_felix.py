"""Labels robot-chess-commentator-squares, undoing its flattening with the camera positions it includes. Takes a part number, 0 to 5."""
import sys
from find import *
import pyarrow.parquet as pq, os
SH = int(sys.argv[1])
lim = int(sys.argv[2]) if len(sys.argv) > 2 else 10 ** 9
torch.set_num_threads(1)
cv2.setNumThreads(1)
net = Find(False)
net.load_state_dict(torch.load('finder.pt', map_location='cpu'))
net.eval()
os.makedirs('real_felix', exist_ok=True)
cal = json.load(open('dl/felix/calibration.json'))
out = []
why = {}
rows = [r for s in ('train', 'val', 'test') for r in pq.read_table(f'dl/felix/{s}.parquet').to_pylist()]
NM = '.KQRBNPkqrbnp'
import pyarrow
TL = json.loads(pq.read_schema('dl/felix/train.parquet').metadata[b'huggingface'])['info']['features']
TN = TL['top_left_corner']['names']
LN = (TL['labels'].get('feature') or TL['labels'])['names']
cyc = ['a8', 'h8', 'h1', 'a1']
if SH == 0 and lim < 99:
    print({k: rows[0][k] for k in rows[0] if k != 'warped_image'})
for j, r in list(enumerate(rows))[SH::6][:lim]:
    im = cv2.imdecode(np.frombuffer(r['warped_image']['bytes'], np.uint8), 1)
    _, c, s = locate(net, im)
    if abs(s) < 0.6:
        why['grid'] = why.get('grid', 0) + 1
        continue
    L = r['labels']
    S = np.array([[(lambda n: '.' if n in ('empty', '') else n)(LN[L[f * 8 + 7 - k]]) for f in range(8)] for k in range(8)])
    k = cyc.index(TN[r['top_left_corner']])
    R = np.rot90(S, k)
    A = cal[r['setup_id']]['actual_corners_px']
    dst = np.float32([A[cyc[(k + i) % 4]] for i in range(4)])
    M = cv2.getPerspectiveTransform(np.float32(c), dst)
    h, w = im.shape[:2]
    B = dst
    lo, hi = (B.min(0), B.max(0))
    span = (hi - lo).max()
    lo = lo - span * np.float32([0.25, 0.55])
    hi = hi + span * np.float32([0.25, 0.15])
    z = 760 / max(hi - lo)
    T = np.float32([[z, 0, -lo[0] * z], [0, z, -lo[1] * z], [0, 0, 1]])
    sz = tuple((int(v) for v in np.ceil((hi - lo) * z)))
    o = cv2.warpPerspective(im, T @ M, sz, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(90, 90, 90))
    d = (dst - lo) * z
    cv2.imwrite(f'real_felix/{j}.jpg', o, [1, 92])
    out.append(json.dumps(dict(id=j, rows=[''.join(x) for x in R], corners=d.tolist(), w=sz[0], h=sz[1])))
open(f'real_felix/labels_{SH}.jsonl', 'w').write('\n'.join(out) + '\n')
print('felix kept', len(out), why)
