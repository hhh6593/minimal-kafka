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
    '9970003': ('hair', '511', '아카자의 머리', 'pink'),           # 까치집 머리: 짧고 사방으로 뻗친 가시 (2026-12-12 사용자 "사스케·아카자 머리는 색깔놀이, 원작과 안 맞음": 둘 다 569를 색만 바꿨었다)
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
    '9970024': ('hair', '950', '이누야샤의 흰 머리', 'white'),         # 은익섬광 머리(남): 등까지 내려오는 긴 머리를 흰빛으로 (2026-12-11 사용자 "이누야샤 머리는 흰색일텐데")
    '9970013': ('helmet', '803014', '밀짚모자', 'straw'),            # 바캉스 모자(남): 챙 넓은 밀짚모자의 푸른 띠를 붉게, 밀짚은 노랗게 (루피)
                                                                      # (2026-12-11 사용자 "그냥 모자에 빨간줄만 그은거같음": 가을 수확자 모자에 줄을 긋던 것을 띠 있는 원본 모자로)
    # 셋째 묶음 (2026-12-10 사용자 "나머지 목록도 좋은거 같아")
    '9970014': ('cape', '803689', '염주의 불꽃 하오리', 'capeflame'),   # 해군 제독 망토: 흰 바탕, 자락에 붉은 주황 불꽃 (렌고쿠)
    '9970015': ('cape', '803689', '대장의 하오리', 'capebleach'),       # 같은 망토: 흰 바탕, 자락에 검은 띠와 흰 마름모 (블리치)
    '9970016': ('cape', '803689', '마법사의 흰 망토', 'capegold'),      # 같은 망토: 흰 바탕에 금빛 가두리 (프리렌)
    '9970017': ('armor', '803364', '귀살대 제복', 'corps'),             # 해군 제독 검은 제복: 칠흑에 흰 띠
    '9970018': ('helmet', '2803037', '멧돼지 탈', 'boar'),              # 흑호 인형탈: 잿빛 쪽빛 멧돼지 털 (이노스케)
    '9970019': ('hair', '888', '사스케의 머리', 'blackhair'),           # 그림자 검객 머리: 얼굴 옆으로 내려오는 긴 옆머리, 뒤로 뻗친 머리 (원작 사스케), 푸른빛 도는 검정
    '9970020': ('hair', '501', '나루토의 머리', 'yellowhair'),          # 삐죽 머리: 노랑
    '9970021': ('hair', '870', '이타치의 묶은 머리', 'blackhair'),      # 높게 묶은 머리: 검정
    '9970022': ('hair', '934', '젠이츠의 머리', 'tipped'),              # 바람 뻗친 머리: 노랑, 끝(아래 1/3)은 주황
    '9970023': ('hair', '855', '렌고쿠의 머리', 'flamehair'),           # 한 가닥 삐쭉 머리: 금빛, 가장자리는 진홍
    # 넷째 묶음 (2026-12-11 사용자 "요리이치랑 코쿠시보 장비랑 이펙트도"): 숨은 무기와 같은 조건이면 함께 온다
    '9970025': ('armor', '7100003', '요리이치의 하오리', 'burgundy'),     # 남자 기모노: 검붉은 팥빛 (원작: 짙은 붉은 하오리)
    '9970026': ('hair', '870', '요리이치의 긴 머리', 'redblack'),         # 높게 묶은 머리: 붉은 기 도는 검정
    '9970027': ('armor', '7100003', '코쿠시보의 기모노', 'kokupurple'),   # 남자 기모노: 짙은 보랏빛
    '9970028': ('hair', '870', '코쿠시보의 묶은 머리', 'blackhair'),      # 높게 묶은 머리: 검정
    # (2026-12-11 사용자 "호로화 가면도 있으면 좋을듯"): 환영두로의 영면A(804244, 흰 탈에 한쪽만 붉은 무늬 — 이치고 호로 가면과 같은 배치)
    #  → 흰 바탕은 더 희게, 눈구멍은 검게, 붉은 무늬는 진홍으로 또렷이
    '9970029': ('face', '804244', '호로화 가면', 'hollow'),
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
    'cloak': [(0.0, (150, 152, 164)), (0.4, (214, 216, 224)), (0.8, (244, 244, 248)), (1.0, (255, 255, 255))],
    'boar': [(0.0, (34, 40, 56)), (0.45, (88, 98, 122)), (0.8, (150, 160, 182)), (1.0, (214, 220, 232))],
    'blackhair': [(0.0, (6, 8, 16)), (0.5, (22, 26, 44)), (1.0, (70, 80, 120))],
    'yellowhair': [(0.0, (160, 100, 10)), (0.45, (240, 186, 30)), (0.8, (255, 224, 80)), (1.0, (255, 246, 170))],
    'orange': [(0.0, (150, 50, 0)), (0.5, (240, 120, 20)), (1.0, (255, 200, 110))],
    'burgundy': [(0.0, (34, 6, 10)), (0.45, (96, 20, 26)), (0.8, (150, 36, 40)), (1.0, (200, 70, 66))],
    'redblack': [(0.0, (14, 4, 6)), (0.5, (48, 12, 14)), (1.0, (130, 36, 34))],
    'kokupurple': [(0.0, (18, 8, 28)), (0.45, (60, 26, 88)), (0.8, (110, 60, 150)), (1.0, (170, 120, 210))],
    'hollow': [(0.0, (14, 14, 20)), (0.3, (150, 156, 172)), (0.6, (232, 236, 244)), (1.0, (255, 255, 255))],
    'crimson': [(0.0, (110, 0, 10)), (0.5, (200, 20, 30)), (1.0, (255, 110, 80))],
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
    """루피: 원본 모자(바캉스 모자)의 띠(푸른 빛)는 붉게, 나머지 밀짚은 노란 밀짚빛으로. 줄을 새로 긋지 않고 원본의 띠 자리 그대로."""
    c = cell.astype(float)
    rgb = c[..., :3] / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    blue = (c[..., 3] > 0) & (sat > 0.22) & (rgb[..., 2] > rgb[..., 0] + 0.06) & (rgb[..., 2] >= rgb[..., 1] - 0.02)
    a = recolor(cell, RAMPS['straw'], keep_skin=False)
    if blue.any():
        l = 0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]
        lo, hi = np.percentile(l[blue], 2), np.percentile(l[blue], 98)
        l2 = np.clip((l - lo) / max(hi - lo, 1e-3), 0, 1)
        a[blue, :3] = ramp(l2[blue], RAMPS['red'])
    return a


