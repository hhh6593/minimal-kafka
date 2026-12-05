#!/usr/bin/env python3
"""부서지는 소품 (2026-12-05, docs/9cha_rules.md "국내성 다시, 주막 이불, 부서지는 소품").

The user's three prop animations (GEAR_DIR/ext_df/brk/b1.gif 대장간 야영지, b2.gif 봉인석 바닥, b3.gif 보급 천막: 16 frames of
100 ms each, whole then breaking in smoke then broken) are outside art: used only as processed material, never pasted as they
are. Each is made into a sprite sheet at the game's own pixels, in 연's look:
  1) the frames' common box, scaled down (LANCZOS) to 연's size for the thing (a camp about three 48-px hunt tiles across, the
     seal stone two), so one picture pixel is one game pixel, as the units and the maps,
  2) a tone pass toward 연: a little more contrast and colour, a touch warmer (the painted greys of the art are cold and flat
     next to 연's tiles),
  3) every colour moved to the nearest of a palette read off 연's own 국내성 tiles (OKLab, chroma weighted; no dither): flat
     pixel clusters, 연's own hues,
  4) alpha in steps (solid, or the smoke's three veils) and a one-pixel dark outline round the solid shape, as 연's sprites have,
  5) ten frames kept: whole (0), breaking (1~8, frames 1~8 of the art), broken (9, the art's last).

    ext_props.py GEAR_DIR [DEC_DIR]     → GEAR_DIR/ext_props_add/brk_<key>.png + index.json

DEC_DIR (연's decrypted bundles) gives the palette; without it the palette saved last time (palette.png) is used.
index.json: {key: {"file", "name", "cell": [w, h], "n", "ms", "broken", "tiles": [tw, th], "foot": [x, y], "block"}}
  tiles: the footprint in hunt tiles (48 px) — what blocks (block: true) and what is struck, exactly as drawn;
  foot: where the footprint's top-left corner lies in a cell (the sheet is drawn with that point on the tile's corner).
repack_from_apk.py ext_props_add copies the sheets to assets/eprop/ and the index to manifest ui.eprop.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

T = 48
# key: (gif, name, width in game px of the whole thing, footprint tiles, blocks, how far up from the art's bottom the
# footprint's bottom edge lies (px, after scaling))
PROPS = {
    'forge': ('b1.gif', '대장간 야영지', 150, (3, 2), True, 4),
    'seal': ('b2.gif', '봉인석', 100, (2, 2), False, 2),
    'supply': ('b3.gif', '보급 천막', 138, (3, 2), True, 4),
}
FRAMES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 15]
MS = 90


def frames_of(path):
    im = Image.open(path)
    out = []
    for i in range(im.n_frames):
        im.seek(i)
        out.append(im.convert('RGBA').copy())
    return out


def oklab(rgb):
    c = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    m1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
    m2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]])
    return np.cbrt(c @ m1.T) @ m2.T


def yeon_palette(dec, out, n=96):
    """n colours read off 연's own 국내성 tiles (the town map's atlas and its houses' insides): k-means in OKLab."""
    import yeon_maps
    from scipy.cluster.vq import kmeans2
    px = []
    for b, name in (('Maps.unity3d', 'kow_map_kucknaesung_event'), ('Maps_1001.unity3d', 'chip_kow_guknesung_smithy'),
                    ('Maps_1001.unity3d', 'chip_kow_guknesung_jumakwalsuk'), ('Maps_1001.unity3d', 'chip_kow_guknesung_armor')):
        _, atlas = yeon_maps.load_map(os.path.join(dec, b), name)
        a = np.asarray(atlas.convert('RGBA')).reshape(-1, 4)
        px.append(a[a[:, 3] > 200, :3])
    rgb = np.concatenate(px).astype(np.float64) / 255
    rng = np.random.default_rng(3)
    rgb = rgb[rng.choice(len(rgb), min(len(rgb), 120000), replace=False)]
    lab = oklab(rgb) * np.array([1, 2, 2])
    cen, lbl = kmeans2(lab, n, seed=5, minit='++')
    pal = np.array([rgb[lbl == k].mean(0) if (lbl == k).any() else rgb[0] for k in range(n)])
    im = Image.fromarray((pal.reshape(1, n, 3) * 255).round().astype(np.uint8), 'RGB')
    im.save(os.path.join(out, 'palette.png'))
    return pal


