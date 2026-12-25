"""Takes one of each piece out of downloaded 3D chess sets: python models.py <folder of .glb files>

Writes local/sets/<name>/<piece>.bin for render/draw.mjs: 32-bit floats, three corners per triangle, each a position
and a direction. Pieces stand on y = 0 and face right, and the king is 1 tall.
"""
import json
import os
import struct
import sys
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
POLYHAVEN = os.path.join(HERE, 'local/polyhaven/chess_set/chess_set.gltf')
# Where the pieces stand in each file: parts to leave out, how far each piece reaches from its middle, how far to turn
# the knight, and each piece's middle, with its own reach if that's different.
SETS = {
    'aitordsgn': ('Chess Pieces by aitordsgn.glb', (), .02, 180, dict(p=(-.1, 0), q=(-.05, 0), b=(0, 0), r=(.05, 0), k=(.1, 0), n=(.15, 0))),
    'stealth86': ('Chess Set by stealth86.glb', ('Board',), 2.3, 0, dict(n=(-18, 12.75), k=(-17.6, 2.49), q=(-17.7, -2.42), b=(-17.7, 7.53), r=(-18, 17.9), p=(-12.8, 17.63))),
    'yariklegendary': ('Chess by YarikLegendary.glb', ('Body',), .015, 180, dict(q=(.119, -.017), k=(.119, .018), b=(.12, .051), n=(.12, .085), r=(.12, -.118), p=(.084, .119))),
    'assis': ('Chess by assis.threedee.glb', ('Board',), .027, 0, dict(k=(-.201, -.028), q=(-.201, .028), b=(-.201, .086), n=(-.201, .143), r=(-.201, .2), p=(-.144, .2))),
    'mzee': ('Chess pieces by Mzee_kanyutie.glb', ('Plane',), .024, 154, dict(b=(-.166, .049), r=(-.113, .056), k=(-.218, .048), q=(-.1, 0), p=(-.06, .026, .018, .018), n=(-.047, .069, .032, .029))),
    'nikolokko': ('Chess pieces by nikolokko.glb', (), .43, 90, dict(k=(0, -1.996), q=(0, -1.1), b=(0, -.257), n=(0, .526), r=(0, 1.346), p=(0, 2.095))),
    'roasterking253': ('Chess Pieces by roasterking253.glb', (), 3, 180, dict(q=(-32.2, 0, 2.7, 3.5), n=(-26.2, 0, 3.25, 3.5), p=(-21, 0, 2, 3.5), k=(-16.1, 0, 2.9, 3.5), b=(-10.4, 0, 2.8, 3.5), r=(-2.8, 0, 2.8, 3.5))),
    'cmzw': ('Wooden Chess Set.glb', ('ChessBoard',), .0175, 20, dict(p=(-.087, .123), n=(-.123, .087), q=(-.122, .019), r=(-.123, .123), b=(-.123, .053), k=(-.122, -.018))),
    'polyhaven': (POLYHAVEN, ('board',), .027, 90, dict(r=(.203, -.202), p=(.203, -.145), b=(.087, -.203), q=(-.029, -.203), k=(.029, -.203), n=(.145, -.201))),
}
TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}


def matrix(node):
    if 'matrix' in node:
        return np.array(node['matrix']).reshape(4, 4).T
    x, y, z, w = node.get('rotation', [0, 0, 0, 1])
    turn = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    out = np.eye(4)
    out[:3, :3] = turn * node.get('scale', [1, 1, 1])
    out[:3, 3] = node.get('translation', [0, 0, 0])
    return out


