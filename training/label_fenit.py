"""Labels the Fenit photos from their file names. Takes the zip and a part number, 0 to 5."""
import sys
from find import *
import os, re, zipfile
Z, SH = (sys.argv[1], int(sys.argv[2]))
lim = int(sys.argv[3]) if len(sys.argv) > 3 else 10 ** 9
torch.set_num_threads(1)
cv2.setNumThreads(1)
net = Find(False)
net.load_state_dict(torch.load('finder.pt', map_location='cpu'))
net.eval()
os.makedirs('real_fenit', exist_ok=True)
out = []
why = {}
z = zipfile.ZipFile(Z)
names = sorted((n for n in z.namelist() if re.search('\\.jpe?g$', n, re.I)))
for j, p in list(enumerate(names))[SH::6][:lim]:
    m = re.match('([1-8KQRBNPkqrbnp]+(?:[-_][1-8KQRBNPkqrbnp]+){7})', os.path.basename(p))
    rows = [re.sub('\\d', lambda d: '.' * int(d[0]), r) for r in re.split('[-_]', m[1])] if m else []
    if len(rows) != 8 or any((len(r) != 8 for r in rows)):
        why['name'] = why.get('name', 0) + 1
        continue
    im = cv2.imdecode(np.frombuffer(z.read(p), np.uint8), 1)
    k = 900 / max(im.shape[:2])
    im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    _, c, s = locate(net, im)
    if abs(s) < 0.6:
        why['grid'] = why.get('grid', 0) + 1
        continue
    cv2.imwrite(f'real_fenit/{j}.jpg', im, [1, 92])
    out.append(json.dumps(dict(id=j, rows=rows, corners=np.asarray(c).tolist(), w=im.shape[1], h=im.shape[0])))
open(f'real_fenit/labels_{SH}.jsonl', 'w').write('\n'.join(out) + '\n')
print('fenit kept', len(out), why, flush=True)