def _bottom(m, frac):
    """m의 아래쪽 frac 줄(덩이의 위에서 아래까지 높이에 대한 몫)과, 열마다 덩이 아랫끝까지의 거리."""
    ys = np.nonzero(m)[0]
    if len(ys) < 4:
        return np.zeros_like(m), None
    y0, y1 = ys.min(), ys.max()
    yy = np.arange(m.shape[0])[:, None] + np.zeros(m.shape)
    return m & (yy >= y1 - (y1 - y0) * frac), yy


def cape_hem(cell, foot, h, mode):
    """흰 망토 셋: capeflame(자락에 불꽃 혀), capebleach(자락 검은 띠에 흰 마름모), capegold(금빛 가두리)."""
    a = recolor(cell, RAMPS['cloak'], keep_skin=False)
    c = cell.astype(float)
    m = (c[..., 3] > 0) & ~outline(c[..., :3])
    if mode == 'capegold':
        from scipy.ndimage import binary_erosion
        edge = m & ~binary_erosion(m)
        a[edge, :3] = (232, 184, 64)
        return a
    ys, xs = np.nonzero(m)
    if len(ys) < 4:
        return a
    y0, y1 = ys.min(), ys.max()
    H = y1 - y0 + 1
    yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
    if mode == 'capeflame':
        # 자락 위로 열마다 출렁이는 불꽃 혀 (높이 H의 20~42%), 아래는 진홍 · 가운데 주황 · 혀끝 노랑
        top = y1 - H * (0.2 + 0.22 * (0.5 + 0.5 * np.sin(xx * 1.3) * np.cos(xx * 0.55)))
        f = m & (yy >= top)
        t = np.clip((yy - top) / np.maximum(y1 - top, 1), 0, 1)
        a[f & (t < 0.3), :3] = (255, 214, 60)
        a[f & (t >= 0.3) & (t < 0.65), :3] = (246, 120, 24)
        a[f & (t >= 0.65), :3] = (200, 28, 30)
        return a
    band = m & (yy >= y1 - H * 0.2)
    l = norm_l(lum(c[..., :3]), band)
    a[band, :3] = ramp(l[band], RAMPS['black'])
    dia = band & ((np.abs((xx % 6) - 2.5) + np.abs((yy - (y1 - H * 0.1)))) < 2.0)
    a[dia, :3] = (240, 240, 244)
    return a


def corps(cell, foot, h):
    c = cell.astype(float)
    hh, s = hue_sat(c[..., :3])
    alpha = c[..., 3] > 0
    skin, line = is_skin(c[..., :3]), outline(c[..., :3])
    belt = alpha & ~skin & ~line & (hh > 15) & (hh < 50) & (s > 0.3)
    a = recolor(cell, RAMPS['black'])
    a[belt, :3] = (238, 238, 242)
    return a