def triangles(path, skip):
    """Every triangle in the file as 3 corners of position and direction."""
    data = open(path, 'rb').read()
    if data[:4] == b'glTF':
        size = struct.unpack('<I', data[12:16])[0]
        doc, buffers = json.loads(data[20:20 + size]), [data[28 + size:]]
    else:
        doc = json.loads(data)
        buffers = [open(os.path.join(os.path.dirname(path), os.path.basename(b['uri'])), 'rb').read() for b in doc['buffers']]

    def read(i):
        a = doc['accessors'][i]
        view = doc['bufferViews'][a['bufferView']]
        kind, width = np.dtype(TYPES[a['componentType']]), {'SCALAR': 1, 'VEC3': 3}[a['type']]
        size = kind.itemsize * width
        start, step = view.get('byteOffset', 0) + a.get('byteOffset', 0), view.get('byteStride') or size
        raw = np.frombuffer(buffers[view['buffer']], np.uint8, (a['count'] - 1) * step + size, start)
        return raw[np.arange(a['count'])[:, None] * step + np.arange(size)].copy().view(kind).reshape(a['count'], width)

    out = []

    def walk(i, above):
        node = doc['nodes'][i]
        here = above @ matrix(node)
        if any(node.get('name', '').startswith(s) for s in skip):
            return
        for part in doc['meshes'][node['mesh']]['primitives'] if 'mesh' in node else []:
            at = read(part['attributes']['POSITION']) @ here[:3, :3].T + here[:3, 3]
            facing = read(part['attributes']['NORMAL']) @ np.linalg.inv(here[:3, :3])
            facing /= np.linalg.norm(facing, axis=1, keepdims=True) + 1e-12
            corners = read(part['indices'])[:, 0].reshape(-1, 3) if 'indices' in part else np.arange(len(at)).reshape(-1, 3)
            if np.linalg.det(here[:3, :3]) < 0:
                corners = corners[:, ::-1]
            out.append(np.concatenate([at, facing], 1)[corners])
        for child in node.get('children', []):
            walk(child, here)

    for root in doc['scenes'][doc.get('scene', 0)]['nodes']:
        walk(root, np.eye(4))
    return np.concatenate(out)


def alone(piece):
    """Without slivers of the pieces next to it, seen from above."""
    flat = piece[:, :, [0, 2]]
    at = ((flat - flat.min((0, 1))) / np.ptp(flat, axis=(0, 1)).max() * 199).astype(np.int32)
    seen = np.zeros((200, 200), np.uint8)
    for corners in at:
        cv2.fillConvexPoly(seen, corners, 1)
    labels = cv2.connectedComponents(seen)[1][at[:, 0, 1], at[:, 0, 0]]
    return piece[labels == np.bincount(labels).argmax()]


def save(name, pieces, turn):
    tall = np.ptp(pieces['k'][:, :, 1])
    os.makedirs(f'{HERE}/local/sets/{name}', exist_ok=True)
    for t, piece in pieces.items():
        # The order of the corners has to agree with the directions, which some files get wrong.
        out = np.cross(piece[:, 1, :3] - piece[:, 0, :3], piece[:, 2, :3] - piece[:, 0, :3])
        wrong = (out * piece[:, :, 3:].sum(1)).sum(1) < 0
        piece[wrong] = piece[wrong][:, ::-1]
        low = piece[:, :, 1].min()
        foot = piece[piece[:, :, 1] < low + .1 * tall]
        piece[:, :, [0, 2]] -= (foot[:, [0, 2]].max(0) + foot[:, [0, 2]].min(0)) / 2
        piece[:, :, 1] -= low
        piece[:, :, :3] /= tall
        if t == 'n':
            a = np.radians(turn)
            spin = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
            piece[:, :, :3], piece[:, :, 3:] = piece[:, :, :3] @ spin.T, piece[:, :, 3:] @ spin.T
        piece.astype('<f4').tofile(f'{HERE}/local/sets/{name}/{t}.bin')
    print(name, {t: (len(p), round(float(np.ptp(p[:, :, 1])), 2), round(float(np.ptp(p[:, :, 0])), 2)) for t, p in pieces.items()})


if __name__ == '__main__':
    for name, (file, skip, reach, turn, pieces) in SETS.items():
        every = triangles(os.path.join(sys.argv[1], file), skip)
        middle = every[:, :, [0, 2]].mean(1)
        save(name, {t: alone(every[(np.abs(middle - at[:2]) < (at[2:] or reach)).all(1)]) for t, at in pieces.items()}, turn)