def to_palette(rgb, pal):
    from scipy.spatial import cKDTree
    tree = cKDTree(oklab(pal) * np.array([1, 2, 2]))
    _, idx = tree.query(oklab(rgb) * np.array([1, 2, 2]))
    return pal[idx]


def look(fr, w, pal):
    """One frame at the game's pixels in 연's look (see the module's notes)."""
    k = w / fr.width
    h = max(1, round(fr.height * k))
    # (premultiplied: the dark matte round the art's edges does not bleed in)
    a = np.asarray(fr).astype(np.float64) / 255
    pm = Image.fromarray((np.dstack([a[..., :3] * a[..., 3:4], a[..., 3]]) * 255).round().astype(np.uint8), 'RGBA')
    sm = np.asarray(pm.resize((w, h), Image.LANCZOS)).astype(np.float64) / 255
    al = np.clip(sm[..., 3], 0, 1)
    rgb = np.where(al[..., None] > 1e-3, sm[..., :3] / np.maximum(al[..., None], 1e-3), 0)
    rgb = np.clip(rgb, 0, 1)
    x = Image.fromarray((rgb * 255).round().astype(np.uint8), 'RGB')
    x = x.filter(ImageFilter.UnsharpMask(radius=1.0, percent=70, threshold=1))
    x = ImageEnhance.Contrast(x).enhance(1.18)
    x = ImageEnhance.Color(x).enhance(1.3)
    w8 = np.asarray(x).astype(np.float64) / 255
    w8 = np.clip(w8 * np.array([1.05, 1.0, 0.92]) + np.array([0.012, 0.004, 0.0]), 0, 1)  # warmer, as 연's daylight
    flat = to_palette(w8.reshape(-1, 3), pal).reshape(w8.shape)
    # alpha in steps: solid, or the smoke's veils
    st = np.select([al >= 0.62, al >= 0.4, al >= 0.22, al >= 0.1], [1.0, 0.62, 0.4, 0.22], 0)
    out = np.dstack([flat, st])
    # a one-pixel dark outline round the solid shape
    solid = st >= 1
    ring = np.zeros_like(solid)
    ring[1:, :] |= solid[:-1, :]
    ring[:-1, :] |= solid[1:, :]
    ring[:, 1:] |= solid[:, :-1]
    ring[:, :-1] |= solid[:, 1:]
    ring &= ~solid
    edge = ring & (st < 0.62)
    out[edge] = [0.11, 0.09, 0.1, 1.0]
    return Image.fromarray((out * 255).round().astype(np.uint8), 'RGBA')


def main():
    gear = sys.argv[1]
    dec = sys.argv[2] if len(sys.argv) > 2 else None
    src = os.path.join(gear, 'ext_df', 'brk')
    out = os.path.join(gear, 'ext_props_add')
    os.makedirs(out, exist_ok=True)
    if dec:
        pal = yeon_palette(dec, out)
    else:
        pal = np.asarray(Image.open(os.path.join(out, 'palette.png')).convert('RGB')).reshape(-1, 3).astype(np.float64) / 255
    index = {}
    for key, (gif, name, width, (tw, th), block, up) in PROPS.items():
        fr = frames_of(os.path.join(src, gif))
        box = None
        for i in FRAMES:
            b = fr[i].getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
            box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
        # the width is the whole thing's (frame 0), not the smoke's
        b0 = fr[0].getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        k = width / (b0[2] - b0[0])
        cw = round((box[2] - box[0]) * k) + 2
        cells = [look(fr[i].crop(box), cw - 2, pal) for i in FRAMES]
        ch = max(c.height for c in cells) + 2
        sheet = Image.new('RGBA', (cw * len(cells), ch), (0, 0, 0, 0))
        for j, c in enumerate(cells):
            sheet.alpha_composite(c, (j * cw + 1, 1))
        sheet.save(os.path.join(out, f'brk_{key}.png'), optimize=True)
        # the footprint under the whole thing's base: centred on frame 0's middle, its bottom `up` px over the art's bottom
        s0 = sheet.crop((0, 0, cw, ch)).getchannel('A').point(lambda v: 255 if v >= 250 else 0).getbbox()
        mid = (s0[0] + s0[2]) / 2
        foot = [round(mid - tw * T / 2), s0[3] - up - th * T]
        index[key] = {'file': f'brk_{key}.png', 'name': name, 'cell': [cw, ch], 'n': len(cells), 'ms': MS, 'broken': len(cells) - 1,
                      'tiles': [tw, th], 'foot': foot, 'block': block}
        print(key, sheet.size, index[key])
    json.dump(index, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
