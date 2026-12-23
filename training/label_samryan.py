"""Labels samryan18/chess-dataset from its file names. Takes a part number, 0 to 5."""
import sys
from find import *
import os, re
SH = int(sys.argv[1])
lim = int(sys.argv[2]) if len(sys.argv) > 2 else 10 ** 9
torch.set_num_threads(1)
cv2.setNumThreads(1)
net = Find(False)
net.load_state_dict(torch.load('finder.pt', map_location='cpu'))
net.eval()
os.makedirs('real_sam', exist_ok=True)
out = []
why = {}
for j, p in list(enumerate(sorted(glob.glob('dl/sam/*.JPG'))))[SH::6][:lim]:
    m = re.match('([1-8KQRBNPkqrbnp]+(?:-[1-8KQRBNPkqrbnp]+){7})', os.path.basename(p))
    rows = [re.sub('\\d', lambda d: '.' * int(d[0]), r) for r in m[1].split('-')] if m else []
    if len(rows) != 8 or any((len(r) != 8 for r in rows)):
        why['name'] = why.get('name', 0) + 1
        continue
    im = cv2.imread(p)
    z = 900 / max(im.shape[:2])
    im = cv2.resize(im, None, fx=z, fy=z, interpolation=cv2.INTER_AREA)
    _, c, s = locate(net, im)
    if s < 0.6:
        why['grid'] = why.get('grid', 0) + 1
        continue
    cv2.imwrite(f'real_sam/{j}.jpg', im, [1, 92])
    out.append(json.dumps(dict(id=j, rows=rows, corners=np.asarray(c).tolist(), w=im.shape[1], h=im.shape[0])))
open(f'real_sam/labels_{SH}.jsonl', 'w').write('\n'.join(out) + '\n')
print('sam kept', len(out), why)