def hair_split(cell, mode):
    """tipped: 노란 머리 아래 1/3 주황 (젠이츠). flamehair: 금빛 머리 가장자리 두 겹 진홍 (렌고쿠)."""
    c = cell.astype(float)
    m = (c[..., 3] > 0) & ~outline(c[..., :3])
    l = norm_l(lum(c[..., :3]), m)
    a = c.copy()
    if not m.any():
        return cell
    a[m, :3] = ramp(l[m], RAMPS['yellowhair'])
    if mode == 'tipped':
        low, _ = _bottom(m, 0.33)
        a[low, :3] = ramp(l[low], RAMPS['orange'])
    else:
        from scipy.ndimage import binary_erosion
        al = c[..., 3] > 0
        rim = m & ~binary_erosion(al, iterations=2)
        a[rim, :3] = ramp(l[rim], RAMPS['crimson'])
    return a.astype(np.uint8)


def hollow(cell):
    """호로 가면: 붉은 무늬는 진홍으로 남기고, 나머지 탈은 흰빛(어두운 눈구멍은 검게). 살빛(이마 위 머리)은 그대로."""
    a = cell.astype(float)
    m = (a[..., 3] > 0) & ~outline(a[..., :3]) & ~is_skin(a[..., :3])
    h, sat = hue_sat(a[..., :3])
    red = m & ((h < 20) | (h > 330)) & (sat > 0.45)
    w = m & ~red
    l = norm_l(lum(a[..., :3]), w)
    a[w, :3] = ramp(l[w], RAMPS['hollow'])
    lr = norm_l(lum(a[..., :3]), red)
    a[red, :3] = ramp(lr[red], RAMPS['crimson'])
    # (입은 모습엔 붉은 무늬가 몇 점뿐이라 호로 가면으로 안 읽힘: 원작처럼 탈의 왼쪽 3할 자리에 위아래로 붉은 줄 두 가닥을 탈 위에만)
    ys, xs = np.nonzero(w)
    if len(xs) and red.sum() < 6:
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        W, H = x1 - x0 + 1, y1 - y0 + 1
        if W >= 4 and H >= 4:
            for cx in (x0 + int(W * 0.22), x0 + int(W * 0.36)):
                for y in range(y0 + int(H * 0.15), y0 + int(H * 0.8) + 1):
                    if w[y, cx]:
                        a[y, cx, :3] = (200, 20, 30)
    return a.astype(np.uint8)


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
            elif how in ('capeflame', 'capebleach', 'capegold'):
                out = cape_hem(cell, (fx, fy), h, how)
            elif how == 'corps':
                out = corps(cell, (fx, fy), h)
            elif how in ('tipped', 'flamehair'):
                out = hair_split(cell, how)
            elif how == 'hollow':
                out = hollow(cell)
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
    if how in ('capeflame', 'capebleach', 'capegold'):
        return Image.fromarray(cape_hem(im, None, 0, how))
    if how == 'corps':
        return Image.fromarray(corps(im, None, 0))
    if how in ('tipped', 'flamehair'):
        return Image.fromarray(hair_split(im, how))
    if how == 'hollow':
        return Image.fromarray(hollow(im))
    return Image.fromarray(recolor(im, RAMPS[how], keep_skin=(how != 'black')))


COMPANION = {'hair': ['back'], 'armor': ['aback'], 'shield': ['sback'], 'weapon': ['wback']}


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
            if kinds.get(kind, {}).get('c' + base) is None:
                continue
            # (2026-12-12 사용자 "이누야샤 머리: 앞모습은 단발인데 뒷머리가 안 보임": 바탕 머리 950의 등 뒤 긴 머리는 따로 된 back 레이어였는데
            #  hair만 옮겨, 앞에선 단발로 보이고 뒷머리는 사라졌다. 바탕이 가진 짝 레이어(머리의 back, 옷의 aback, 방패의 sback, 무기의 wback)도 같은 색으로)
            for part in [kind] + COMPANION.get(kind, []):
                fi = kinds.get(part, {}).get('c' + base)
                if fi is None:
                    continue
                meta = F[fi]
                im = transform(Image.open(os.path.join(assets, 'yhero2', meta[0])), meta, how)
                fn = f's/{part}_{nid}_{cls}.webp'
                im.save(os.path.join(out, fn), 'WEBP', lossless=True, method=6, quality=100)
                ent = {'file': fn, 'cols': meta[1], 'cell': [meta[2], meta[3]], 'foot': [meta[4], meta[5]]}
                if len(meta) > 6 and meta[6]:
                    ent['side'] = meta[6]
                res['layers'].setdefault(cls, {}).setdefault(part, {})['c' + nid] = ent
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
