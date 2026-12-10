#!/usr/bin/env python3
"""콜라보 숨은 코디 (2026-12-10 사용자 "아카츠키 옷이나 아카자 옷 같은 콜라보 옷도 있으면 좋을듯 고죠 사토루 안대나 머리 등도").

    collab_looks.py WWW OUT_DIR

WWW: 지은 www (assets/ycostume/index.json, assets/yhero2/c/...). OUT_DIR: ycostume_add 꼴의 묶음(index.json {items, layers},
s/<시트>, icons/<id>.png) — tools/repack_from_apk.py COSTUME_ADDS가 합침.

연의 코디 그림(11직업 모두 있는 것)을 그대로 바탕으로, 칸마다 원작 색 배치대로 다시 칠하고 무늬를 덧찍음(직접 그리지 않음):
  아카츠키 망토: 흑란 도포(803335, 발목까지 오는 홀쭉한 겉옷: 그림자 검객의 정복은 덩치가 커 보였다, 사용자) → 깃·띠까지 온통 칠흑
    (원작은 회색 깃이 없다, 사용자), 흰 테 두른 붉은 구름을 몸판에.
  아카자의 옷: 남흑산포복(307133, 팔이 드러난 민소매 조끼: 원작은 나시, 사용자) → 띠 위는 분홍 조끼, 띠는 쪽빛, 띠 아래는 흰 바지,
    드러난 팔(목 아래 살빛)에 원작의 쪽빛 문신 줄.
  아카자의 머리: 삐죽 더벅 머리(569) → 분홍.
  고죠의 흰 머리: 삐죽 머리(501) → 흰빛 도는 은발.
  고죠의 안대: 눈가리개(450810) → 검은 천.
id는 연에 없는 9970xxx. 얻는 길은 web/js/egg.js EGG_LOOKS (숨은 조건), 상점·뽑기·드랍 밖.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

LOOKS = {
    # id: (kind, 바탕 id, 이름, 방법)
    '9970001': ('armor', '803335', '아카츠키 망토', 'akatsuki'),
    '9970002': ('armor', '307133', '아카자의 옷', 'akaza'),
    '9970003': ('hair', '569', '아카자의 머리', 'pink'),
    '9970004': ('hair', '501', '고죠의 흰 머리', 'white'),
    '9970005': ('face', '450810', '고죠의 안대', 'black'),
    # 둘째 묶음 (2026-12-10 사용자 "더 추가할만한 옷이나 얼굴 망토 머리 더 생각해봐")
    '9970006': ('armor', '7100003', '탄지로의 하오리', 'checker'),   # 남자 기모노: 녹색·검정 바둑무늬, 바지는 검정
    '9970007': ('armor', '9990048', '젠이츠의 하오리', 'scales'),    # 노란 기모노: 흰 세모 비늘무늬
    '9970008': ('armor', '9990046', '불쥐의 옷', 'red'),            # 적백 기모노: 온통 붉게 (이누야샤)
    '9970009': ('helmet', '2803063', '반요의 개 귀', 'white'),       # 바람늑대의 귀: 흰 귀
    '9970010': ('helmet', '309248', '나뭇잎 이마 보호대', 'leaf'),   # 수선도사의 머리띠: 쪽빛 띠에 앞쪽 은빛 쇠판
    '9970011': ('face', '804210', '카카시의 복면', 'navy'),          # 청색 복면: 짙은 쪽빛
    '9970012': ('hair', '934', '카카시의 은발', 'silver'),           # 바람 뻗친 머리: 잿빛 은발
    '9970013': ('helmet', '2803023', '밀짚모자', 'straw'),           # 가을 수확자 밀짚모자: 밀짚빛에 붉은 띠 (루피)
}

RAMPS = {
    'black': [(0.0, (6, 6, 10)), (0.5, (24, 24, 30)), (1.0, (70, 72, 84))],
    'coat': [(0.0, (2, 2, 4)), (0.5, (12, 12, 16)), (0.85, (26, 26, 32)), (1.0, (40, 40, 48))],
    'white': [(0.0, (120, 128, 150)), (0.35, (196, 204, 224)), (0.7, (240, 244, 252)), (1.0, (255, 255, 255))],
    'pink': [(0.0, (90, 24, 52)), (0.4, (190, 70, 120)), (0.75, (236, 140, 176)), (1.0, (255, 206, 222))],
    'top': [(0.0, (120, 30, 76)), (0.35, (214, 74, 140)), (0.7, (246, 136, 184)), (1.0, (255, 210, 230))],
    'pants': [(0.0, (110, 112, 126)), (0.4, (196, 198, 208)), (0.75, (236, 236, 240)), (1.0, (255, 255, 255))],
    'sash': [(0.0, (12, 18, 50)), (0.5, (36, 60, 140)), (1.0, (110, 150, 230))],
    'green': [(0.0, (10, 60, 40)), (0.5, (30, 120, 80)), (1.0, (90, 190, 130))],
    'yellow': [(0.0, (150, 96, 10)), (0.45, (230, 170, 30)), (0.8, (252, 214, 70)), (1.0, (255, 240, 150))],
    'red': [(0.0, (80, 8, 12)), (0.45, (170, 24, 30)), (0.8, (220, 50, 50)), (1.0, (255, 120, 110))],
    'navy': [(0.0, (8, 12, 30)), (0.5, (24, 34, 70)), (1.0, (64, 80, 130))],
    'silver': [(0.0, (90, 96, 110)), (0.4, (160, 166, 178)), (0.75, (206, 210, 220)), (1.0, (240, 242, 248))],
    'straw': [(0.0, (130, 90, 30)), (0.45, (214, 170, 70)), (0.8, (244, 210, 110)), (1.0, (255, 236, 170))],
    'steel': [(0.0, (110, 116, 130)), (0.5, (186, 192, 204)), (1.0, (246, 248, 252))],
}


def ramp(l, R):
    xs = np.array([p for p, _ in R])
    out = np.zeros(l.shape + (3,))
    for c in range(3):
        out[..., c] = np.interp(l, xs, [col[c] for _, col in R])
    return out


def lum(rgb):
    return (0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]) / 255.0


def hue_sat(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, s


def is_skin(rgb):
    h, s = hue_sat(rgb)
    return (h > 8) & (h < 45) & (s > 0.15) & (s < 0.55) & (lum(rgb) > 0.55)


def norm_l(l, m):
    """칸 안 칠할 곳의 밝기를 0~1로 펴서 (연의 명암 그대로, 색만 바꿈)."""
    if not m.any():
        return l
    lo, hi = np.percentile(l[m], 3), np.percentile(l[m], 97)
    return np.clip((l - lo) / max(hi - lo, 1e-3), 0, 1)


def outline(rgb):
    return rgb.max(-1) < 30


def recolor(cell, R, keep_skin=True):
    a = cell.astype(float)
    m = (a[..., 3] > 0) & ~outline(a[..., :3])
    if keep_skin:
        m &= ~is_skin(a[..., :3])
    l = norm_l(lum(a[..., :3]), m)
    a[m, :3] = ramp(l[m], R)
    return a.astype(np.uint8)


CLOUD = ["..ww...",
         ".wRRww.",
         "wRRRRRw",
         ".wwwww."]


def stamp(cell, m, cx, cy, flip=False):
    rows = [r[::-1] for r in CLOUD] if flip else CLOUD
    h, w = len(rows), len(rows[0])
    x0, y0 = int(round(cx - w / 2)), int(round(cy - h / 2))
    if x0 < 0 or y0 < 0 or x0 + w > cell.shape[1] or y0 + h > cell.shape[0]:
        return False
    need = np.array([[ch != '.' for ch in r] for r in rows])
    sub = m[y0:y0 + h, x0:x0 + w]
    if sub[need].mean() < 0.8:  # (앞모습은 겉옷이 갈라져 꽉 찬 자리가 없음: 옷 위에 놓이는 점만 찍음)
        return False
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if not sub[y, x]:
                continue
            if ch == 'R':
                cell[y0 + y, x0 + x, :3] = (200, 24, 32)
            elif ch == 'w':
                cell[y0 + y, x0 + x, :3] = (246, 244, 240)
    return True


def akatsuki(cell, foot, h):
    a = recolor(cell, RAMPS['coat'])
    m = (a[..., 3] > 0) & ~is_skin(cell[..., :3].astype(float)) & ~outline(cell[..., :3].astype(float))
    fx, fy = foot
    # 몸판 아래(옷자락)에서 위로: 구름 서너 개, 들어갈 자리에만 (옷이 좁은 옆모습은 하나둘)
    put = 0
    for dx, dy, fl in ((-3, 0.22, False), (3, 0.42, True), (-2, 0.62, False), (4, 0.12, True)):
        for jit in (0, 1, -1, 2, -2):
            if stamp(a, m, fx + dx + jit, fy - h * dy, fl):
                cy = int(round(fy - h * dy))
                m[max(0, cy - 3):cy + 3, :] = False  # (찍은 줄 둘레는 다시 안 씀: 구름끼리 겹치지 않게)
                put += 1
                break
    return a


def akaza(cell, foot, h):
    c = cell.astype(float)
    hh, s = hue_sat(c[..., :3])
    alpha = c[..., 3] > 0
    skin = is_skin(c[..., :3])
    line = outline(c[..., :3])
    sash = alpha & ~skin & ~line & (hh > 15) & (hh < 45) & (s > 0.3)
    ys = np.nonzero(sash)[0]
    cut = int(np.median(ys)) if len(ys) >= 3 else int(foot[1] - h * 0.42)
    a = c.copy()
    yy = np.arange(c.shape[0])[:, None] + np.zeros(c.shape[:2])
    cloth = alpha & ~skin & ~line & ~sash
    l = lum(c[..., :3])
    top, low = cloth & (yy < cut - 1), cloth & (yy > cut + 1)
    for m, R in ((top, RAMPS['top']), (low, RAMPS['pants']), (sash | (cloth & ~top & ~low), RAMPS['sash'])):
        if m.any():
            ln = norm_l(l, m)
            a[m, :3] = ramp(ln[m], R)
    # 문신: 목 아래 드러난 살(팔·가슴)에 네 줄마다 쪽빛 가로줄
    neck = foot[1] - h * 0.6
    tat = skin & (yy > neck) & (yy % 4 == 1)
    a[tat, :3] = (58, 92, 190)
    return a.astype(np.uint8)


def cloth_mask(c):
    return (c[..., 3] > 0) & ~is_skin(c[..., :3]) & ~outline(c[..., :3])


def checker(cell, foot, h):
    """탄지로: 녹색·검정 바둑무늬(2px 칸) 하오리, 다리(발에서 키의 18%)는 검은 바지."""
    c = cell.astype(float)
    m = cloth_mask(c)
    l = norm_l(lum(c[..., :3]), m)
    ys, xs = np.mgrid[0:c.shape[0], 0:c.shape[1]]
    g = ((xs // 2 + ys // 2) % 2 == 0)
    legs = ys > foot[1] - h * 0.18
    a = c.copy()
    for mm, R in ((m & g & ~legs, RAMPS['green']), (m & (~g | legs), RAMPS['black'])):
        if mm.any():
            a[mm, :3] = ramp(l[mm], R)
    return a.astype(np.uint8)


def scales(cell, foot, h):
    """젠이츠: 노란 하오리에 흰 세모 비늘(4px 칸: 위 줄 셋, 아래 줄 하나), 칸 줄마다 엇갈림."""
    c = cell.astype(float)
    m = cloth_mask(c)
    l = norm_l(lum(c[..., :3]), m)
    a = c.copy()
    a[m, :3] = ramp(l[m], RAMPS['yellow'])
    ys, xs = np.mgrid[0:c.shape[0], 0:c.shape[1]]
    xx = (xs + (ys // 4) * 2) % 4
    tri = ((ys % 4 == 0) & (xx < 3)) | ((ys % 4 == 1) & (xx == 1))
    w = m & tri
    a[w, :3] = ramp(np.clip(l[w] * 0.3 + 0.7, 0, 1), RAMPS['white'])
    return a.astype(np.uint8)


def leaf(cell, foot, h, row):
    """나루토: 머리띠를 쪽빛으로, 앞모습(줄 %3 == 0)은 가운데 · 옆모습은 앞쪽(왼쪽) 끝에 은빛 쇠판."""
    a = recolor(cell, RAMPS['navy'], keep_skin=False)
    m = a[..., 3] > 0
    ys, xs = np.nonzero(m)
    if len(xs) < 3 or row % 3 == 1:
        return a
    y0, y1 = ys.min(), ys.max()
    if row % 3 == 0:
        cx = int(round(xs.mean()))
        x0, x1 = cx - 2, cx + 2
    else:
        x0, x1 = xs.min(), xs.min() + 3
    for y in range(y0, y1 + 1):
        for x in range(max(0, x0), min(a.shape[1], x1 + 1)):
            if m[y, x]:
                edge = y in (y0, y1) or x in (x0, x1)
                a[y, x, :3] = (96, 102, 116) if edge else (222, 226, 236)
    return a


def straw(cell, foot, h):
    """루피: 밀짚빛 모자에 붉은 띠 (모자 덩이의 위에서 30~45% 줄, 가운데 쪽)."""
    a = recolor(cell, RAMPS['straw'], keep_skin=False)
    m = a[..., 3] > 0
    ys, xs = np.nonzero(m)
    if len(ys) < 6:
        return a
    y0, H = ys.min(), ys.max() - ys.min() + 1
    W0, W = xs.min(), xs.max() - xs.min() + 1
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    band = m & (yy >= y0 + H * 0.3) & (yy <= y0 + H * 0.45) & (xx > W0 + W * 0.2) & (xx < W0 + W * 0.8) & ~outline(a[..., :3].astype(float))
    a[band, :3] = (200, 30, 36)
    return a


def transform(sheet, meta, how):
    cols, cw, ch, fx, fy = meta[1], meta[2], meta[3], meta[4], meta[5]
    arr = np.asarray(sheet.convert('RGBA')).copy()
    rows = arr.shape[0] // ch
    # 키(서 있는 앞모습 첫 칸의 발에서 가장 위까지): 구름과 띠 자리의 기준
    first = arr[:ch, :cw]
    ys = np.nonzero(first[..., 3] > 0)[0]
    h = (fy - ys.min()) if len(ys) else ch
    for r in range(rows):
        for c in range(cols):
            cell = arr[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
            if not (cell[..., 3] > 0).any():
                continue
            if how == 'akatsuki':
                out = akatsuki(cell, (fx, fy), h)
            elif how == 'akaza':
                out = akaza(cell, (fx, fy), h)
            elif how in ('checker', 'scales', 'straw'):
                out = globals()[how](cell, (fx, fy), h)
            elif how == 'leaf':
                out = leaf(cell, (fx, fy), h, r)
            else:
                out = recolor(cell, RAMPS[how], keep_skin=(how != 'black'))
            arr[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw] = out
    return Image.fromarray(arr)


def icon_of(src, how):
    im = np.asarray(Image.open(src).convert('RGBA')).copy()
    if how == 'akatsuki':
        H = im.shape[0]
        ys = np.nonzero(im[..., 3] > 0)[0]
        return Image.fromarray(akatsuki(im, (im.shape[1] / 2, ys.max() if len(ys) else H), (ys.max() - ys.min()) if len(ys) else H))
    if how == 'akaza':
        ys = np.nonzero(im[..., 3] > 0)[0]
        return Image.fromarray(akaza(im, (im.shape[1] / 2, ys.max()), ys.max() - ys.min()))
    if how in ('checker', 'scales', 'straw'):
        ys = np.nonzero(im[..., 3] > 0)[0]
        return Image.fromarray(globals()[how](im, (im.shape[1] / 2, ys.max()), ys.max() - ys.min()))
    if how == 'leaf':
        return Image.fromarray(leaf(im, None, 0, 0))
    return Image.fromarray(recolor(im, RAMPS[how], keep_skin=(how != 'black')))


def main(www, out):
    assets = os.path.join(www, 'assets')
    ix = json.load(open(os.path.join(assets, 'ycostume', 'index.json'), encoding='utf-8'))
    F = ix['files']
    os.makedirs(os.path.join(out, 's'), exist_ok=True)
    os.makedirs(os.path.join(out, 'icons'), exist_ok=True)
    res = {'items': {}, 'layers': {}}
    for nid, (kind, base, name, how) in LOOKS.items():
        n = 0
        for cls, kinds in ix['layers'].items():
            fi = kinds.get(kind, {}).get('c' + base)
            if fi is None:
                continue
            meta = F[fi]
            im = transform(Image.open(os.path.join(assets, 'yhero2', meta[0])), meta, how)
            fn = f's/{kind}_{nid}_{cls}.webp'
            im.save(os.path.join(out, fn), 'WEBP', lossless=True, method=6, quality=100)
            ent = {'file': fn, 'cols': meta[1], 'cell': [meta[2], meta[3]], 'foot': [meta[4], meta[5]]}
            if len(meta) > 6 and meta[6]:
                ent['side'] = meta[6]
            res['layers'].setdefault(cls, {}).setdefault(kind, {})['c' + nid] = ent
            n += 1
        ic = os.path.join(assets, 'ycostume', 'i', base + '.png')
        it = {'kind': kind, 'name': name, 'grade': 4, 'set': '콜라보'}
        if os.path.isfile(ic):
            icon_of(ic, how).save(os.path.join(out, 'icons', nid + '.png'))
            it['icon'] = 'icons/' + nid + '.png'
        res['items'][nid] = it
        print(nid, name, n, 'classes')
    json.dump(res, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
