"""Counts mistakes on the test pictures: each folder here that has a test.json."""
import glob, json, os, numpy as np
TESTS = {os.path.dirname(f): json.load(open(f)) for f in sorted(glob.glob('*/test.json'))}
K = 'bknpqrBKNPQR'


def report(name, pred, verbose=True):
    P = {k: v['rows'] for k, v in TESTS[name].items()}
    tot = occ = col = typ = n = 0
    per = []
    conf = {}
    for k, t in P.items():
        e = sum((t[r][c] != pred[k][r][c] for r in range(8) for c in range(8)))
        per.append((k, e))
        for r in range(8):
            for c in range(8):
                a, b = (t[r][c], pred[k][r][c])
                if (a == '.') != (b == '.'):
                    occ += 1
                elif a != '.':
                    n += 1
                    col += a.isupper() != b.isupper()
                    typ += a.lower() != b.lower()
                    if a != b:
                        conf[a + b] = conf.get(a + b, 0) + 1
    E = [e for _, e in per]
    print(f'{name}: wrong/board mean {np.mean(E):.2f} median {np.median(E)} | occupancy {occ} colour {col} type {typ} of {n} | squares {100 - 100 * sum(E) / (64 * len(E)):.1f}%')
    if verbose:
        print('  ', ' '.join((f'{k}:{e}' for k, e in per)))
        print('  ', sorted(conf.items(), key=lambda x: -x[1])[:14])
