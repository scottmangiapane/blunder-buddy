"""Drops photos whose labels clearly disagree with the current model, and turns boards labeled from another side. Takes the folders to check."""
import sys, os
from data import *
from net import Net
n = Net('small', pre=False)
n.load_state_dict(torch.load(os.environ.get('MODEL', 'pieces.pt'), map_location='cpu'))
n.eval().to('mps')
for d, turn in ((x, x in ('real_sam', 'real_fenit')) for x in sys.argv[1:]):
    LIM = {'real': 9, 'real_felix': 20, 'real_sam': 12, 'real_fenit': 16}[d]
    empty = 0
    if os.path.exists(d + '/labels_all.jsonl'):
        os.remove(d + '/labels_all.jsonl')
        for f in glob.glob(d + '/raw/*'):
            os.replace(f, d + '/' + os.path.basename(f))
    keep = []
    bad = 0
    turns = {}
    diff = []
    for o in load(d):
        if sum((c != '.' for r in o['rows'] for c in r)) < 2:
            empty += 1
            continue
        im = cv2.imread(o['path'])
        X, G = crops(im, np.float32(o['corners']))
        with torch.no_grad():
            p = n(torch.from_numpy(X[:, :, :, [2, 1, 0, 3]].transpose(0, 3, 1, 2).copy()).to('mps').float() / 255, torch.from_numpy(G).to('mps'))[0][0].argmax(-1).cpu().numpy().reshape(8, 8)
        Y = np.array([[CL.index(c) for c in r] for r in o['rows']])
        b = min(((((np.rot90(Y, k) > 0) != (p > 0)).sum() + ((np.rot90(Y, k) > 6) != (p > 6)).sum(), k) for k in (range(4) if turn else [0])))
        if b[0] > LIM:
            bad += 1
            continue
        Y = np.rot90(Y, b[1])
        turns[b[1]] = turns.get(b[1], 0) + 1
        diff.append((Y != p).sum())
        o['rows'] = [''.join((CL[v] for v in r)) for r in Y]
        o.pop('path')
        keep.append(json.dumps(o))
    os.makedirs(d + '/raw', exist_ok=True)
    for f in glob.glob(d + '/labels_*.jsonl'):
        os.replace(f, d + '/raw/' + os.path.basename(f))
    open(d + '/labels_all.jsonl', 'w').write('\n'.join(keep) + '\n')
    print(d, 'kept', len(keep), 'dropped', bad, 'unlabeled', empty, 'turns', turns, 'model wrong/board before training', round(float(np.mean(diff)), 2), flush=True)
