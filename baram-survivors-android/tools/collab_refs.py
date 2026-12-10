#!/usr/bin/env python3
"""콜라보 무기의 원작 사진 → 곧게 편 무기 그림 (2026-12-10, 사용자 "원작 이미지를 게임 크기 비율로 맞추고 거기에 덧대서 도트를 수정해").

    collab_refs.py build REF_DIR OUT_DIR

REF_DIR: 원작(복제품) 사진들 (SRC의 파일 이름; 출처는 docs/ext_assets.md). 사진은 git 밖(받은 그대로, 사용자가 이 오프라인 게임에서
쓰도록 허락받았다고 함). OUT_DIR/<key>.png: 손잡이 끝(왼쪽) → 칼끝(오른쪽)으로 곧게 편 무기, 배경은 투명, 세로 가운데가 칼의 중심선.
tools/collab_restyle.py가 이것을 게임 크기로 줄여(면적 평균) 색 수를 줄이고 외곽선을 둘러, 칸마다 손잡이·칼끝 축에 붙인다.

SPECS[key]: 사진 파일, 중심선(손잡이 끝에서 칼끝까지 꺾은선, 사진 px)과 점마다 반폭(px), 배경 판정(white / black / wood).
중심선을 따라 1px마다 수직으로 반폭만큼 읽어(쌍선형) 곧게 편다 — 휜 칼은 곧게 펴지고, 게임에서 칸마다 다시 기울어짐.
여러 토막(seg)은 이어 붙임 (유운: 사진 속 세 마디를 한 줄로).
"""
import json
import os
import sys

import numpy as np
from PIL import Image

# 사진 (REF_DIR 안 이름): r1 귀멸의 칼날 일륜도 여럿(흰 바탕), r2 블리치 참월들(흰 바탕), r3 철쇄아(나무 바탕), ino 이노스케 칼(검은 바탕),
# playful 유운(흰 바탕) — docs/ext_assets.md
SPECS = {
    # 맨 아래 칼: 검은 칼날, 검은 둥근 날밑, 검은 끈에 분홍빛 마름모
    'tanjiro': {'src': 'r1.png', 'bg': 'white', 'segs': [[
        (458, 262, 9, 'solid'), (302, 256, 9, 'solid'), (296, 256, 17), (284, 253, 17), (278, 250, 4.5), (250, 240, 4.5), (150, 208, 4.5), (50, 180, 4), (2, 167, 3)]]},
    # 넷째 칼: 노랑·검정 번개 불꽃 무늬 칼날, 금빛 날밑, 흰 끈에 금빛 세모
    'zenitsu': {'src': 'r1.png', 'bg': 'white', 'segs': [[
        (446, 133, 8, 'solid'), (322, 144, 8, 'solid'), (316, 145, 14), (304, 146, 14), (298, 146, 5), (200, 143, 5), (100, 139, 4.5), (2, 134, 3.5)]]},
    # 시해 참월: 검은 칼몸·은빛 날, 날밑 없는 가는 자루 (자루 끝 사슬은 collab_restyle이 덧그림)
    'zangetsu': {'src': 'r2.png', 'bg': 'white', 'segs': [[
        (392, 68, 6), (306, 77, 6), (300, 90, 34), (200, 91, 34), (100, 86, 30), (60, 74, 18), (38, 62, 6)]]},
    # 변신 철쇄아: 휜 송곳니 칼날, 털 뭉치 날밑, 감은 손잡이
    'tessaiga': {'src': 'r3.png', 'bg': 'wood', 'segs': [[
        (562, 282, 9), (470, 262, 9), (445, 256, 34), (415, 247, 30), (405, 243, 22), (300, 200, 22), (200, 158, 20), (120, 118, 18), (70, 80, 12), (48, 55, 4)]]},
    # 이노스케: 일부러 이를 빠뜨린 검은 칼날, 흰 끈 손잡이
    'inosuke': {'src': 'ino.jpg', 'bg': 'black', 'segs': [[
        (1735, 150, 48), (1430, 690, 48), (1400, 735, 52), (1100, 1150, 62), (800, 1560, 62), (500, 1880, 60), (250, 2090, 55), (75, 2192, 30)]]},
    # 유운: 붉은 바탕에 검은 띠 무늬 세 마디, 마디 끝 검은 쇠
    'kokusen': {'src': 'playful.png', 'bg': 'white', 'segs': [
        [(728, 393, 15), (300, 478, 15)],
        [(660, 806, 15), (628, 268, 15)],
        [(606, 228, 15), (300, 425, 15)]]},
}


def is_bg(rgb, kind):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1)
    if kind == 'white':
        return (mn > 232) & (sat < 0.07)
    if kind == 'black':
        return mx < 22
    # 나무: 갈색 결(채도 있음) 또는 아주 짙은 틈 — 쇠는 잿빛(채도 낮고 밝음)
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    return (sat > 0.16) | (lum < 62)


def snap(img, seg, bg, search=7):
    """가는 칼날의 중심선 바로잡기: 점마다 수직으로 ±search 안의 무기 픽셀 가운데로 옮김 (사진에서 눈으로 잡은 선이 몇 px 어긋나도)."""
    a = np.asarray(img.convert('RGB')).astype(float)
    out = []
    for i, p in enumerate(seg):
        x, y, w = p[:3]
        j = min(i, len(seg) - 2)
        t = np.array(seg[j + 1][:2], float) - np.array(seg[j][:2], float)
        t /= max(np.hypot(*t), 1e-6)
        n = np.array([-t[1], t[0]])
        vs = np.arange(-search, search + 1)
        xs = np.clip(np.round(x + n[0] * vs).astype(int), 0, a.shape[1] - 1)
        ys = np.clip(np.round(y + n[1] * vs).astype(int), 0, a.shape[0] - 1)
        m = ~is_bg(a[ys, xs], bg)
        if w <= 6 and m.sum() >= 2 and len(p) < 4:
            off = vs[m].mean()
            out.append((x + n[0] * off, y + n[1] * off, *p[2:]))
        else:
            out.append(p)
    return out


