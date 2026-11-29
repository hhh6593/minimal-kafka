"""Walk-grid vs art audit (보이는 것 = 맞는 것 · docs/9cha_rules.md "걷는 칸 점검").
    python3 tools/walk_audit.py WWW OUT [ids...]   (WWW: a built www, repack_from_apk.py; MAN=manifest.json to read another manifest)
For every yhunt and ywar map in WWW/assets/manifest.json: compose the art at world px, read the walk grid, and for each tile
compare its look with the tiles of known label around it (local k-NN in a small feature space, the tile's own 8 neighbours
left out). Flags:
  W  wall tile, 4-touching the reachable open area, that looks like the open ground around (an invisible wall candidate)
  S  reachable open tile that looks like the walls around (a walkable solid candidate)
Writes OUT/<id>_audit.png (red = wall, yellow box = W, magenta box = S, cyan = start) and OUT/audit.json."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

T = 48


def art_of(www, kind, gid, v):
    a = os.path.join(www, 'assets', kind)
    ext = v.get('ext', 'png')
    if v.get('base'):
        im = Image.open(os.path.join(a, f'{gid}_base.{ext}')).convert('RGB')
        k = v.get('px', 1)
        return im.resize((im.width * k, im.height * k), Image.NEAREST) if k != 1 else im
    out = Image.new('RGB', (v['w'], v['h']))
    ch = v['chunk']
    for cy in range(0, (v['h'] + ch - 1) // ch):
        for cx in range(0, (v['w'] + ch - 1) // ch):
            f = os.path.join(a, f'{gid}_{cx}_{cy}.{ext}')
            if os.path.isfile(f):
                out.paste(Image.open(f).convert('RGB'), (cx * ch, cy * ch))
    return out


def grid_of(v):
    return np.array([[c == '.' for c in row] for row in v['walk']], bool)


def reach(walk, start):
    lab, _ = ndimage.label(walk)
    sx, sy = start
    if not walk[sy, sx]:
        # nearest open
        ys, xs = np.nonzero(walk)
        i = np.argmin((xs - sx) ** 2 + (ys - sy) ** 2)
        sx, sy = xs[i], ys[i]
    return lab == lab[sy, sx]


def features(art, C, R):
    a = np.asarray(art.crop((0, 0, C * T, R * T))).astype(np.float32) / 255
    if a.shape[0] < R * T or a.shape[1] < C * T:
        b = np.zeros((R * T, C * T, 3), np.float32)
        b[:a.shape[0], :a.shape[1]] = a
        a = b
    t = a.reshape(R, T, C, T, 3).transpose(0, 2, 1, 3, 4)  # R C T T 3
    c = t[:, :, 8:40, 8:40]
    lum = c @ np.array([0.299, 0.587, 0.114], np.float32)
    mx, mn = c.max(-1), c.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-3), 0)
    gx = np.abs(np.diff(lum, axis=3)).mean((2, 3))
    gy = np.abs(np.diff(lum, axis=2)).mean((2, 3))
    f = np.stack([c[..., 0].mean((2, 3)), c[..., 1].mean((2, 3)), c[..., 2].mean((2, 3)), lum.std((2, 3)),
                  sat.mean((2, 3)), gx + gy, np.percentile(lum.reshape(R, C, -1), 15, axis=2), np.percentile(lum.reshape(R, C, -1), 85, axis=2)], -1)
    w = np.array([1, 1, 1, 1.4, 1.2, 1.6, 0.8, 0.8], np.float32)
    f = (f - f.reshape(-1, 8).mean(0)) / (f.reshape(-1, 8).std(0) + 1e-6) * w
    return f


def p_open(f, walk, rad=10, k=9):
    R, C, _ = f.shape
    P = np.zeros((R, C), np.float32)
    for y in range(R):
        for x in range(C):
            y0, y1, x0, x1 = max(0, y - rad), min(R, y + rad + 1), max(0, x - rad), min(C, x + rad + 1)
            ff = f[y0:y1, x0:x1].reshape(-1, f.shape[-1])
            ll = walk[y0:y1, x0:x1].reshape(-1)
            yy, xx = np.mgrid[y0:y1, x0:x1]
            keep = (np.abs(yy - y) > 1).reshape(-1) | (np.abs(xx - x) > 1).reshape(-1)
            ff, ll = ff[keep], ll[keep]
            d = ((ff - f[y, x]) ** 2).sum(1)
            i = np.argpartition(d, min(k, len(d) - 1))[:k]
            wts = 1 / (d[i] + 0.3)
            P[y, x] = (ll[i] * wts).sum() / wts.sum()
    return P


def audit(www, kind, gid, v, out, thr_w=0.72, thr_s=0.2):
    walk = grid_of(v)
    R, C = walk.shape
    art = art_of(www, kind, gid, v)
    start = v.get('start') or [C // 2, R // 2]
    rc = reach(walk, start) if walk.any() else walk
    f = features(art, C, R)
    P = p_open(f, walk)
    touch = ndimage.binary_dilation(rc, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]]) & ~walk
    inner = np.zeros_like(walk); inner[1:-1, 1:-1] = True  # (the map's rim is always wall: the edge of the world, not a mismatch)
    W = touch & (P >= thr_w) & inner
    S = rc & (P <= thr_s)
    # draw
    im = art.crop((0, 0, C * T, R * T)).convert('RGBA')
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0))
    g = ImageDraw.Draw(ov)
    for y in range(R):
        for x in range(C):
            X, Y = x * T, y * T
            if not walk[y, x]:
                g.rectangle((X, Y, X + T - 1, Y + T - 1), fill=(255, 0, 0, 80))
            if W[y, x]:
                g.rectangle((X + 2, Y + 2, X + T - 3, Y + T - 3), outline=(255, 230, 0, 255), width=4)
            if S[y, x]:
                g.rectangle((X + 2, Y + 2, X + T - 3, Y + T - 3), outline=(255, 0, 255, 255), width=4)
    for x in range(0, C, 5):
        for y in range(0, R, 5):
            g.text((x * T + 2, y * T + 2), f'{x},{y}', fill=(255, 255, 255, 255))
    sx, sy = start
    g.ellipse((sx * T + 10, sy * T + 10, sx * T + 38, sy * T + 38), outline=(0, 255, 255, 255), width=3)
    im = Image.alpha_composite(im, ov).convert('RGB')
    k = 0.5 if max(im.size) > 2600 else 1
    if k != 1:
        im = im.resize((round(im.width * k), round(im.height * k)), Image.BOX)
    im.save(os.path.join(out, f'{gid}_audit.jpg'), quality=85)
    return {'id': gid, 'kind': kind, 'cols': C, 'rows': R, 'open': int(walk.sum()), 'reach': int(rc.sum()),
            'W': [[int(x), int(y), round(float(P[y, x]), 2)] for y, x in zip(*np.nonzero(W))],
            'S': [[int(x), int(y), round(float(P[y, x]), 2)] for y, x in zip(*np.nonzero(S))]}


def main():
    www, out = sys.argv[1], sys.argv[2]
    only = sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    man = json.load(open(os.environ.get('MAN') or os.path.join(www, 'assets', 'manifest.json'), encoding='utf-8'))
    res = {}
    rp = os.path.join(out, 'audit.json')
    if only and os.path.isfile(rp):
        res = json.load(open(rp))
    for kind in ('yhunt', 'ywar'):
        for gid, v in sorted(man.get(kind, {}).items()):
            if only and gid not in only:
                continue
            r = audit(www, kind, gid, v, out)
            res[gid] = r
            print(f"{kind:5} {gid:14} {r['cols']}x{r['rows']} open {r['open']} reach {r['reach']}  W {len(r['W'])}  S {len(r['S'])}", flush=True)
    json.dump(res, open(rp, 'w'), indent=0)


if __name__ == '__main__':
    main()
