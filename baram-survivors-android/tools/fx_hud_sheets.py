#!/usr/bin/env python3
"""현대 방어구 격의 그림 (2026-11-28, 사용자가 허락받아 가져온 효과 시트 둘 — docs/9cha_rules.md "현대 방어구 격 고리·도시 네온"):
HUD 고리 시트(hud_rings.jpg: 검은 바탕 3×7, 고리 스물하나)에서 세트의 색으로 고리 여섯을 골라 돌며 퍼지는 짧은 클립으로, 시간 방벽 시트
(time_barrier.jpg) 가운데 줄의 다 덮인 보랏빛 돔 한 칸을 그 안의 사람 그림자를 지우고(가로로 이어 메움) 솟아올랐다 스러지는 클립으로.

    fx_hud_sheets.py SRC_DIR GEAR_DIR        (SRC_DIR: the JPGs; out: GEAR_DIR/yfx_hud/<id>.png + index.json)

바깥 그림을 그대로 붙이지 않음(사용자 규칙): 고리·돔은 효과 재료로만 — 검은(돔은 어두운 회청색) 바탕을 빼고(알파 = 가장 밝은 채널,
색은 그 몫으로 나눠 되돌림: tools/fx_src_sheets.py unblack과 같음), 돌리고·키우고·흐리게 한 프레임을 새로 짓는다. 원본 칸보다 크게 그리지
않는다(고리 지름 약 190 px → 격 크기 1.4~3.6칸 = 67~173 px, 돔 225 px → 영웅 위 약 146 px).

  gx_hud_cyber   고리 8  (분홍·보라)  사이버 방전          gx_hud_cyberh  고리 1  (분홍·파랑 호)  헤드셋 교란
  gx_hud_space   고리 20 (파랑 마디)  2088 에너지 방벽     gx_hud_spaceh  고리 14 (파랑)        캡틴 헬멧 방벽
  gx_hud_rider   고리 3  (주황)       블랙라이더 돌파      gx_hud_riderh  고리 0  (주황 호)     라이더 헬멧
  gx_dome        시간 방벽 2줄 3칸의 돔 — 2088 방벽이 영웅 위에 (fxSelf)
Assets stay out of git (GEAR_DIR); tools/repack_from_apk.py yfx_src_add() puts them in the build with yfx_src's.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

NOISE = 14
COLS = 8
CELL = 216          # 고리 한 칸 (고리 지름 약 190 px + 빛)
RINGS = {           # id: (고리 번호, 도는 쪽)
    'gx_hud_cyber': (8, 1), 'gx_hud_cyberh': (1, -1),
    'gx_hud_space': (20, -1), 'gx_hud_spaceh': (14, 1),
    'gx_hud_rider': (3, 1), 'gx_hud_riderh': (0, -1),
}
RING_N, RING_MS = 16, 50
# 시간 방벽 2줄 3칸 (원본 px): 돔의 상자, 그 안 사람 그림자의 테두리(손으로 그림 — 그 안을 가로로 이어 메움)
DOME_BOX = (505, 212, 730, 335)
DOME_FIG = [(609, 234), (615, 234), (618, 250), (626, 252), (628, 262), (631, 284), (634, 323), (624, 324), (621, 302),
            (617, 324), (606, 324), (610, 290), (611, 262), (612, 252)]
DOME_N, DOME_MS = 20, 70


def unblack(a):
    """float RGB (0~255) on black -> RGBA uint8: alpha the brightest channel (noise cut), colour un-multiplied."""
    m = a.max(-1)
    al = np.clip((m - NOISE) * 255 / (255 - NOISE), 0, 255)
    rgb = np.clip(a * 255 / np.maximum(m, 1)[..., None], 0, 255)
    return np.dstack([rgb, al]).astype(np.uint8)


def ring_centres(im):
    """고리 스물하나의 가운데 (열마다 빈 줄로 나눈 덩이의 상자 가운데)."""
    m = np.asarray(im).astype(float).max(-1)
    W, H = im.size
    out = {}
    for c in range(3):
        x0, x1 = round(c * W / 3), round((c + 1) * W / 3)
        p = ndimage.uniform_filter1d((m[:, x0:x1] > 40).sum(1).astype(float), 9)
        segs, s = [], None
        for y in range(H):
            if p[y] >= 2 and s is None:
                s = y
            if p[y] < 2 and s is not None:
                segs.append((s, y))
                s = None
        if s is not None:
            segs.append((s, H))
        for r, (y0, y1) in enumerate([g for g in segs if g[1] - g[0] > 40]):
            ys, xs = np.nonzero(m[y0:y1, x0:x1] > 40)
            out[r * 3 + c] = ((np.percentile(xs, 0.5) + np.percentile(xs, 99.5)) / 2 + x0, (np.percentile(ys, 0.5) + np.percentile(ys, 99.5)) / 2 + y0)
    return out


def ring_clip(src, cx, cy, turn):
    """고리 하나 → RING_N 프레임: 0.62배에서 퍼지며 나타나(0~4, 4에서 한 번 밝게), 돌며 머물고(5~11), 그 자리에서 스러짐(12~15)."""
    h = CELL // 2
    a = np.asarray(src.crop((round(cx) - h, round(cy) - h, round(cx) + h, round(cy) + h))).astype(np.float32)
    yy, xx = np.mgrid[0:CELL, 0:CELL]
    r = np.hypot(xx - h + 0.5, yy - h + 0.5)
    a *= np.clip((h - 2 - r) / 8, 0, 1)[..., None]  # (모서리의 이웃 고리 빛 빼고)
    base = Image.fromarray(unblack(a), 'RGBA')
    frames = []
    for i in range(RING_N):
        t = min(1, i / 4)
        s = 0.62 + 0.38 * (1 - (1 - t) ** 2)
        al = 0.45 + 0.55 * t if i < 5 else 1 if i < 12 else 1 - (i - 11) / 5
        gain = 1.25 if i in (4, 5) else 1
        im = base.rotate(turn * 3.5 * i, resample=Image.BICUBIC)
        if s < 1:
            n = max(2, round(CELL * s))
            im = im.resize((n, n), Image.LANCZOS)
        f = Image.new('RGBA', (CELL, CELL))
        f.paste(im, ((CELL - im.width) // 2, (CELL - im.height) // 2))
        fa = np.asarray(f).astype(np.float32)
        fa[..., :3] = np.clip(fa[..., :3] * gain, 0, 255)
        fa[..., 3] *= al
        frames.append(Image.fromarray(fa.astype(np.uint8), 'RGBA'))
    return frames


def dome_clean(src):
    """돔 칸의 사람 그림자를 지운 그림 (float RGB): 그림자 테두리 안을 줄마다 왼쪽·오른쪽 빛깔로 이어 메우고 위아래로 살짝 섞음."""
    X0, Y0, X1, Y1 = DOME_BOX
    c = np.asarray(src.crop(DOME_BOX)).astype(np.float32)
    mk = Image.new('L', (X1 - X0, Y1 - Y0), 0)
    ImageDraw.Draw(mk).polygon([(x - X0, y - Y0) for x, y in DOME_FIG], fill=255)
    m = ndimage.binary_dilation(np.asarray(mk) > 0, iterations=2)
    out = c.copy()
    for y in range(m.shape[0]):
        xs = np.nonzero(m[y])[0]
        if not len(xs):
            continue
        l, r = xs.min() - 1, xs.max() + 1
        L, R = c[y, max(0, l - 2):l + 1].mean(0), c[y, r:r + 3].mean(0)
        for x in range(l + 1, r):
            t = (x - l) / (r - l)
            out[y, x] = L * (1 - t) + R * t
    bl = ndimage.uniform_filter(out, size=(3, 1, 1))
    mm = ndimage.binary_dilation(m, iterations=1)
    out[mm] = bl[mm]
    return out


def dome_clip(src):
    """돔 → DOME_N 프레임 (바닥에 붙여): 납작하게 솟아올라(0~5), 일렁이며 머물고(6~14), 스러짐(15~19)."""
    a = dome_clean(src)
    bg = np.median(np.concatenate([a[:6, :20].reshape(-1, 3), a[:6, -20:].reshape(-1, 3)]), 0)  # 어두운 회청색 바탕
    a = np.clip(a - bg, 0, None) * (255 / (255 - bg.max()))
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    a *= np.clip(np.minimum.reduce([xx, w - 1 - xx, yy]) / 5, 0, 1)[..., None]  # (가장자리 0으로)
    base = Image.fromarray(unblack(a), 'RGBA')
    cw, chh = w + 8, h + 6
    frames = []
    for i in range(DOME_N):
        t = min(1, i / 5)
        e = 1 - (1 - t) ** 2
        sx, sy = 0.85 + 0.15 * e, 0.12 + 0.88 * e
        al = 0.5 + 0.5 * t if i < 6 else 1 if i < 15 else 1 - (i - 14) / 5.5
        gain = 1 + 0.12 * math.sin(i * 1.3) if 6 <= i < 15 else 1.15 if i == 5 else 1
        im = base.resize((max(2, round(w * sx)), max(2, round(h * sy))), Image.LANCZOS)
        f = Image.new('RGBA', (cw, chh))
        f.paste(im, ((cw - im.width) // 2, chh - 2 - im.height))
        fa = np.asarray(f).astype(np.float32)
        fa[..., :3] = np.clip(fa[..., :3] * gain, 0, 255)
        fa[..., 3] *= al
        frames.append(Image.fromarray(fa.astype(np.uint8), 'RGBA'))
    return frames


def pack(frames, ms):
    cw, ch = frames[0].size
    n = len(frames)
    gc = min(COLS, n)
    sheet = Image.new('RGBA', (gc * cw, ((n + gc - 1) // gc) * ch))
    bb = []
    for i, f in enumerate(frames):
        sheet.paste(f, ((i % gc) * cw, (i // gc) * ch))
        box = f.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        bb += [box[0], box[1], box[2] - box[0], box[3] - box[1]] if box else [0, 0, 0, 0]
    return sheet, {'w': cw, 'h': ch, 'n': n, 'durs': [ms] * n, 'add': False, 'cls': 'gx', 'k': 1.0, 'cols': gc, 'bb': bb}


def main():
    src, gear = sys.argv[1], sys.argv[2]
    out = os.path.join(gear, 'yfx_hud')
    os.makedirs(out, exist_ok=True)
    index = {}
    rings = Image.open(os.path.join(src, 'hud_rings.jpg')).convert('RGB')
    at = ring_centres(rings)
    for fid, (k, turn) in RINGS.items():
        sheet, index[fid] = pack(ring_clip(rings, *at[k], turn), RING_MS)
        sheet.save(os.path.join(out, fid + '.png'), optimize=True)
        print(fid, 'ring', k, sheet.size)
    sheet, index['gx_dome'] = pack(dome_clip(Image.open(os.path.join(src, 'time_barrier.jpg')).convert('RGB')), DOME_MS)
    sheet.save(os.path.join(out, 'gx_dome.png'), optimize=True)
    print('gx_dome', sheet.size)
    json.dump(index, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
