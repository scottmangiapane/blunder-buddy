"""Saves both models for the browser: python export.py small <pieces.pt> <finder.pt> <folder>"""
import sys
import torch, os, onnx, onnxruntime as ort, numpy as np
from net import Net
from find import Find


class R(torch.nn.Module):

    def __init__(s, n):
        super().__init__()
        s.n = n

    def forward(s, x, g):
        n = s.n
        z = n.f((x - n.mean) / n.std).mean((2, 3))
        e = (n.p(z) + n.g(g)).view(1, 64, -1) + n.pos
        return n.o(n.t(e)).view(64, 13)


class FF(torch.nn.Module):

    def __init__(s, n):
        super().__init__()
        s.n = n

    def forward(s, x):
        return s.n(x)[0].view(4, 2)


def go(m, args, out):
    m.eval()
    torch.onnx.export(m, args, out + '.tmp', dynamo=False, opset_version=17)
    o = onnx.load(out + '.tmp')
    from onnx import numpy_helper, helper, TensorProto
    new = []
    casts = []
    for t in o.graph.initializer:
        a = numpy_helper.to_array(t)
        if a.dtype == np.float32 and a.size > 256:
            new.append(numpy_helper.from_array(a.astype(np.float16), t.name + '_h'))
            casts.append(helper.make_node('Cast', [t.name + '_h'], [t.name], to=TensorProto.FLOAT))
        else:
            new.append(t)
    del o.graph.initializer[:]
    o.graph.initializer.extend(new)
    n = list(o.graph.node)
    del o.graph.node[:]
    o.graph.node.extend(casts + n)
    onnx.checker.check_model(o)
    onnx.save(o, out)
    os.remove(out + '.tmp')
    s = ort.InferenceSession(out)
    y = s.run(None, {i.name: a.numpy() for i, a in zip(s.get_inputs(), args)})[0]
    with torch.no_grad():
        print(out, round(os.path.getsize(out) / 1000000.0, 2), 'MB max diff', float(np.abs(y - m(*args).numpy()).max()))

if __name__ == '__main__':
    arch, rd, fd, out = sys.argv[1:5]
    n = Net(arch, pre=False)
    f = Find(pre=False)
    if rd != '-':
        n.load_state_dict(torch.load(rd, map_location='cpu'))
    if fd != '-':
        f.load_state_dict(torch.load(fd, map_location='cpu'))
    n.eval()
    f.eval()
    go(R(n), (torch.rand(64, 4, 112, 112), torch.rand(64, 3)), out + '/read.onnx')
    go(FF(f), (torch.rand(1, 3, 256, 256),), out + '/find.onnx')
