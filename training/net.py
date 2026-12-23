"""The piece model: looks at each square, then at all 64 together."""
import torch, torch.nn as nn, torchvision


class Net(nn.Module):

    def __init__(s, arch='small', d=192, layers=3, pre=True):
        super().__init__()
        m = getattr(torchvision.models, f'mobilenet_v3_{arch}')(weights='IMAGENET1K_V1' if pre else None)
        c = m.features[0][0]
        n = nn.Conv2d(4, c.out_channels, c.kernel_size, c.stride, c.padding, bias=False)
        with torch.no_grad():
            n.weight[:, :3] = c.weight
            n.weight[:, 3] = 0
        m.features[0][0] = n
        s.f = m.features
        ch = {'small': 576, 'large': 960}[arch]
        s.p = nn.Linear(ch, d)
        s.g = nn.Linear(3, d)
        s.pos = nn.Parameter(torch.randn(1, 64, d) * 0.02)
        s.t = nn.TransformerEncoder(nn.TransformerEncoderLayer(d, 4, d * 2, 0.1, batch_first=True, norm_first=True, activation='gelu'), layers, enable_nested_tensor=False)
        s.o = nn.Linear(d, 13)
        s.a = nn.Linear(ch, 13)
        s.register_buffer('mean', torch.tensor([0.485, 0.456, 0.406, 0.0]).view(1, 4, 1, 1))
        s.register_buffer('std', torch.tensor([0.229, 0.224, 0.225, 1.0]).view(1, 4, 1, 1))

    def forward(s, x, g):
        z = s.f((x - s.mean) / s.std).mean((2, 3))
        e = (s.p(z) + s.g(g)).view(-1, 64, s.pos.shape[2]) + s.pos
        return (s.o(s.t(e)), s.a(z).view(-1, 64, 13))
