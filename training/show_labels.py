"""Draws the labels over 12 random photos, to check by eye: python show_labels.py <folder> <output.jpg>"""
import sys
from data import *
d = sys.argv[1]
it = load(d)
random.Random(1).shuffle(it)
t = []
for o in it[:12]:
    im = cv2.imread(o['path'])
    M = H(np.float32(o['corners']))
    for i in range(9):
        for a, b in (((0, i), (8, i)), ((i, 0), (i, 8))):
            p = cv2.perspectiveTransform(np.float32([[a, b]]), M)[0]
            cv2.line(im, tuple(map(int, p[0])), tuple(map(int, p[1])), (0, 200, 255), 1)
    for r in range(8):
        for c in range(8):
            if o['rows'][r][c] != '.':
                p = cv2.perspectiveTransform(np.float32([[[c + 0.5, r + 0.5]]]), M)[0][0]
                cv2.putText(im, o['rows'][r][c], (int(p[0]) - 8, int(p[1]) + 8), 0, 0.8, (0, 0, 0), 5)
                cv2.putText(im, o['rows'][r][c], (int(p[0]) - 8, int(p[1]) + 8), 0, 0.8, (80, 255, 80) if o['rows'][r][c].isupper() else (90, 90, 255), 2)
    z = 480 / max(im.shape[:2])
    im = cv2.resize(im, None, fx=z, fy=z, interpolation=cv2.INTER_AREA)
    c = np.zeros((480, 480, 3), np.uint8)
    c[:im.shape[0], :im.shape[1]] = im
    t.append(c)
while len(t) % 4:
    t.append(np.zeros((480, 480, 3), np.uint8))
cv2.imwrite(sys.argv[2], np.vstack([np.hstack(t[i:i + 4]) for i in range(0, len(t), 4)]))