def straighten(img, seg, bg, step=1.0):
    from scipy.ndimage import map_coordinates
    pts = np.array([p[:2] for p in seg], float)
    hw = np.array([p[2] for p in seg], float)
    solid = np.array([len(p) > 3 and p[3] == 'solid' for p in seg])
    d = np.diff(pts, axis=0)
    ln = np.hypot(d[:, 0], d[:, 1])
    cum = np.concatenate([[0], np.cumsum(ln)])
    n = int(cum[-1] / step)
    H = int(np.ceil(hw.max())) + 1
    a = np.asarray(img.convert('RGB')).astype(float)
    out = np.zeros((2 * H + 1, n, 4), np.uint8)
    for i in range(n):
        s = i * step
        k = min(np.searchsorted(cum, s, side='right') - 1, len(d) - 1)
        f = (s - cum[k]) / max(ln[k], 1e-6)
        c = pts[k] + d[k] * f
        w = hw[k] + (hw[k + 1] - hw[k]) * f
        t = d[k] / max(ln[k], 1e-6)
        nn = np.array([-t[1], t[0]])
        vs = np.arange(-H, H + 1)
        xs, ys = c[0] + nn[0] * vs, c[1] + nn[1] * vs
        col = np.stack([map_coordinates(a[..., j], [ys, xs], order=1, mode='nearest') for j in range(3)], -1)
        # (흰 바탕의 흰 손잡이처럼 바탕과 같은 색인 곳: 그 토막은 반폭 안을 통째로)
        ok = (np.abs(vs) <= w) & (~is_bg(col, bg) | bool(solid[k] and solid[min(k + 1, len(solid) - 1)]))
        out[:, i, :3] = np.clip(col, 0, 255).astype(np.uint8)
        out[:, i, 3] = np.where(ok, 255, 0)
    return out


def clean(a):
    """작은 티 지우기: 가장 큰 덩이들만(가장 큰 것의 6% 넘는 것)."""
    from scipy.ndimage import label, binary_opening, binary_dilation
    m = a[..., 3] > 0
    m = binary_opening(m, iterations=1) | (m & ~binary_opening(m, iterations=1) & False)
    lab, n = label(binary_dilation(m, iterations=3))
    lab = lab * m
    if n > 1:
        sz = np.bincount(lab.ravel())[1:]
        m = np.isin(lab, [i + 1 for i in range(n) if sz[i] >= 0.06 * sz.max()])
    a = a.copy()
    a[..., 3] = np.where(m, 255, 0)
    return a


def touch_zangetsu(a):
    """참월 덧대기: 사진의 은빛 날은 흰 바탕과 섞여 못 읽으니, 검은 칼몸(짙은 픽셀)만 남기고 그 아래 가장자리를 따라 은빛 날을 덧그림
    (칼몸 높이의 0.32만큼, 칼몸 쪽 잿빛 → 바깥 흰빛). 자루(앞 22%)는 그대로."""
    a = a.copy()
    rgb = a[..., :3].astype(float)
    lum = 0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]
    W = a.shape[1]
    dark = (a[..., 3] > 0) & ((lum < 125) | (np.arange(W)[None, :] < W * 0.22))
    a[..., 3] = np.where(dark, 255, 0)
    H = a.shape[0]
    out = np.zeros((H + 16, W, 4), np.uint8)
    out[:H] = a
    for x in range(int(W * 0.22), W):
        ys = np.nonzero(dark[:, x])[0]
        if len(ys) < 4:
            continue
        top, bot = ys.min(), ys.max()
        e = max(2, int(round((bot - top) * 0.32)))
        for j in range(e):
            f = j / max(e - 1, 1)
            c = np.array([150, 156, 168]) * (1 - f) + np.array([246, 248, 252]) * f
            out[bot + 1 + j, x] = (*c.astype(np.uint8), 255)
    return out


TOUCH = {'zangetsu': touch_zangetsu}


def build(ref_dir, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    meta = {}
    for key, sp in SPECS.items():
        img = Image.open(os.path.join(ref_dir, sp['src']))
        parts = [straighten(img, snap(img, seg, sp['bg']), sp['bg']) for seg in sp['segs']]
        H = max(p.shape[0] for p in parts)
        gap = 6 if len(parts) > 1 else 0
        W = sum(p.shape[1] for p in parts) + gap * (len(parts) - 1)
        a = np.zeros((H, W, 4), np.uint8)
        x = 0
        for i, p in enumerate(parts):
            y0 = (H - p.shape[0]) // 2
            a[y0:y0 + p.shape[0], x:x + p.shape[1]] = p
            x += p.shape[1]
            if i < len(parts) - 1:  # (마디 사이 사슬: 가는 잿빛 줄)
                a[H // 2 - 1:H // 2 + 2, x:x + gap] = (120, 120, 128, 255)
                x += gap
        if key in TOUCH:
            a = TOUCH[key](a)
        a = clean(a)
        Image.fromarray(a).save(os.path.join(out_dir, key + '.png'))
        meta[key] = {'len': W, 'h': H}
        print(key, W, H)
    json.dump(meta, open(os.path.join(out_dir, 'index.json'), 'w'), indent=1)


if __name__ == '__main__':
    if len(sys.argv) >= 4 and sys.argv[1] == 'build':
        build(sys.argv[2], sys.argv[3])
    else:
        print(__doc__)
