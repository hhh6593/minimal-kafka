#!/usr/bin/env python3
"""이계·심연 땅의 연 픽셀 결 (2026-11-30, docs/9cha_rules.md "이계·심연 땅 픽셀 결").

The 이계의 도시 (tools/city_assets.py) and 심연 (tools/abyss_assets.py) grounds are made from outside art (the user's city
pictures, the Diablo/Patreon maps) as processed material only: cut, laid out, scaled, and, since 2026-11-28, upscaled with
Real-ESRGAN (tools/sr_upscale.py) to the game's own pixels (px 1). The upscale left soft painterly gradients and smears next to
연's pixel sprites, and they were stored as lossy WebP (q72~78). Here the same picture (same size, same place: the walk grid,
the props and the light map are untouched, what is seen is what is hit) is given 연's pixel look:
  1) (the abyss: a light smoothing first, then) a light unsharp mask (radius 1 px) so the edges hold at the sprites' scale,
  2) a mild tone pass where a ground asks for it (day grounds: a little contrast and colour, as 연's fields),
  3) the colours cut to a palette of its own (k-means in OKLab, chroma weighted x2 so a small green bush or a red rune keeps its
     hue against a mass of brown or grey; no dither): flat clusters of pixels with hard edges, as pixel art, and no JPG/SR noise,
  4) stored lossless (WebP): a few colours compress well, and nothing smears them again.

    ground_pixel.py GEAR_DIR [zid ...]    re-make yhunt/<zid>_base.webp from work/<zid>_art_hi.png (ycity_add, yabyss_add)
"""
import os
import sys

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

# per ground: colours, tone (contrast, saturation). Night (ct_downtown: lamps) and the abyss (a light map darkens them in game)
# keep their tone; the downtown's neon glows keep a few more steps.
# 64 colours keep each ground's hues (the k-means below) and kept the eight within the APK's room (16.8 MB at 96, 14 at 64 —
# lossless pays for every grain); the abyss's grounds, dark under their light map, are smoothed a little first (their SR grain,
# not seen in the dark, cost a fifth of their bytes).
PIX = {
    # (이계 땅 바닥 점검 2026-12-05: 64색은 사진 같은 땅의 그늘·아스팔트에 등고선 얼룩을 남겼다 → 128색. 도심은 픽셀 아트 원본을 최근접으로
    # 키운 것(city_assets.py pixel_denoise)이라 날 세우기 없이 — 최근접 덩이 둘레에 테가 생기지 않게)
    'ct_outskirts': {'con': 1.06, 'sat': 1.12, 'n': 128},
    'ct_front': {'con': 1.06, 'sat': 1.1, 'n': 128},
    'ct_ruins': {'con': 1.05, 'sat': 1.08, 'n': 128},
    'ct_downtown': {'n': 128, 'sharp': 0},
    # (화질 되살림 2026-12-05: 심연 넷은 APK 크기 때문에 64색에 먼저 부드럽게(바이트 1/5)였다. 크기 한도가 없어져 이계처럼 128색, 부드럽게 없이:
    # 64색은 어두운 돌벽·용암 빛에 얼룩 같은 띠를 남겼다)
    'ab_altar': {'n': 128},
    'ab_cathedral': {'n': 128},
    'ab_chapel': {'n': 128},
    'ab_dungeon': {'n': 128},
}


def _oklab(rgb):
    c = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    m1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
    m2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]])
    return np.cbrt(c @ m1.T) @ m2.T


def pixel_look(im, zid=None, n=64, chroma=2.0, sharp=80, con=1.0, sat=1.0, smooth=False, seed=1):
    """The picture with 연's pixel look (same size). zid takes its settings from PIX."""
    from scipy.cluster.vq import kmeans2
    from scipy.spatial import cKDTree
    o = dict(n=n, con=con, sat=sat, smooth=smooth, sharp=sharp)
    o.update(PIX.get(zid, {}))
    sharp = o['sharp']
    x = im.convert('RGB')
    if o['smooth']:
        x = x.filter(ImageFilter.SMOOTH)
    x = x.filter(ImageFilter.UnsharpMask(radius=1.0, percent=sharp, threshold=1))
    if o['con'] != 1:
        x = ImageEnhance.Contrast(x).enhance(o['con'])
    if o['sat'] != 1:
        x = ImageEnhance.Color(x).enhance(o['sat'])
    a = np.asarray(x).reshape(-1, 3)
    lab = _oklab(a / 255.0)
    lab[:, 1:] *= chroma
    rng = np.random.default_rng(seed)
    sample = lab[rng.choice(len(lab), min(len(lab), 150000), replace=False)]
    cent, _ = kmeans2(sample, o['n'], minit='++', seed=seed, iter=20)
    _, idx = cKDTree(cent).query(lab, workers=4)
    cnt = np.bincount(idx, minlength=len(cent))
    cols = np.stack([np.bincount(idx, weights=a[:, ch], minlength=len(cent)) / np.maximum(cnt, 1) for ch in range(3)], 1)
    return Image.fromarray(cols[idx].round().astype(np.uint8).reshape(im.height, im.width, 3))


def save_base(im, path, zid=None):
    """A ground's base picture: pixel_look, lossless WebP."""
    pixel_look(im, zid).save(path, 'WEBP', lossless=True, quality=80, method=5)


def main(gear, *only):
    for sub in ('ycity_add', 'yabyss_add'):
        work, out = os.path.join(gear, sub, 'work'), os.path.join(gear, sub, 'yhunt')
        for zid in PIX:
            src = os.path.join(work, zid + '_art_hi.png')
            if (only and zid not in only) or not os.path.isfile(src):
                continue
            dst = os.path.join(out, zid + '_base.webp')
            before = os.path.getsize(dst) if os.path.isfile(dst) else 0
            im = Image.open(src)
            if os.path.isfile(dst) and Image.open(dst).size != im.size:
                raise SystemExit(f'{zid}: art_hi {im.size} is not the base {Image.open(dst).size}')
            save_base(im, dst, zid)
            print(zid, im.size, f'{before / 1024:.0f} -> {os.path.getsize(dst) / 1024:.0f} KB')


if __name__ == '__main__':
    main(*sys.argv[1:])
