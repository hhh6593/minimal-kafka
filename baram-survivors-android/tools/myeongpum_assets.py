#!/usr/bin/env python3
"""명품의 (2026-12-05, 사용자 "명품의를 사용해서 각 직업별 의류나 장비를 추가해줘. 각 직업 특색과 일치하는 컨셉을 가진 명품의를 활용할 것")의 그림:
원작 스타일룸의 명품의 의상과 그 한 벌의 등 장식을 직업마다.

    myeongpum_assets.py fetch GEAR_DIR                  원작 착용 렌더(모든 방향·동작) → GEAR_DIR/sinsu_worn/raw (sinsu_worn.fetch)
    myeongpum_assets.py worn GEAR_DIR YHERO2_SRC        → GEAR_DIR/ymp_add/worn/ (레이어 s_mp_<key>, 그 직업에만)
    myeongpum_assets.py icons GEAR_DIR [REF_DIR]        아이템 그림(원작 렌더) → GEAR_DIR/ymp_add/gicon/
    myeongpum_assets.py sheet GEAR_DIR OUT.png          모아 보기(직업 × 앞·뒤·옆 서기, 옆 걷기, 앞 공격; 어두운 바탕)

길은 tools/cape_assets.py worn 그대로(넥슨 아바타 서버의 착용 렌더에서 맨몸 렌더와 다른 픽셀 = 그 아이템의 제 픽셀을 연 영웅 키 비율로 줄여
연 영웅 시트 꼴에): 아이템은 tools/myeongpum_worn.json (key: item, cls, kind, maxw, outline, lift).
  - kind 'cape' (등): cape_assets와 같다 — 앞·옆은 몸 뒤, 뒤에서는 몸 위(연 망토 순서).
  - kind 'armor' (의상): 연 갑옷 자리(레이어 kind 'armor'; 직업의 z 그대로: 몸 위, 머리 아래). 연 갑옷 대신 원작 의상의 제 픽셀을 입는다
    (원작 맨몸의 살색과 같은 곳은 의상이 아니므로 빠지고 연 몸이 그대로 보임). 시전은 원작 마법 동작(mt 4)의 의상을 쓴다(소매가 연의 든 팔을 따름).
    큰 머리 장식이 아닌 옷이라 가슴 기준 추가 축소는 없음.
다듬기(2026-12-06): 줄일 때 섞지 않는 도트 줄임과 색 줄이기(pixel_down·despeckle·quantize_sheet; 아이콘도 icon_fit), 의상·등은 세로를 연 몸의
목·발바닥에(fit: yeon_line·orig_line), 무기는 칸마다 원작 손을 연 손(yeon_hands·pick_hand: 연 팔 끝, 그 직업 무기가 모이는 주먹이 손에 있으면
그 손)에(orig_hand) 맞추고 원작 몸의 살빛(든 팔)은 뺀다. 연이 무기를 안 그리는 칸(무사의 옆 찌르기)에도 보이게 side(weapon_side).
claw(호령창귀영조): 연 무사의 창처럼 치기에도 서기의 그 무기 그림을 연의 찌르기 손에, 원작의 휘두른 자국은 몸 둘레 제자리에.
out: worn/mp_<key>.webp + index.json {직업: {mp_<key>: {kind, file:'sinsu/…', cols, cell, foot, side}}} — tools/repack_from_apk.py ycape_add()가
ycape_add와 같은 꼴로 합친다(레이어 이름 's_' + 키: s_mp_<key>). 게임은 web/js/myeongpum.js의 worn으로 찾는다. 그림은 저장소에 넣지 않는다.
"""
import json
import math
import os
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cape_assets as ca  # noqa: E402
import sinsu_worn as sw  # noqa: E402

CFG = os.path.join(HERE, 'myeongpum_worn.json')
OUT = 'ymp_add'


def hue_keep(a, m, hr):
    """잔혹천사장미활 (2026-12-05 사용자 "캐릭터 이미지가 겹쳐보임"): 원작의 활 공격 렌더는 맨몸 렌더와 자세가 달라 몸(살색, 머리)까지 '다른 픽셀'로
    남았다. 공격 동작만 그 무기의 색조(hr: [from, to] 도, 0을 넘어 감)와 흰 빛, 그 둘레의 어두운 테두리만 남긴다."""
    from scipy import ndimage
    rgb = a[..., :3].astype(float) / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn + 1e-9
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-9), 0)
    lo, hi = hr
    inh = (h >= lo) | (h <= hi) if lo > hi else (h >= lo) & (h <= hi)
    core = m & (((s > 0.25) & inh) | ((mx > 0.85) & (s < 0.25)))
    return m & (core | (ndimage.binary_dilation(core, iterations=1) & (mx < 0.45)))


# 리터치 (2026-12-06, 사용자 "리소스를 외부에서 딴거랑 좀 도트가 깨지는느낌인데 리터치를 살짝 좀 해야할듯"): 원작 렌더를 연 키(약 0.56배)로
# 줄일 때 sw.scaled는 칸의 평균색(BOX)을 써서 가는 선·무늬가 둘레 색과 섞인 흐린 중간색이 되고(한 장에 수백~천팔백 색), 외곽이 들쭉날쭉했다.
#   pixel_down: 한 칸에 드는 원작 픽셀(4×4 표본) 가운데 나머지와 가장 가까운 것(medoid) — 섞지 않고 원작에 있던 색 하나를 고름(도트 줄임).
#     칸의 RETOUCH_COVER 넘게 그려졌으면 불투명(딱 끊긴 가장자리, 반투명 없음).
#   despeckle: 네 이웃이 서로 비슷한데 혼자 튀는 한 점(줄이며 생긴 티)을 이웃 색으로.
#   quantize_sheet: 한 장을 RETOUCH_COLORS 색으로(디더 없음; 연 영웅 몸 한 장이 450색쯤). 외곽선 색은 그대로.
# 바깥 1px 어두운 외곽선은 그대로 sw.touch_up(연 영웅과 같은 두께). 결과는 무손실 webp.
RETOUCH_COVER, RETOUCH_COLORS = 0.34, 96
# 손 맞춤에서 치기 칸이 서기·걷기 맞춤을 벗어날 수 있는 만큼 (px)
ATK_SLACK = 2
# 손 맞춤으로 옮기는 가장 먼 거리 (px; 원작 손과 연 주먹은 보통 3~9px 차이 — 더 멀면 잘못 잡은 손)
HAND_MAX = 10


def pixel_down(rgba, k, cover=RETOUCH_COVER, n=4, ky=None):
    """Pixel-art downscale k < 1 (ky: its own factor down): each output pixel takes the medoid of n×n samples of its
    source area (a real source colour, never a blend), opaque where at least `cover` of the samples are."""
    ky = k if ky is None else ky
    if k >= 1 and ky >= 1:
        return sw.scaled2(rgba, k, ky) if abs(k - ky) > 1e-6 else sw.scaled(rgba, k)
    h, w = rgba.shape[:2]
    W, Hh = max(1, round(w * k)), max(1, round(h * ky))
    t = (np.arange(n) + 0.5) / n
    sx = np.minimum(w - 1, ((np.arange(W)[:, None] + t[None, :]) * w / W).astype(int)).ravel()
    sy = np.minimum(h - 1, ((np.arange(Hh)[:, None] + t[None, :]) * h / Hh).astype(int)).ravel()
    out = np.zeros((Hh, W, 4), np.uint8)
    for r0 in range(0, Hh, 24):
        r1 = min(Hh, r0 + 24)
        smp = rgba[sy[r0 * n:r1 * n]][:, sx]  # ((r1-r0)*n, W*n, 4)
        smp = smp.reshape(r1 - r0, n, W, n, 4).transpose(0, 2, 1, 3, 4).reshape(r1 - r0, W, n * n, 4)
        on = smp[..., 3] > 0
        # (빈 칸은 건너뜀: 돌린 그림의 네모 캔버스는 거의 비어 있다 — 결과는 같고 몇 배 빠름, tools/weapon_motion.py)
        live = on.any(-1)
        if not live.any():
            continue
        yy, xx = np.nonzero(live)
        smp, on = smp[yy, xx], on[yy, xx]
        rgb = smp[..., :3].astype(np.int16)
        d = np.abs(rgb[:, :, None, :] - rgb[:, None, :, :]).sum(-1, dtype=np.int32)
        cost = np.where(on[:, None, :], d, 0).sum(-1) + np.where(on, 0, 1 << 28)
        pick = cost.argmin(-1)
        o = np.take_along_axis(smp, pick[..., None, None], 1)[:, 0].copy()
        o[..., 3] = np.where(on.mean(-1) >= cover, 255, 0)
        out[r0 + yy, xx] = o
    return out


def despeckle(a, t=110):
    """A lone pixel unlike all of its four neighbours (opaque, and alike among themselves) takes their colour."""
    if min(a.shape[:2]) < 3:
        return a
    rgb = a[..., :3].astype(int)
    op = a[..., 3] > 0
    c = rgb[1:-1, 1:-1]
    nb = [rgb[:-2, 1:-1], rgb[2:, 1:-1], rgb[1:-1, :-2], rgb[1:-1, 2:]]
    nop = op[:-2, 1:-1] & op[2:, 1:-1] & op[1:-1, :-2] & op[1:-1, 2:] & op[1:-1, 1:-1]
    far = np.all([np.abs(c - q).sum(-1) > t for q in nb], 0)
    alike = np.max([np.abs(p - q).sum(-1) for i, p in enumerate(nb) for q in nb[i + 1:]], 0) < t // 2
    m = nop & far & alike
    out = a.copy()
    if m.any():
        mean = sum(q for q in nb) // 4
        # the neighbour colour nearest their mean (a real colour)
        best = np.argmin([np.abs(q - mean).sum(-1) for q in nb], 0)
        pick = np.take_along_axis(np.stack(nb, 2), best[..., None, None], 2)[:, :, 0]
        out[1:-1, 1:-1][m, :3] = pick[m]
    return out


def quantize_sheet(sheet, colors=RETOUCH_COLORS, keep=((22, 18, 26),)):
    """The sheet's opaque colours cut to `colors` (median cut, no dither); the outline colour kept exact."""
    op = sheet[..., 3] > 0
    rgb = sheet[..., :3]
    fixed = np.zeros(op.shape, bool)
    for c in keep:
        fixed |= np.all(rgb == c, -1)
    m = op & ~fixed
    if len(np.unique(rgb[m], axis=0)) <= colors:
        return sheet
    px = rgb[m].reshape(1, -1, 3)
    q = Image.fromarray(px, 'RGB').quantize(colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = sheet.copy()
    out[m, :3] = np.asarray(q.convert('RGB')).reshape(-1, 3)
    return out


def orig_hand(it, ba, m):
    """The original figure's weapon hand in a frame (x, y on the render): the piece's big parts (m less its specks and the
    plain figure's stray differences), then the figure's skin round them — covered by them in the plain render, or showing
    by them in the item render — its biggest patch; None when there is none."""
    from scipy import ndimage
    lab, n = ndimage.label(ndimage.binary_closing(m, iterations=2))
    if not n:
        return None
    sizes = np.bincount(lab.ravel())[1:]
    core = m & np.isin(lab, [i + 1 for i in range(n) if sizes[i] >= 0.15 * sizes.max()])
    near = ndimage.binary_dilation(core, iterations=2)
    sk = (sw.skin(ba) & (ba[..., 3] > 0) & core) | (sw.skin(it) & (it[..., 3] > 0) & near & ~core)
    if sk.sum() < 2:
        return None
    lab, n = ndimage.label(ndimage.binary_dilation(sk, iterations=1))
    big = lab == (np.argmax(np.bincount(lab.ravel())[1:]) + 1)
    ys, xs = np.nonzero(sk & big)
    return float(xs.mean()), float(ys.mean())


def neck_sole(m, top=None):
    """(neck, sole) rows of a plain figure's mask: the sole its lowest drawn row, the neck the narrowest row from 0.2 to
    0.5 of the way down from the top of its head."""
    ys = np.nonzero(m.any(1))[0]
    t, b = ys.min() if top is None else top, ys.max()
    rows = range(t + int(0.2 * (b - t)), t + int(0.5 * (b - t)) + 1)
    w = {y: int(m[y].sum()) for y in rows}
    neck = min(rows, key=lambda y: (w[y], -y))
    return neck, b


def yeon_line(h2, H):
    """연's neck and soles (rows from the feet) standing facing down: its body layer (the bald figure)."""
    meta = H['layers']['body']['base']
    im = np.asarray(Image.open(os.path.join(h2, meta['file'])).convert('RGBA'))
    cw, ch = meta.get('cell', H['cell'])
    fy = meta.get('foot', H['foot'])[1]
    r = H['anims']['idle_down']['row']
    n, s_ = neck_sole(im[r * ch:(r + 1) * ch, 0:cw][..., 3] > 30)
    return n - fy, s_ - fy


def orig_line(render):
    """The original figure's neck and soles (rows from sw.FEET) standing facing down."""
    n, s_ = neck_sole(sw.opaque(render(None, 2, 1)[0]))
    return n - sw.FEET[1], s_ - sw.FEET[1]


def arm_ends(b):
    """연's hands in a body cell (sw.layer_cell's canvas): the far end, from the shoulders, of each bare arm — the skin
    patches that start between the shoulders and the waist (not the head, the ears, the neck's speck or the legs) —
    [(x, y) from the feet]."""
    from scipy import ndimage
    op = b[..., 3] > 100
    rows = np.nonzero(op.any(1))[0]
    if not len(rows):
        return []
    top = rows.min() - sw.POY
    h = -top
    lab, n = ndimage.label(sw.skin_yeon(b) & op)
    pivot = top + 0.35 * h
    out = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 8:
            continue
        X, Y = xs - sw.POX, ys - sw.POY
        if not top + 0.22 * h <= Y.min() <= top + 0.58 * h:
            continue
        d = np.hypot(X, Y - pivot)
        far = d >= np.quantile(d, 0.85)
        out.append((float(X[far].mean()), float(Y[far].mean())))
    return out


def yeon_hands(h2, H):
    """연's hands frame by frame ({(anim, f): (fist, arms)} from the feet): fist — tools/seorabeol_weapon_assets.py
    spear_line's hand (the body's skin where the class's own weapons meet, on class_poses' line) or None; arms — the ends
    of 연's bare arms (arm_ends). pick_hand chooses."""
    import seorabeol_weapon_assets as sr
    auto, _ = sw.class_poses(h2, H, 47)
    fix = sr.spear_line(h2, H)
    body = H['layers']['body']['base']
    out = {}
    for n, a in H['anims'].items():
        if n == 'dead':
            continue
        for f in range(a['n']):
            e, p = fix.get(f'{n}:{f}'), auto.get((a['row'], f))
            fist = (p['gx'] + e['dx'], p['gy'] + e['dy']) if e and p else None
            out[(n, f)] = (fist, arm_ends(sw.layer_cell(h2, H, body, a['row'], f)))
    return out


def pick_hand(entry, near):
    """The 연 hand a weapon goes in (entry: yeon_hands'): the arm end at spear_line's fist where that fist is on a hand
    (the class's weapons are held there), else — a class whose weapons meet elsewhere (the 마도사's rod and orb, the
    도깨비's clubs on its back: the fist falls on the chest) — the arm end nearest `near` (the original's hand)."""
    fist, arms = entry
    if fist and arms:
        c = min(arms, key=lambda q: math.hypot(q[0] - fist[0], q[1] - fist[1]))
        if math.hypot(c[0] - fist[0], c[1] - fist[1]) <= 3:
            return c
    if arms:
        return min(arms, key=lambda q: math.hypot(q[0] - near[0], q[1] - near[1]))
    return fist


# 몸을 따라 (2026-12-06, 사용자 "명품의를 입었을때 뭔가 그냥 이미지만 씌워둔 느낌이 넘 강하게 드네"): 의상·등이 몸 위에 붙인 그림처럼 보였다.
#   - 연 몸은 걷기에서 칸마다 머리·목이 오르내리는데(전사 정수리 -42, -41, -40, -42, -41, -40; 격투가 -41, -42, -43, …) 원작 몸은 걷기에서
#     오르내리지 않아, 원작 발 기준으로 옮긴 의상·등은 모든 칸 같은 높이(전사 의상 윗줄 -29)에 박혔다 — 목깃이 턱 밑에서 미끄러지고 머리 뒤
#     장식(신왕의 기운의 붉은 해 등)이 머리와 따로 놀았다.
#   - 원작 걷기는 4칸(서기·한 발·서기·다른 발), 연은 6칸인데 칸 번호 비율(0,0,1,2,2,3)로만 골라, 전사 몸틀은 연이 오른발을 든 칸(2)에 원작
#     왼발 든 옷자락이, 격투가는 연이 가장 크게 딛는 칸(1, 4)에 원작 서기 옷이 갔다(다리는 걷는데 옷은 서 있음).
# body_motion: 칸마다 (1) 원작 칸 j — 연 걸음의 위상(두 발 높이 차: 어느 발을 들었나)과 원작 걸음의 위상이 맞게 원작 4칸을 돌린 자리
# (앞·뒤는 제 방향에서, 옆은 두 발이 겹쳐 앞모습의 위상); (2) 정수리의 오르내림 — 의상은 칸마다 목을 연 목에(발바닥은 발바닥 그대로: 세로
# 비율을 칸마다), 등은 통째로 그만큼; (3) 가로 흔들림 — 연 목의 흔들림에서 원작 목의 흔들림(줄인)을 뺀 만큼(걷기·서기, ±3px).
BOB_MAX = 4


def foot_lift(m, cx, foot):
    """(left, right) lowest drawn rows of a figure's two halves from its feet (a raised foot: more negative)."""
    out = []
    for sl in (m[:, :int(round(cx))], m[:, int(round(cx)):]):
        ys = np.nonzero(sl.any(1))[0]
        out.append(float(ys.max() - foot) if len(ys) else 0.0)
    return out


def walk_phase(asym_y, asym_o):
    """The turn of the original's walk (len(asym_o) frames, one cycle) laid on 연's (len(asym_y), one cycle) that best
    matches which foot is raised (asym: left lowest row less right's): j per 연 frame, or None when either barely lifts."""
    n, m = len(asym_y), len(asym_o)
    if max(abs(v) for v in asym_y) < 2 or max(abs(v) for v in asym_o) < 2:
        return None
    best = None
    for step in range(m * 12):
        phi = step / 12
        js = [int(round(f * m / n + phi)) % m for f in range(n)]
        sc = sum(asym_y[f] * asym_o[js[f]] for f in range(n))
        if best is None or sc > best[0] + 1e-9:
            best = (sc, js)
    return best[1]


def body_motion(h2, H, render, k):
    """{(anim, f): {'j': the original's frame, 'top': 연's head-top shift from its stand (px, 연), 'otop': the original's
    (px, its render), 'dx': the sideways shift (px, 연)}} — see above."""
    body = H['layers']['body']['base']
    out = {}
    ref, phase = {}, {}
    cells = {}

    def bcell(row, f):
        if (row, f) not in cells:
            cells[(row, f)] = sw.layer_cell(h2, H, body, row, f)[..., 3] > 100
        return cells[(row, f)]
    for d, cd in sw.DIRS.items():
        b0 = bcell(H['anims'][f'idle_{d}']['row'], 0)
        o0 = sw.opaque(render(None, cd, 1)[0])
        t0, ot0 = np.nonzero(b0.any(1))[0].min(), np.nonzero(o0.any(1))[0].min()
        ref[d] = (t0, ot0, neck_sole(b0)[0] - t0, neck_sole(o0)[0] - ot0, neck_point(b0)[0], neck_point(o0)[0])
        a = H['anims'].get(f'walk_{d}')
        if a:
            ay = [(lambda q: q[0] - q[1])(foot_lift(bcell(a['row'], f), sw.POX, sw.POY)) for f in range(a['n'])]
            ao = [(lambda q: q[0] - q[1])(foot_lift(sw.opaque(q), *sw.FEET)) for q in render(None, cd, sw.MOTIONS['walk'])]
            phase[d] = walk_phase(ay, ao)
    if phase.get('side') is None:
        phase['side'] = phase.get('down')
    for name, a in H['anims'].items():
        if name == 'dead':
            continue
        motion, d = name.split('_')
        cd = sw.DIRS[d]
        bas = render(None, cd, sw.MOTIONS[motion])
        t0, ot0, drop, odrop, nx0, onx0 = ref[d]
        if motion == 'walk' and phase.get(d) and len(phase[d]) == a['n']:
            pick = phase[d]
        elif motion == 'atk':
            pick = [min(len(bas) - 1, f) for f in range(a['n'])]
        else:
            pick = [min(len(bas) - 1, f * len(bas) // a['n']) for f in range(a['n'])]
        for f in range(a['n']):
            j = pick[f]
            bm, om = bcell(a['row'], f), sw.opaque(bas[j])
            t, ot = np.nonzero(bm.any(1))[0].min(), np.nonzero(om.any(1))[0].min()
            dx = 0.0
            if motion in ('walk', 'idle'):
                dx = (neck_point(bm, int(drop))[0] - nx0) - (neck_point(om, int(odrop))[0] - onx0) * k
                dx = max(-3.0, min(3.0, dx))
            out[(name, f)] = {'j': int(j), 'top': int(max(-BOB_MAX, min(BOB_MAX, t - t0))), 'otop': float(max(-8, min(8, ot - ot0))),
                              'dx': float(dx)}
    return out


# 무기 테두리 (2026-12-06, 사용자 "무기는 테두리에 각 명품의에 어울리는 테두리 전사꺼는 금 혹은 은빛 테두리를 넣으면 오히려 이쁜 느낌도 더 들고
# 도트깨지는것도 가릴 수 있어보이는데"): 무기 레이어(손에 든 것과 등에 멘 칼집)의 바깥 1px을 그 한 벌에 어울리는 금속빛 두 톤으로 — 빛을 받는
# 위·왼쪽 가장자리는 밝은 색(hi), 아래·오른쪽은 어두운 색(lo), 옆으로만 닿는 곳은 그 사이. 이미 있는 검은 외곽선(sw.touch_up의 (22,18,26))은
# 그 자리를 그 색으로 바꾸고(두께가 늘지 않아 몸에 겹쳐도 두 겹이 되지 않음), 외곽선이 없는 그림(동명성왕신검: 원작 픽셀 그대로)은 바깥에 1px을
# 더한다. 빛나는 색(불길·휘두른 빛: 밝고 짙은 색)의 둘레는 그대로. 색은 tools/myeongpum_worn.json "rim" [hi, lo]를 그 한 벌 그림(의상·등·무기)의
# 색 가운데 가장 가까운 것으로(그 한 벌의 팔레트에서).
OUTLINE = (22, 18, 26)


def set_palette(dst, key):
    """The colours of a set's sheets already made (its costume, back and weapon: mp_<prefix>_*; not their 화질 2차 _hd<n> sheets)."""
    import re
    pre = key.split('_')[0]
    cols = []
    for fn in os.listdir(dst):
        if re.search(r'_hd\d+\.webp$', fn):
            continue
        if fn.startswith(f'mp_{pre}_') and fn.endswith('.webp'):
            a = np.asarray(Image.open(os.path.join(dst, fn)).convert('RGBA'))
            cols.append(np.unique(a[a[..., 3] > 0][:, :3], axis=0))
    return np.unique(np.concatenate(cols), axis=0) if cols else np.zeros((0, 3), np.uint8)


def snap(c, pal, far=48):
    """c moved onto the nearest colour of pal when one is within `far` (sum of channel differences)."""
    if not len(pal):
        return tuple(c)
    d = np.abs(pal.astype(int) - np.array(c)).sum(1)
    return tuple(int(v) for v in pal[d.argmin()]) if d.min() <= far else tuple(c)


RIM_TRAIL = 1.6


def rim_sheet(sheet, cell, hi, lo, hd=1):
    """A weapon sheet with its rim (see above), cell by cell. Only round the weapon itself: a part of a cell much bigger
    (RIM_TRAIL times) than the sheet's usual weapon (the median of each cell's biggest part) is a swing's trail (차사의
    보랏빛 낫 자국, 무사의 검은 소용돌이) and keeps its own edge. hd (화질 2차): a sheet of hd px a game px — the rim one game
    px (hd px) thick, lit by the inside within hd px."""
    from scipy.ndimage import binary_dilation, label
    out = sheet.copy()
    cw, ch = cell
    mid = tuple((a + b) // 2 for a, b in zip(hi, lo))
    biggest = []
    for y0 in range(0, sheet.shape[0], ch):
        for x0 in range(0, sheet.shape[1], cw):
            a = sheet[y0:y0 + ch, x0:x0 + cw]
            lab, n = label(a[..., 3] > 0, structure=np.ones((3, 3)))
            if n:
                biggest.append(np.bincount(lab.ravel())[1:].max())
    lim = RIM_TRAIL * float(np.median(biggest)) if biggest else 0
    for y0 in range(0, sheet.shape[0], ch):
        for x0 in range(0, sheet.shape[1], cw):
            a = sheet[y0:y0 + ch, x0:x0 + cw]
            op = a[..., 3] > 0
            if not op.any():
                continue
            rgb = a[..., :3].astype(int)
            mx, mn = rgb.max(-1), rgb.min(-1)
            glow = op & (mx > 150) & ((mx - mn) > 0.55 * mx)
            line = op & np.all(rgb == OUTLINE, -1)
            lab, n = label(op, structure=np.ones((3, 3)))
            sizes = np.bincount(lab.ravel())
            op_w = op & (sizes[lab] <= lim)
            inner = op_w & ~line
            line = line & op_w
            # the rim: the outline where there is one, else a ring outside what is not glowing
            ring = line & binary_dilation(inner & ~glow, iterations=hd)
            if not line.any():
                ring = binary_dilation(inner & ~glow, iterations=hd) & ~op
            # (an outline pixel between two parts of the piece, inside it: left dark)
            ring &= binary_dilation(~op, iterations=hd) | ~line
            if not ring.any():
                continue
            I = np.pad(inner, hd)
            Hh, Ww = inner.shape
            below = np.zeros_like(inner)
            right, above, left = below.copy(), below.copy(), below.copy()
            for q in range(1, hd + 1):
                below |= I[hd + q:hd + q + Hh, hd:hd + Ww]
                right |= I[hd:hd + Hh, hd + q:hd + q + Ww]
                above |= I[hd - q:hd - q + Hh, hd:hd + Ww]
                left |= I[hd:hd + Hh, hd - q:hd - q + Ww]
            lit = below.astype(int) + right - above - left
            c = a.copy()
            c[ring & (lit > 0)] = (*hi, 255)
            c[ring & (lit < 0)] = (*lo, 255)
            c[ring & (lit == 0)] = (*mid, 255)
            out[y0:y0 + ch, x0:x0 + cw] = c
    return out


def rim_file(dst, meta, key, conf, which=None, hd=1):
    """rim_sheet on a made weapon layer's file (meta: its index entry), in place; conf "rim": [hi, lo] or {name: [hi, lo], "pick": name}.
    hd: meta is hd_view of the piece's hd sheet (화질 2차; the set's palette from its 1x sheets)."""
    r = conf.get('rim')
    if not r:
        return
    if isinstance(r, dict):
        r = r[which or r['pick']]
    pal = set_palette(dst, key)
    hi, lo = snap(r[0], pal), snap(r[1], pal)
    p = os.path.join(dst, os.path.basename(meta['file']))
    a = np.asarray(Image.open(p).convert('RGBA'))
    Image.fromarray(rim_sheet(a, meta['cell'], hi, lo, hd)).save(p, 'WEBP', lossless=True, method=6, quality=100)
    print(key, 'rim', hi, lo, os.path.basename(p))


# 무기 오라 (2026-12-07, 사용자 "금빛 테두리 대신 그 무기 색에 맞는 오라가 무기를 감싸면 어떨까" → 오라(부드럽게)를 골랐다): 무기 레이어(든 것·멘
# 칼집) 둘레에 그 무기 제 색의 부드러운 빛을 굽는다 — 테두리(rim_sheet)는 계단진 가장자리를 1px로 그대로 따라 그려 거칠어 보였고, 둘레를 몇 px
# 흐리게 감싸면 도트 깨짐이 빛 속에 묻힌다. 무기 제 픽셀은 그대로, 비어 있던 곳에만(그래서 무기 뒤에 깔림); 검은 외곽선은 그 빛의 짙은 색으로
# 물들인다. 휘두른 자국(rim_sheet과 같은 RIM_TRAIL 셈)과 빛나는 색(불길)의 둘레에는 굽지 않는다. 주인 직업의 몸·옷·등이 무기보다 먼저 그려지는
# 곳(under_masks)에는 빛을 두지 않는다(무기 레이어가 몸 위에 그려지는 칸에서 몸이 물들지 않게). 칸(프레임)마다 세기를 AURA_PULSE로 조금씩 —
# 걸음에 맞춰 숨쉰다. 굽는 것이라 게임에서 드는 값은 없다(그리는 횟수·시트 수 같음; 시트 바이트만 조금 늚).
# tools/myeongpum_worn.json "aura": {"main": 가운데 색, "accent": 바깥 색, "inner": 무기에 닿는 색(없으면 main을 45% 희게), "sigma": 번짐(기본
# AURA_SIGMA; 가는 칼은 작게 + "edge": 무기에 닿는 1px을 또렷이), "alpha": 세기} 또는 "auto"(무기 제 픽셀의 색: aura_colours). "aura"가 없으면
# "rim"(테두리)으로.
AURA_SIGMA = 1.7
AURA_ALPHA = 180
AURA_PULSE = (1.0, 0.82, 0.68, 0.82)


def glow_px(a):
    rgb = a[..., :3].astype(int)
    mx, mn = rgb.max(-1), rgb.min(-1)
    return (a[..., 3] > 0) & (mx > 150) & ((mx - mn) > 0.55 * mx)


def weapon_mask(sheet, cell):
    """The weapon itself in each cell (not a swing trail: a part RIM_TRAIL times bigger than the sheet's usual weapon)."""
    from scipy.ndimage import label
    cw, ch = cell
    big = []
    for y0 in range(0, sheet.shape[0], ch):
        for x0 in range(0, sheet.shape[1], cw):
            lab, n = label(sheet[y0:y0 + ch, x0:x0 + cw, 3] > 0, structure=np.ones((3, 3)))
            if n:
                big.append(np.bincount(lab.ravel())[1:].max())
    lim = RIM_TRAIL * float(np.median(big)) if big else 0
    M = np.zeros(sheet.shape[:2], bool)
    for y0 in range(0, sheet.shape[0], ch):
        for x0 in range(0, sheet.shape[1], cw):
            op = sheet[y0:y0 + ch, x0:x0 + cw, 3] > 0
            lab, n = label(op, structure=np.ones((3, 3)))
            if n:
                M[y0:y0 + ch, x0:x0 + cw] = op & (np.bincount(lab.ravel())[lab] <= lim)
    return M


def aura_colours(sheet, cell):
    """"auto": (main, accent) from the weapon's own colours in the walk and idle rows (no swing trails or flames): the hue that
    weighs most (saturation x brightness), made bright; the accent is the next hue at least 60 degrees away, else main deeper."""
    import colorsys
    M = weapon_mask(sheet, cell)
    Mc = M.copy()
    Mc[6 * cell[1]:] = False
    if Mc.sum() < 200:
        Mc = M
    px = sheet[Mc & (sheet[..., 3] > 200)][:, :3].astype(float)
    px = px[~np.all(px == OUTLINE, 1)] / 255.0
    mx, mn = px.max(1), px.min(1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    keep = (sat > 0.28) & (mx > 0.3)
    rgb = lambda h, s_, v: tuple(int(round(x * 255)) for x in colorsys.hsv_to_rgb(h, s_, v))
    if keep.sum() < max(8, 0.08 * len(px)):
        return (220, 228, 245), (150, 170, 220)
    f, sat, v = px[keep], sat[keep], mx[keep]
    h = np.array([colorsys.rgb_to_hsv(*c)[0] for c in f])
    nb = 24
    hist = np.bincount((h * nb).astype(int) % nb, weights=sat * v, minlength=nb)
    hs = hist + 0.5 * (np.roll(hist, 1) + np.roll(hist, -1))
    b1 = int(hs.argmax())

    def at(b):
        sel = np.abs(((h * nb) - b - 0.5 + nb / 2) % nb - nb / 2) <= 1.5
        return colorsys.rgb_to_hsv(*np.median(f[sel], 0))
    H1, S1, _ = at(b1)
    main = rgb(H1, min(max(S1, 0.55), 0.85), 1.0)
    d = np.minimum(np.abs(np.arange(nb) - b1), nb - np.abs(np.arange(nb) - b1))
    hs2 = np.where(d >= 4, hs, 0)
    b2 = int(hs2.argmax())
    if hs2[b2] >= 0.22 * hs[b1]:
        H2, S2, _ = at(b2)
        return main, rgb(H2, min(max(S2, 0.5), 0.85), 0.95)
    return main, rgb(H1, min(max(S1, 0.55) + 0.15, 0.95), 0.78)


def under_masks(dst, h2, H, metas, meta, kind, hd=1):
    """{(row, f): where the owner's layers drawn before this weapon layer have pixels} in the weapon layer's cell. metas: the
    owner's other layers {kind: meta} (base body·head·back from the build, the set's own costume·back from this tool's dst).
    hd (화질 2차): meta in sheet px of an hd sheet (hd_view); the set's own layers' hd sheets, the build's 1x ones grown hd times."""
    cw, ch = meta['cell']
    wx, wy = meta['foot']
    ims = {}

    def img(m):
        p = os.path.join(dst if m.get('_dst') else h2, os.path.basename(m['file']) if m.get('_dst') else m['file'])
        if p not in ims:
            ims[p] = np.asarray(Image.open(p).convert('RGBA'))[..., 3] > 0
            if hd > 1 and not m.get('_hd'):
                ims[p] = ims[p].repeat(hd, 0).repeat(hd, 1)
        return ims[p]
    if hd > 1:
        metas = {k: (hd_view(m) if m.get('_dst') and m.get('hd') else {**m, 'cell': [v * hd for v in m.get('cell', H['cell'])],
                                                                       'foot': [v * hd for v in m.get('foot', H['foot'])]})
                 for k, m in metas.items()}
    out = {}
    for a in H['anims'].values():
        for f in range(a['n']):
            z = list(a['z'][f])
            if kind == 'wback':
                sd = meta.get('side') or []
                fr = sd[a['row']][f] if a['row'] < len(sd) and f < len(sd[a['row']]) else 'b'
                before = z if fr == 'f' else []
            else:
                before = z[:z.index('weapon')] if 'weapon' in z else []
            m_ = np.zeros((ch, cw), bool)
            for k in before:
                m = metas.get(k)
                if not m:
                    continue
                lw, lh = m.get('cell', H['cell'])
                lx, ly = m.get('foot', H['foot'])
                im = img(m)
                c = im[a['row'] * lh:(a['row'] + 1) * lh, f * lw:(f + 1) * lw]
                # the layer's cell origin in the weapon cell: both cells put their foot on the same point
                ox, oy = wx - lx, wy - ly
                ya, xa = max(0, -oy), max(0, -ox)
                yb, xb = min(c.shape[0], ch - oy), min(c.shape[1], cw - ox)
                if yb > ya and xb > xa:
                    m_[oy + ya:oy + yb, ox + xa:ox + xb] |= c[ya:yb, xa:xb]
            out[(a['row'], f)] = m_
    return out


def aura_sheet(sheet, cell, aura, under=None, hd=1):
    """A weapon sheet with its aura (see above), cell by cell; aura: {main, accent, inner?, sigma?, edge?, alpha?}.
    hd (화질 2차): a sheet of hd px a game px — the glow as wide in game px (sigma, the grown edge hd times)."""
    from scipy.ndimage import binary_dilation, gaussian_filter
    main = np.array(aura['main'], float)
    acc = np.array(aura['accent'], float)
    inner = np.array(aura.get('inner') or (main * 0.55 + 255 * 0.45), float)
    dark = tuple(int(c * 0.28) for c in aura['main'])
    sigma = aura.get('sigma', AURA_SIGMA) * hd
    alpha = aura.get('alpha', AURA_ALPHA)
    M = weapon_mask(sheet, cell)
    out = sheet.copy()
    cw, ch = cell
    for y0 in range(0, sheet.shape[0], ch):
        for x0 in range(0, sheet.shape[1], cw):
            r, f = y0 // ch, x0 // cw
            a = sheet[y0:y0 + ch, x0:x0 + cw]
            m = M[y0:y0 + ch, x0:x0 + cw]
            src = m & ~glow_px(a)
            if src.sum() < 4 * hd * hd:
                continue
            c = out[y0:y0 + ch, x0:x0 + cw]
            c[m & np.all(a[..., :3] == OUTLINE, -1), :3] = dark
            free = a[..., 3] == 0
            if under is not None and (r, f) in under:
                free &= ~under[(r, f)]
            k = AURA_PULSE[f % len(AURA_PULSE)]
            grown = binary_dilation(src, iterations=hd)
            g = np.clip(gaussian_filter(grown.astype(float), sigma) * 1.5, 0, 1)
            sel = free & (g > 0.03)
            t = (1 - g[sel])[:, None]
            col = np.where(t < 0.5, inner * (1 - t * 2) + main * (t * 2), main * (1 - (t - 0.5) * 2) + acc * ((t - 0.5) * 2))
            al = g[sel] * alpha * k
            if aura.get('edge'):
                ring = (grown & free)[sel]
                col[ring] = inner
                al[ring] = np.maximum(al[ring], 200 * k)
            c[sel, :3] = np.clip(col, 0, 255).astype(np.uint8)
            c[sel, 3] = np.clip(al, 0, 255).astype(np.uint8)
    return out


def aura_file(dst, h2, H, meta, key, conf, metas, kind, hd=1):
    """aura_sheet on a made weapon layer's file (meta: its index entry), in place; metas: the owner's layers for under_masks.
    Returns the aura (its colours found). hd: meta is hd_view of the piece's hd sheet, conf['aura'] the 1x one's (the same colours)."""
    p = os.path.join(dst, os.path.basename(meta['file']))
    a = np.asarray(Image.open(p).convert('RGBA'))
    au = conf['aura']
    if au == 'auto' or 'main' not in au:
        mn, ac = aura_colours(a, meta['cell'])
        au = {**({} if au == 'auto' else au), 'main': mn, 'accent': ac}
    Image.fromarray(aura_sheet(a, meta['cell'], au, under_masks(dst, h2, H, metas, meta, kind, hd), hd)).save(p, 'WEBP', lossless=True, method=6, quality=100)
    print(key, 'aura', au['main'], au['accent'], os.path.basename(p), os.path.getsize(p))
    return au


def hd_view(meta):
    """A layer's hd sheet (meta['hd'], 화질 2차) as a meta in its own sheet px: file, cell, foot (× n), side, _hd."""
    h = meta['hd']
    return {**meta, 'file': h['file'], 'cols': h['cols'], 'cell': [v * h['n'] for v in h['cell']], 'foot': [v * h['n'] for v in h['foot']], '_hd': True}


def owner_layers(H, mine, pre):
    """The layers drawn with a weapon on its owner class: base body·head·back (the build) and the set's own costume·back (dst)."""
    L = H['layers']
    metas = {k: L[k]['base'] for k in ('body', 'head', 'back') if 'base' in L.get(k, {})}
    for name, m in mine.items():
        if name.startswith(f'mp_{pre}_') and m['kind'] in ('armor', 'cape', 'helmet'):
            metas[m['kind']] = {**m, '_dst': True}
    return metas


def pieces():
    return {k: v for k, v in json.load(open(CFG, encoding='utf-8')).items() if not k.startswith('_')}


def fetch(gear):
    os.makedirs(os.path.join(gear, 'sinsu_worn', 'raw'), exist_ok=True)
    cfg = os.path.join(tempfile.mkdtemp(), 'mp.json')
    json.dump({k: {**v, 'mode': 'cape'} for k, v in pieces().items()}, open(cfg, 'w', encoding='utf-8'), ensure_ascii=False)
    sw.fetch(gear, cfg)
    return os.path.join(gear, 'sinsu_worn', 'raw')


def heroes(gear, src):
    h2 = os.path.join(gear, OUT, 'work', 'yhero2')
    os.makedirs(h2, exist_ok=True)
    man = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf-8'))
    # (this tool's own layers already in the build are left out: they must not steer class_poses' weapon line)
    for H in man['yhero2'].values():
        if isinstance(H, dict) and 'layers' in H:
            for vs in H['layers'].values():
                for v in [v for v in vs if v.startswith('s_mp_')]:
                    del vs[v]
    json.dump(man['yhero2'], open(os.path.join(h2, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    for H in man['yhero2'].values():
        for vs in H['layers'].values():
            for meta in vs.values():
                p = os.path.join(h2, meta['file'])
                os.makedirs(os.path.dirname(p), exist_ok=True)
                if not os.path.exists(p):
                    os.symlink(os.path.join(src, 'yhero2', meta['file']), p)
    return h2, man['yhero2']


# 모든 직업의 코디 (2026-12-05, 사용자 "명품의 코디는 통합으로 가능하게"): 33부위 모두 11직업 몸에. 크기를 아끼려고 몸틀(애니메이션 줄·프레임 수)과
# 키 비율 k가 같은 직업끼리 한 장을 나눠 쓴다. 몸틀은 셋(격투가, 궁사, 나머지 아홉). 의상은 몸에 딱 맞아야 해 나머지 아홉을 k로 세 무리(큰 0.59: 전사·마도사,
# 가운데 0.56: 도사·차사·무사·천인, 작은 0.52: 도적·주술사·도깨비 — 무리 안의 k 차이 4% 이하, 키 47px에서 2px 아래), 등·머리·무기는 한 무리(k 0.556)로.
# 칸은 그린 곳만큼만(영웅 칸을 품지 않음: 레이어마다 제 칸·발을 가짐).
GROUPS_FIT = {'big': ['warrior', 'magus'], 'mid': ['poet', 'reaper', 'lancer', 'celestial'], 'small': ['rogue', 'mage', 'dokkaebi'],
              'monk': ['monk'], 'archer': ['archer']}
GROUPS_LOOSE = {'std': ['warrior', 'magus', 'poet', 'reaper', 'lancer', 'celestial', 'rogue', 'mage', 'dokkaebi'], 'monk': ['monk'], 'archer': ['archer']}


HANDS = {}
MOTION = {}


def weapon_side(H):
    """costume.js layerOrder's side for a weapon look (tools/seorabeol_weapon_assets.py worn와 같은 셈): the frames 연 draws no
    weapon in (the 무사's side thrust: only its wback) show it all the same, in front of the body ('b' facing up); '' = the
    class's own order. Casts and the fall as 연 has them."""
    side = [[] for _ in range(max(a['row'] for a in H['anims'].values()) + 1)]
    for an, a in H['anims'].items():
        z = a.get('z') or []
        side[a['row']] = ['' if an.startswith(('cast', 'dead')) or (f < len(z) and 'weapon' in z[f])
                          else ('b' if an.endswith('_up') else 'f') for f in range(a['n'])]
    return side if any(c for r in side for c in r) else []


# 손에 든 칼 (2026-12-06, 사용자 "동명성왕신검은 여전히 착용 모습이 이상함"): 원작은 동명성왕신검을 손에 쥐지 않고 등 뒤에 가로로 멘다(서기·걷기는
# 허리 높이에 눕고, 치기는 그 칼집을 멘 채 흰 칼날을 휘두름). 그 렌더를 손 맞춤(group_sheet)으로 옮겨도 가로로 누운 막대가 몸을 가로지르고
# 금빛 끝 장식이 손에서 떨어져 떠 보였다. held: 그 그림을 칼 한 자루로(conf held: src 원작 렌더 [cd, mt, frame], grip 손잡이·tip 칼끝,
# 그 렌더의 픽셀) 잘라 연 전사 칼처럼 쥔다 — tools/sinsu_worn.py weapon_layers 그대로(청룡신검·용무기와 같은 길: 칸마다 연 그 직업 무기들이
# 모이는 손에 손잡이를, 무기 줄을 따라 칼날을, 몸 뒤 칸은 wback으로, 주먹을 그 위에), 줄임만 명품의 도트 줄임(pixel_down·despeckle)과 색 줄이기.
# 그 직업만(명품의 무기는 코디가 아님: myeongpum.js noCoordi).
HELD_COVER = 0.25


def yeon_height(h2, H):
    """연's figure height (feet to the top of the head, standing facing down: body and head layers) — sinsu_worn.build's."""
    ia = H['anims']['idle_down']
    top = None
    for meta in [H['layers']['body']['base'], H['layers'].get('head', {}).get('base')]:
        if not meta:
            continue
        im = np.asarray(Image.open(os.path.join(h2, meta['file'])).convert('RGBA'))
        cw, ch = meta.get('cell', H['cell'])
        fy = meta.get('foot', H['foot'])[1]
        bb = sw.bbox(im[ia['row'] * ch:(ia['row'] + 1) * ch, 0:cw][..., 3] > 30)
        if bb:
            top = bb[1] - fy if top is None else min(top, bb[1] - fy)
    return -top


def held_render(render, item, h):
    """render, but in the held picture's source render (h: conf held, or slung's blade or sheath; its src) the piece's parts that are no part of the sword
    taken off (the plain figure's pixels put back): held "band" [[u0, u1, v0, v1], ...] keeps only what lies in one of
    them (u along the grip-to-tip line from the grip, v across it, + to its right; source pixels) — 동명성왕신검: its
    hilt and guard whole, the blade without the sheath's hanging strap and the black clouds curling off it, the winged
    tip without the cloud trailing past it (blobs at 연's size); with "nored" also the red tassels (sideways bits on an
    upright blade)."""
    cd, mt, j = h.get('src', [2, 1, 0])
    if 'band' not in h and not h.get('nored'):
        return render

    def r(item_, cd_, mt_):
        fr = render(item_, cd_, mt_)
        if item_ != item or (cd_, mt_) != (cd, mt):
            return fr
        ba = render(None, cd_, mt_)
        it, b = fr[min(j, len(fr) - 1)].copy(), ba[min(j, len(ba) - 1)]
        (gx, gy), (tx, ty) = h['grip'], h['tip']
        d = math.hypot(tx - gx, ty - gy)
        yy, xx = np.mgrid[0:it.shape[0], 0:it.shape[1]]
        drop = np.zeros(it.shape[:2], bool)
        if 'band' in h:
            u = ((xx - gx) * (tx - gx) + (yy - gy) * (ty - gy)) / d
            v = ((yy - gy) * (tx - gx) - (xx - gx) * (ty - gy)) / d
            keep = np.zeros(it.shape[:2], bool)
            for u0, u1, v0, v1 in h['band']:
                keep |= (u >= u0) & (u <= u1) & (v >= v0) & (v <= v1)
            drop |= ~keep
        if h.get('nored'):
            c = it[..., :3].astype(int)
            drop |= (c[..., 0] > 110) & (c[..., 0] > 2 * c[..., 1]) & (c[..., 0] > 2 * c[..., 2])
        it[drop] = b[drop]
        out = list(fr)
        out[min(j, len(fr) - 1)] = it
        return out
    return r


def held_weapon(dst, h2, H, cls, key, conf, render, pc_h, hd=1):
    """A 명품의 weapon held as 연 holds the class's own (conf held): {'mp_<key>': meta, ['mp_<key>_wb': meta]} in dst.
    hd (화질 2차): the hd sheets' metas instead (sinsu_worn.weapon_layers hd)."""
    height = yeon_height(h2, H)
    # 연 그 직업 제 무기들만 따른다(빌드에 든 사신수·서라벌 같은 덧붙인 무기 레이어 s_…는 줄을 흐림: 뒤 서기에서 칼을 거꾸로 잡았다), conf held
    # "pose"는 sinsu_worn '_pose'의 칸 고침(휘두른 자국이 큰 치기 칸의 칼 방향)
    ref = [v for v in H['layers'].get('weapon', {}) if not v.startswith('s_')]
    fixes = {'ref': ref, **conf['held'].get('pose', {})}
    poses, Lc = sw.class_poses(h2, H, height, fixes)
    rows = max(a['row'] for a in H['anims'].values()) + 1
    cols = max(a['n'] for a in H['anims'].values())
    hc = {'item': conf['item'], **{k: v for k, v in conf['held'].items() if k not in ('pose', 'band', 'nored')}}
    got = sw.weapon_layers(h2, H, cls, 'mp_' + key, hc, held_render(render, conf['item'], conf['held']), poses, Lc, dst, rows, cols, height, height / pc_h,
                           down=lambda a, k: despeckle(pixel_down(a, k, cover=HELD_COVER)), hd=hd)
    return {piece: as_webp(dst, meta, key, cls) for piece, meta in got.items()}


def as_webp(dst, meta, key, cls, colors=RETOUCH_COLORS):
    """weapon_layers' PNG sheet colour-cut (quantize_sheet) and saved as lossless webp in its place: its meta."""
    png = os.path.join(dst, os.path.basename(meta['file']))
    fn = os.path.basename(png)[:-4] + '.webp'
    sheet = np.asarray(Image.open(png).convert('RGBA'))
    sheet = quantize_sheet(sheet, colors) if colors else sheet
    Image.fromarray(sheet).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=6, quality=100)
    os.remove(png)
    print(key, cls, meta['kind'], 'k', meta['k'], 'bytes', os.path.getsize(os.path.join(dst, fn)))
    return {**meta, 'file': 'sinsu/' + fn}


# 메고 있다가 치기에만 뽑는 칼 (2026-12-06, 사용자 "동명성왕신검은 뒤에서 메고 있다가 공격 시에만 칼을 꺼내는 것"): 원작 그대로 —
#   칼집(wback 레이어): 모든 칸(서기·걷기·치기·시전)에 등에 비스듬히 멘 채. 원작 뒤 서기 렌더의 칼집 한 자루(slung sheath: src·grip·tip·band,
#     끝에 끌리는 검은 구름과 위로 말린 구름은 뺌; 끈과 붉은 술은 붙은 채)를 앞·옆에서는 좌우 뒤집어(원작 앞·옆 렌더에 맞춘 자리) 원작 몸의 목에
#     대한 자리 그대로 연 몸의 목(칸마다: 머리 꼭대기에서 서기의 목만큼 아래, 그 줄의 가운데)에 붙인다 — 몸을 따라 움직이고 떨어져 뜨지 않음.
#     앞·옆은 몸 뒤, 뒤에서는 몸(등) 위(side 'b'/'f'). 치기 칸은 뽑아 간 자루(손잡이·꼭지: 칼집 줄 위 drawn px 아래)를 뺀 빈 칼집.
#   뽑은 칼(weapon 레이어): 치기 칸에만, 원작 치기의 흰 칼날(slung blade: 원작 옆 치기 렌더에서 자루·코등이·날만 band로)을 held처럼 연
#     전사 칼 자리(손·무기 줄)에. 서기·걷기·시전은 손에 아무것도 없음.
def neck_point(mask, drop=None):
    """(x, y) of a figure's neck in a mask (neck_sole's row; or `drop` rows below the top of its head), the middle of
    that row."""
    ys = np.nonzero(mask.any(1))[0]
    if not len(ys):
        return None
    n = neck_sole(mask)[0] if drop is None else ys.min() + drop
    xs = np.nonzero(mask[n])[0]
    return (float(xs.mean()) if len(xs) else float(np.nonzero(mask)[1].mean())), float(n)


def align(cand, vis, body, reach=(60, 24)):
    """The shift (dx, dy) laying mask cand on what shows of the piece in a render (vis): most on it, least on bare
    ground (off vis and off the plain figure, which may hide it)."""
    best, at = None, (0, 0)
    for dy in range(-reach[1], reach[1] + 1):
        c1 = np.roll(cand, dy, 0)
        for dx in range(-reach[0], reach[0] + 1):
            c = np.roll(c1, dx, 1)
            sc = (c & vis).sum() - (c & ~vis & ~body).sum()
            if best is None or sc > best:
                best, at = sc, (dx, dy)
    return at


# 원작 그림 그대로 (2026-12-06, 사용자 "이젠 그냥 원작이랑 다른데 원작 걸 토대로 해야지;;"): 다시 그린 칼(앞 판)은 원작과 달랐다. 칼집과
# 뽑은 칼은 원작 렌더의 제 픽셀을 원작 몸에 대한 크기 그대로 쓴다 — 줄임은 연 키 / 원작 키(머리 꼭대기에서 발바닥: kfig) 하나, 면적 평균
# (area_down: 색을 미리 곱한 BOX, 알파는 딱 끊음)만; 색 줄이기·티 지우기·테두리·선명화 없음.
#   칼집: 원작 뒤 서기 렌더의 칼집 한 자루 통째(금빛 큐브 코등이·꼭지, 금장식 검은 칼집, 날개 달린 금빛 끝, 붉은 술, 검은 구름) —
#     앞·옆은 그것을 뒤집어 그 방향 원작 렌더에 맞춘 자리에 깔고, 그 방향 렌더에 보이는 원작 픽셀을 그 위에 그대로(몸에 가린 곳만 뒤
#     렌더로 메움). 치기 칸은 뽑아 간 자루(손잡이·꼭지: drawn px 아래)를 뺀 빈 칼집.
#   뽑은 칼: 원작 옆 치기 렌더의 흰 무늬 칼날(금빛 코등이·자루·꼭지)을 band로 잘라(휘두른 자국·술·칼집은 뺌) 같은 크기 그대로 손에.
def area_down(a, k, cut=0.5):
    """The original's pixels at k (< 1) by area only: BOX on premultiplied colour, opaque where at least `cut` covered."""
    im = Image.fromarray(np.ascontiguousarray(a)).convert('RGBa')
    r = np.asarray(im.resize((max(1, round(a.shape[1] * k)), max(1, round(a.shape[0] * k))), Image.BOX).convert('RGBA')).copy()
    r[..., 3] = np.where(r[..., 3] >= cut * 255, 255, 0)
    return r


def pad1(a):
    return np.pad(a, ((1, 1), (1, 1), (0, 0)))


def slung_weapon(dst, h2, H, cls, key, conf, render, pc_h, hd=1):
    """A 명품의 weapon worn as the original wears it (conf slung): its sheath on 연's back in every frame (wback,
    'mp_<key>_wb', variant 's_mp_<key>') and the drawn blade in 연's hand in the strikes only (weapon, 'mp_<key>'), both
    the original's own pixels at the original's size against its figure. hd (화질 2차): the hd sheets (the original's
    pixels at hd times that size, cells and feet whole game px) and their metas ({file, cols, cell, foot, n} in game px)."""
    sl, item = conf['slung'], conf['item']
    height = yeon_height(h2, H)
    kfig = height / pc_h
    rows = max(a['row'] for a in H['anims'].values()) + 1
    cols = max(a['n'] for a in H['anims'].values())
    # the drawn blade: held in the strikes, as long against 연 as the original's against its figure
    bl = sl['blade']
    ref = [v for v in H['layers'].get('weapon', {}) if not v.startswith('s_')]
    poses, Lc = sw.class_poses(h2, H, height, {'ref': ref, **bl.get('pose', {})})
    atk = {a['row'] for n, a in H['anims'].items() if n.startswith('atk_')}
    poses = {k_: v for k_, v in poses.items() if k_[0] in atk}
    bp, bg_, bt, _ = sw.canon(item, held_render(render, item, bl), bl)
    hc = {'item': item, 'outline': pad1, 'size': kfig * math.hypot(bt[0] - bg_[0], bt[1] - bg_[1]) / height,
          'picture': (bp, bg_, bt)}
    got = sw.weapon_layers(h2, H, cls, 'mp_' + key, hc, render, poses, Lc, dst, rows, cols, height, kfig, down=area_down, hd=hd)
    out = {'mp_' + key: as_webp(dst, got.pop('mp_' + key), key, cls, colors=0)}
    for meta in got.values():  # (a class whose own swords have a part behind the body: none for the 전사)
        os.remove(os.path.join(dst, os.path.basename(meta['file'])))
    # the sheath: the original's whole, on 연's neck frame by frame
    sh = sl['sheath']
    scd = sh['src'][0]
    pp, g, t, _ = sw.canon(item, render, {'src': sh['src'], 'grip': sh['grip'], 'tip': sh['tip']})
    d = math.hypot(t[0] - g[0], t[1] - g[1])
    yy, xx = np.mgrid[0:pp.shape[0], 0:pp.shape[1]]
    u = ((xx - g[0]) * (t[0] - g[0]) + (yy - g[1]) * (t[1] - g[1])) / d
    fit = yeon_line(h2, H) + orig_line(render)
    ky = (fit[1] - fit[0]) / (fit[3] - fit[2])
    body = H['layers']['body']['base']
    place = {}
    for dname, cd in sw.DIRS.items():
        it, ba = render(item, cd, 1)[0], render(None, cd, 1)[0]
        flip = cd != scd and dname in sh.get('mirror', [])
        base, uu = (pp[:, ::-1], u[:, ::-1]) if flip else (pp, u)
        own = sw.piece_pixels(it, ba)[0]
        own[..., 3] = np.where(sw.in_palette(it, sw.skin_palette(ba)) & (it[..., 3] > 0), 0, own[..., 3])
        sx = sy = 0
        if cd != scd:
            sx, sy = align(base[..., 3] > 0, own[..., 3] > 0, sw.opaque(ba))
        base, uu = np.roll(np.roll(base, sy, 0), sx, 1), np.roll(np.roll(uu, sy, 0), sx, 1)
        # what this facing's render shows of it, as it is (the stand's own pixels by the laid sheath); the rest, hidden by
        # the original's body here, from the back view's
        from scipy.ndimage import binary_dilation
        mine = (own[..., 3] > 0) & binary_dilation(base[..., 3] > 0, iterations=2)
        full = base.copy()
        full[mine] = own[mine]
        full[..., 3] = np.where((full[..., 3] > 0) | mine, 255, 0)
        empty = full.copy()
        empty[..., 3] = np.where(uu < sh['drawn'], 0, empty[..., 3])
        nx, ny = neck_point(sw.opaque(ba))
        x0, y0, x1, y1 = sw.bbox(full[..., 3] > 0)
        # its middle's place from the original's neck: across at the picture's scale, down at the bodies' (neck to sole)
        if hd > 1:
            place[dname] = [(np.pad(area_down(q[y0:y1 + 1, x0:x1 + 1], kfig * hd), ((hd, hd), (hd, hd), (0, 0))),
                             ((x0 + x1) / 2 - nx) * kfig * hd, ((y0 + y1) / 2 - ny) * ky * hd) for q in (full, empty)]
        else:
            place[dname] = [(pad1(area_down(q[y0:y1 + 1, x0:x1 + 1], kfig)), ((x0 + x1) / 2 - nx) * kfig, ((y0 + y1) / 2 - ny) * ky)
                            for q in (full, empty)]
        print(key, cls, dname, 'sheath shift', (sx, sy), 'mirror', flip)
    cells, side = {}, [[] for _ in range(rows)]
    for name, a in H['anims'].items():
        if name == 'dead':
            continue
        dname = name.split('_')[1]
        b0 = sw.layer_cell(h2, H, body, H['anims'][f'idle_{dname}']['row'], 0)[..., 3] > 100
        n0 = neck_point(b0)
        drop = n0[1] - np.nonzero(b0.any(1))[0].min()
        for f in range(a['n']):
            bm = sw.layer_cell(h2, H, body, a['row'], f)[..., 3] > 100
            nx, ny = neck_point(bm, int(drop))
            sc, ox, oy = place[dname][1 if name.startswith('atk_') else 0]
            x = round((nx - sw.POX) * hd + ox - sc.shape[1] / 2)
            y = round((ny - sw.POY) * hd + oy - sc.shape[0] / 2)
            cells[(a['row'], f)] = (sc, x, y)
            side[a['row']].append('f' if dname == 'up' else 'b')
    L = min(v[1] for v in cells.values())
    T = min(v[2] for v in cells.values())
    cw = max(v[1] + v[0].shape[1] for v in cells.values()) - L
    ch = max(v[2] + v[0].shape[0] for v in cells.values()) - T
    if hd > 1:  # (cells and feet whole game px)
        R_, B_ = L + cw, T + ch
        L, T = L // hd * hd, T // hd * hd
        cw, ch = -(-R_ // hd) * hd - L, -(-B_ // hd) * hd - T
    sheet = np.zeros((rows * ch, cols * cw, 4), np.uint8)
    for (r, f), (sc, x, y) in cells.items():
        oy, ox = r * ch + y - T, f * cw + x - L
        reg = sheet[oy:oy + sc.shape[0], ox:ox + sc.shape[1]]
        reg[:] = np.where(sc[..., 3:4] > 0, sc, reg)
    if hd > 1:
        fn = f'mp_{key}_wb_{cls}_hd{hd}.webp'
        Image.fromarray(sheet).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=6, quality=100)
        print(key, cls, 'sheath hd', hd, 'cell', cw, ch, 'bytes', os.path.getsize(os.path.join(dst, fn)))
        out[f'mp_{key}_wb'] = {'file': 'sinsu/' + fn, 'cols': cols, 'cell': [cw // hd, ch // hd], 'foot': [-L // hd, -T // hd], 'n': hd}
        out['mp_' + key] = {x_: out['mp_' + key][x_] for x_ in ('file', 'cols', 'cell', 'foot', 'n')}
        return out
    fn = f'mp_{key}_wb_{cls}.webp'
    Image.fromarray(sheet).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=6, quality=100)
    print(key, cls, 'sheath', 'k', round(kfig, 3), 'heights', height, pc_h, 'cell', cw, ch, 'bytes', os.path.getsize(os.path.join(dst, fn)))
    out[f'mp_{key}_wb'] = {'kind': 'wback', 'file': 'sinsu/' + fn, 'cols': cols, 'cell': [cw, ch], 'foot': [-L, -T], 'side': side,
                           'variant': 's_mp_' + key, 'k': round(kfig, 3)}
    return out


def worn(gear, src, *argv):
    raw = os.path.join(gear, 'sinsu_worn', 'raw')
    h2, index = heroes(gear, src)
    only = next((set(a.split('=', 1)[1].split(',')) for a in argv if a.startswith('--pieces=')), None)
    # --hd=2 (화질 2차 2026-12-15): 옷·등·머리 조각마다 원작 픽셀을 두 배로 담은 두 번째 장(mp_<key>_<무리>_hd2.webp)도 — 게임은 화질 높음에서
    # 제 영웅의 모습을 캔버스 화소로 합칠 때 그 장을 쓴다(game.js heroLookR). 무기(든 것·멘 칼집)도: 오라·테두리는 1배 장의 색 그대로 hd 장에
    # 게임 px 같은 너비로 다시 굽는다(aura_sheet·rim_sheet hd, under_masks는 그 한 벌의 hd 장·연 몸 1배를 hd배로).
    HD = next((int(a.split('=', 1)[1]) for a in argv if a.startswith('--hd=')), 1)
    R = {}

    def render(item, cd, mt):
        k = (item, cd, mt)
        if k not in R:
            R[k] = sw.frames(os.path.join(raw, f'{sw.rawkey(item)}_{cd}_{mt}.gif'))
        return R[k]

    b0 = sw.bbox(sw.opaque(render(None, 2, 1)[0]))
    pc_h = sw.FEET[1] - b0[1]
    dst = os.path.join(gear, OUT, 'worn')
    os.makedirs(dst, exist_ok=True)
    ip = os.path.join(dst, 'index.json')
    out = json.load(open(ip, encoding='utf-8')) if only and os.path.exists(ip) else {}
    ks = {c: ca.hero_scale(h2, H, pc_h)[0] for c, H in index.items() if isinstance(H, dict) and 'anims' in H and H['layers'].get('body')}
    total = 0
    fresh = []
    for key, conf in pieces().items():
        if only and key not in only:
            continue
        kind, item = conf['kind'], conf['item']
        conf = {'retouch': True, **conf}
        if kind == 'weapon' and (conf.get('held') or conf.get('slung')):
            for pcs in out.values():
                pcs.pop(f'mp_{key}', None)
                pcs.pop(f'mp_{key}_wb', None)
            make = slung_weapon if conf.get('slung') else held_weapon
            got = make(dst, h2, index[conf['cls']], conf['cls'], key, conf, render, pc_h)
            if HD > 1:  # (화질 2차: the same at HD, under each meta's 'hd')
                for piece_, m in make(dst, h2, index[conf['cls']], conf['cls'], key, conf, render, pc_h, hd=HD).items():
                    if piece_ in got:
                        got[piece_]['hd'] = {x_: m[x_] for x_ in ('file', 'cols', 'cell', 'foot', 'n')}
            out.setdefault(conf['cls'], {}).update(got)
            fresh += [(key, conf, m, conf['cls']) for m in got.values()]
            continue
        groups = GROUPS_FIT if kind == 'armor' else GROUPS_LOOSE
        kmaxw = None
        for gname, members in groups.items():
            members = [c for c in members if c in ks]
            if not members:
                continue
            H = index[members[0]]
            k = sorted(ks[c] for c in members)[len(members) // 2]
            if conf.get('maxw') and kmaxw is None:
                kmaxw = max((lambda bb: bb[2] - bb[0] + 1 if bb else 0)(sw.bbox(sw.piece_pixels(it, ba)[0][..., 3] > 0))
                            for it, ba in zip(render(item, 2, 1), render(None, 2, 1)))
            # 옷·등은 세로를 연 몸(목·발바닥)에 맞춘다
            gconf = conf
            if kind in ('armor', 'cape') and conf.get('fit', True):
                gconf = {**conf, 'fit': yeon_line(h2, H) + orig_line(render)}
            # 무기는 그 주인 직업의 무리 한 장을 주인의 주먹에 맞춘다(같은 몸틀의 다른 직업 코디도 그 장)
            hands = None
            if kind == 'weapon' and conf['cls'] in members and conf.get('hand', True):
                if conf['cls'] not in HANDS:
                    HANDS[conf['cls']] = yeon_hands(h2, index[conf['cls']])
                hands = HANDS[conf['cls']]
            motion = None
            if kind in ('armor', 'cape', 'helmet'):
                mk = (members[0], round(k, 4))
                if mk not in MOTION:
                    MOTION[mk] = body_motion(h2, H, render, k)
                motion = MOTION[mk]
            got = group_sheet(gconf, H, k, render, pc_h, kmaxw, hands, motion)
            if not got:
                print('no pixels', key, gname)
                continue
            sheet, cols, (cw, ch), (L, T), kk = got
            fn = f'mp_{key}_{gname}.webp'
            Image.fromarray(sheet).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=6, quality=100)
            size = os.path.getsize(os.path.join(dst, fn))
            total += size
            for c in members:
                out.setdefault(c, {})[f'mp_{key}'] = {'kind': kind, 'file': 'sinsu/' + fn, 'cols': cols, 'cell': [cw, ch],
                                                      'foot': [-L, -T], 'side': weapon_side(index[c]) if kind == 'weapon' else [],
                                                      'k': round(kk, 3)}
            if kind == 'weapon':
                fresh.append((key, conf, out[members[0]][f'mp_{key}'], conf['cls'] if conf['cls'] in members else members[0]))
            if HD > 1 and kind in ('armor', 'cape', 'helmet', 'weapon'):
                g2 = group_sheet(gconf, H, k, render, pc_h, kmaxw, hands, motion, hd=HD)
                if g2:
                    s2, cols2, (cw2, ch2), (L2, T2), _ = g2
                    fn2 = f'mp_{key}_{gname}_hd{HD}.webp'
                    Image.fromarray(s2).save(os.path.join(dst, fn2), 'WEBP', lossless=True, method=6, quality=100)
                    total += os.path.getsize(os.path.join(dst, fn2))
                    for c in members:
                        out[c][f'mp_{key}']['hd'] = {'file': 'sinsu/' + fn2, 'cols': cols2, 'cell': [cw2 // HD, ch2 // HD],
                                                     'foot': [-L2 // HD, -T2 // HD], 'n': HD}
                    print(key, gname, 'hd', HD, 'cell', cw2, ch2, 'bytes', os.path.getsize(os.path.join(dst, fn2)))
            print(key, gname, kind, 'cell', cw, ch, 'k', round(kk, 3), 'bytes', size)
    for key, conf, meta, cls in fresh:
        if conf.get('aura'):
            au = aura_file(dst, h2, index[cls], meta, key, conf, owner_layers(index[cls], out.get(cls, {}), key.split('_')[0]), meta['kind'])
            if meta.get('hd'):  # (the hd sheet's aura: the 1x one's colours, as wide in game px)
                aura_file(dst, h2, index[cls], hd_view(meta), key, {**conf, 'aura': au},
                          owner_layers(index[cls], out.get(cls, {}), key.split('_')[0]), meta['kind'], meta['hd']['n'])
        else:
            rim_file(dst, meta, key, conf)
            if meta.get('hd'):
                rim_file(dst, hd_view(meta), key, conf, hd=meta['hd']['n'])
    json.dump(out, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # 낡은 그림은 다 쓴 뒤에 지운다(처음에 지우면 만드는 동안 index.json의 그림이 비어 있음): index가 가리키지 않는 것만
    used = {os.path.basename(m['file']) for pcs in out.values() for m in pcs.values()}
    used |= {os.path.basename(m['hd']['file']) for pcs in out.values() for m in pcs.values() if m.get('hd')}
    for f in os.listdir(dst):
        if f.endswith('.webp') and f not in used:
            os.remove(os.path.join(dst, f))
    print('total bytes', total)


def group_sheet(conf, H, k, render, pc_h, kmaxw=None, hands=None, body=None, hd=1):
    """One sheet of a piece in a body frame's clips (H: a 연 hero's index entry), its pixels scaled by k (the hero's height
    against the original's): (sheet, cols, (cw, ch), (L, T), k') or None — the cells only as big as what is drawn
    (tight), each layer with its own cell and feet. Also used by tools/seorabeol_weapon_assets.py.
    conf "retouch": pixel_down / despeckle / quantize_sheet instead of sw.scaled's blend. hands (a weapon; yeon_hands of
    the class it is made for): each frame moved so the original's hand (orig_hand) is on 연's fist. body (body_motion; the
    costume, the back piece and the head piece): each frame the original's frame that walks as 연 does, moved with 연's
    neck — a costume's collar on its neck and its hem on its soles (stretched frame by frame), a back or head piece whole.
    hd (화질 2차 2026-12-15): the same sheet with hd sheet pixels a game pixel (the original's pixels at k·hd: twice the
    detail at hd 2), placed as the 1x one (every place × hd), its dark outline hd pixels thick (as 연's outline at 1x), its
    cells and feet whole game pixels (multiples of hd); (sheet, cols, (cw, ch), (L, T), k') in sheet pixels."""
    kind, item = conf['kind'], conf['item']
    rows = max(a['row'] for a in H['anims'].values()) + 1
    cols = max(a['n'] for a in H['anims'].values())
    kk = min(1.0, conf['maxw'] / max(1, kmaxw * k)) if conf.get('maxw') and kmaxw else 1.0
    cy_o = sw.FEET[1] - ca.CHEST * pc_h
    retouch = conf.get('retouch')

    # 몸에 맞춤 (2026-12-06, 사용자 "명품의 옷 위치도 안맞는거 있음"): 원작 몸은 다리가 길어(목에서 발바닥이 키의 0.63, 연은 0.68에 키가 더
    # 작음) 키 비율 k 하나로 줄이면 옷이 연 목보다 2px, 발바닥보다 5~8px 아래로 내려와 옷자락이 땅에 끌리고 어깨에 연의 속옷이 보였다.
    # fit (yeon_line·orig_line: 목, 발바닥): 세로는 원작 목 → 연 목, 원작 발바닥 → 연 발바닥으로 (가로는 k 그대로).
    fit = conf.get('fit')
    ky = (fit[1] - fit[0]) / (fit[3] - fit[2]) if fit else k

    def mapy(y):
        return fit[1] + (y - sw.FEET[1] - fit[3]) * ky

    def mapped(x, y):
        """A point of the original's render on 연's cell (from the feet), as the cells below are placed."""
        if fit:
            return (x - sw.FEET[0]) * k * kk, mapy(cy_o) + (y - cy_o) * kk * ky
        return (x - sw.FEET[0]) * k * kk, ((y - cy_o) * kk + (cy_o - sw.FEET[1])) * k + 2

    def piece(it, ba):
        """The piece's own pixels in a render; a weapon's without the original figure's skin (its hand and an arm the piece's
        pose moves off the plain figure's: a yellow stick through the held piece on 연) — with the retouch (명품의)."""
        pp, _ = sw.piece_pixels(it, ba)
        if kind == 'weapon' and retouch:
            pp[..., 3] = np.where(sw.in_palette(it, sw.skin_palette(ba)), 0, pp[..., 3])
        return pp

    def frames():
        for name, a in H['anims'].items():
            if name == 'dead':
                continue
            motion, d = name.split('_')
            cd = sw.DIRS[d]
            if motion == 'cast':
                mt = sw.MOTIONS['cast'] if kind in ('armor', 'weapon') else sw.MOTIONS['idle']
            else:
                mt = sw.MOTIONS[motion]
            its, bas = render(item, cd, mt), render(None, cd, mt)
            for f in range(a['n']):
                j = min(len(its) - 1, f * len(its) // a['n'])
                if motion == 'atk':
                    j = min(len(its) - 1, f)
                if body and (name, f) in body and len(its) == len(render(None, cd, sw.MOTIONS[motion])):
                    j = min(len(its) - 1, body[(name, f)]['j'])
                pp = piece(its[j], bas[min(j, len(bas) - 1)])
                if motion == 'atk' and conf.get('atkHue'):
                    pp[..., 3] = np.where(hue_keep(its[j], pp[..., 3] > 0, conf['atkHue']), 255, 0)
                if conf.get('keep'):
                    pp[..., 3] = np.where(conf['keep'](its[j], pp[..., 3] > 0, motion), 255, 0)
                yield name, a, motion, d, f, its[j], bas[min(j, len(bas) - 1)], pp

    # 손 맞춤 (2026-12-06, 사용자 "호령창귀영조 약간 손 위치 안맞는듯"): 원작 몸은 팔이 길어 손이 연보다 낮고(서기 3~9px) 옆모습은 몸 앞쪽에 있어,
    # 원작이 든 자리 그대로 옮기면 무기가 연의 주먹 아래·뒤에 떴다. 칸마다 원작 손(orig_hand) → 연 손(pick_hand: 연 팔 끝)만큼 옮긴다
    # (HAND_MAX px 안). 손이 안 잡히는 칸은 같은 방향 서기·걷기의 가운데 값, 그것도 없으면 같은 동작의 가운데 값(시전은 옮기지 않음: 연이
    # 시전에 무기를 안 든다). 치기는 서기·걷기 맞춤에서 ATK_SLACK px 안으로만 — 원작의 휘두른 자국은 몸 둘레의 그림이라 연의 찌르기 주먹을
    # 따라가면 얼굴을 덮는다.
    # claw (손에 쥐는 작은 무기, 호령창귀영조의 창귀 머리): 연 무사의 창처럼 칸마다 연 손을 따른다 — 치기도 연의 찌르기 주먹에(그 방향 서기의
    # 무기 그림을 그 손에), 원작의 휘두른 자국(큰 덩이)은 몸 둘레 제자리(서기·걷기 맞춤)에 그 아래로.
    claw = bool(conf.get('claw'))
    hand_max = HAND_MAX * (1.6 if claw else 1)
    off, at = {}, {}
    if hands:
        raw_off = {}
        for name, a, motion, d, f, it, ba, pp in frames():
            if motion == 'cast' or (name, f) not in hands:
                continue
            oh = orig_hand(it, ba, pp[..., 3] > 0)
            if claw and motion == 'atk':
                continue
            if oh:
                mx, my = mapped(*oh)
                h = pick_hand(hands[(name, f)], (mx, my))
                if h and math.hypot(h[0] - mx, h[1] - my) <= hand_max:  # (further: a hand caught wrong — the far arm, a swing's lights)
                    raw_off[(name, f)] = (h[0] - mx, h[1] - my)

        def med(vals):
            return (float(np.median([v[0] for v in vals])), float(np.median([v[1] for v in vals]))) if vals else None
        for name, a in H['anims'].items():
            motion, d = name.split('_') if '_' in name else (name, '')
            if motion in ('cast', 'dead'):
                continue
            same = med([v for (n, _), v in raw_off.items() if n == name])
            walkidle = med([v for (n, _), v in raw_off.items() if n in (f'idle_{d}', f'walk_{d}')])
            if claw and motion == 'atk':
                # the stand's piece (its hand: orig_hand) on 연's hand of this frame, the swing round the body
                it1, ba1 = render(item, sw.DIRS[d], 1)[0], render(None, sw.DIRS[d], 1)[0]
                p1 = piece(it1, ba1)
                oh = orig_hand(it1, ba1, p1[..., 3] > 0)
                for f in range(a['n']):
                    if oh and (name, f) in hands:
                        mx, my = mapped(*oh)
                        h = pick_hand(hands[(name, f)], (mx, my))
                        if h:
                            at[(name, f)] = (round(h[0] - mx), round(h[1] - my))
                    if walkidle:
                        off[(name, f)] = (round(walkidle[0]), round(walkidle[1]))
                continue
            for f in range(a['n']):
                o = raw_off.get((name, f)) or walkidle or same
                if not o:
                    continue
                if motion == 'atk' and walkidle:
                    o = tuple(w_ + max(-ATK_SLACK, min(ATK_SLACK, v - w_)) for v, w_ in zip(o, walkidle))
                elif same and math.hypot(o[0] - same[0], o[1] - same[1]) > 12:
                    o = same  # (a hand caught far off goes no further than the anim's own median)
                off[(name, f)] = (round(max(-hand_max, min(hand_max, o[0]))), round(max(-hand_max, min(hand_max, o[1]))))

    def lay(pp, mv=None):
        """A piece's pixels (the render's canvas) as a 연 cell part: (picture, x, y of its corner from the feet) or None.
        mv (body_motion's frame): moved with 연's neck — a fitted costume stretched from its collar to its hem, else whole."""
        bb = sw.bbox(pp[..., 3] > 0)
        if not bb:
            return None
        x0, y0, x1, y1 = bb
        kyf, sx, sy = ky, 0.0, 0.0
        if mv:
            sx = mv['dx']
            if fit and kind == 'armor':
                kyf = (fit[1] - fit[0] - mv['top']) / (fit[3] - fit[2] - mv['otop'])
            else:
                sy = mv['top'] - mv['otop'] * (ky if fit else k) * kk
        if retouch:
            sc = despeckle(pixel_down(pp[y0:y1 + 1, x0:x1 + 1], k * kk * hd, ky=kyf * kk * hd))
        else:
            sc = sw.scaled2(pp[y0:y1 + 1, x0:x1 + 1], k * kk * hd, kyf * kk * hd)
        if conf.get('lift'):
            sc = ca.lift(sc, conf['lift'])
        if hd > 1:  # (the specks touch_up drops at 1x — under 3 pixels — are hd² as many pixels here)
            from scipy.ndimage import label
            lab, n = label(sc[..., 3] > 0)
            if n:
                sizes = np.bincount(lab.ravel())
                sc = sc.copy()
                sc[..., 3] = np.where(np.isin(lab, [i for i in range(1, n + 1) if sizes[i] >= 3 * hd * hd]), 255, 0)
        t = sw.touch_up(sc, 'wings')
        for _ in range(hd - 1):  # (hd: the outline as thick as one game pixel)
            t = sw.touch_up(t, 'wings')
        if not conf.get('outline', True):
            t[..., 3] = np.where(np.pad(sc[..., 3] > 0, hd) & (t[..., 3] > 0), 255, 0)
        sc = t
        if not (sc[..., 3] > 0).any():
            return None
        px, py = mapped(x0, y0)
        if kyf != ky:
            # the same feet, the collar on 연's neck of this frame
            py = fit[1] + (cy_o - sw.FEET[1] - fit[3]) * kyf + (y0 - cy_o) * kk * kyf
        return sc, round((px + sx) * hd) - hd, round((py + sy) * hd) - hd

    def merge(parts):
        """Parts [(picture, x, y)] drawn in order into one (picture, x, y)."""
        parts = [q for q in parts if q]
        if not parts:
            return None
        L_, T_ = min(q[1] for q in parts), min(q[2] for q in parts)
        R_, B_ = max(q[1] + q[0].shape[1] for q in parts), max(q[2] + q[0].shape[0] for q in parts)
        o = np.zeros((B_ - T_, R_ - L_, 4), np.uint8)
        for sc, x, y in parts:
            reg = o[y - T_:y - T_ + sc.shape[0], x - L_:x - L_ + sc.shape[1]]
            reg[:] = np.where(sc[..., 3:4] > 0, sc, reg)
        return o, L_, T_

    def shifted(q, o):
        return (q[0], q[1] + o[0] * hd, q[2] + o[1] * hd) if q else None

    cells = {}
    for name, a, motion, d, f, it, ba, pp in frames():
        o = off.get((name, f), (0, 0))
        if claw and (name, f) in at:
            from scipy import ndimage
            # the swing: the blow frame's big parts less the held piece where the original holds it (as far round its hand
            # as the stand's piece reaches from its own); none in a wind-up (no part much bigger than the stand's piece)
            it1, ba1 = render(item, sw.DIRS[d], 1)[0], render(None, sw.DIRS[d], 1)[0]
            p1 = piece(it1, ba1)
            m1 = p1[..., 3] > 0
            m = pp[..., 3] > 0
            lab, n = ndimage.label(ndimage.binary_closing(m, iterations=1))
            swing = None
            if n and np.bincount(lab.ravel())[1:].max() > 2.5 * m1.sum():
                sizes = np.bincount(lab.ravel())[1:]
                keep = m & np.isin(lab, [i + 1 for i in range(n) if sizes[i] >= 0.25 * sizes.max()])
                oh1, ohb = orig_hand(it1, ba1, m1), orig_hand(it, ba, m)
                if oh1 and ohb:
                    ys, xs = np.nonzero(m1)
                    reach = 1.1 * np.hypot(xs - oh1[0], ys - oh1[1]).max()
                    yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
                    keep &= np.hypot(xx - ohb[0], yy - ohb[1]) > reach
                sp = pp.copy()
                sp[..., 3] = np.where(keep, 255, 0)
                swing = shifted(lay(sp), o)
            got = merge([swing, shifted(lay(p1), at[(name, f)])])
        else:
            mv = body.get((name, f)) if body else None
            if mv and motion == 'cast' and kind != 'armor':
                mv = {**mv, 'otop': 0.0}  # (a back piece casts with the stand's pictures)
            got = shifted(lay(pp, mv), o)
        if got:
            cells[(a['row'], f)] = got
    if not cells:
        return None
    # 칸: 그린 곳만큼 (tight)
    L = min(v[1] for v in cells.values())
    T = min(v[2] for v in cells.values())
    Rr = max(v[1] + v[0].shape[1] for v in cells.values())
    B = max(v[2] + v[0].shape[0] for v in cells.values())
    if hd > 1:  # (cells and feet whole game pixels)
        L, T, Rr, B = L // hd * hd, T // hd * hd, -(-Rr // hd) * hd, -(-B // hd) * hd
    cw, ch = Rr - L, B - T
    sheet = np.zeros((rows * ch, cols * cw, 4), np.uint8)
    for (r, f), (sc, x, y) in cells.items():
        oy, ox = r * ch + (y - T), f * cw + (x - L)
        h, w = sc.shape[:2]
        reg = sheet[oy:oy + h, ox:ox + w]
        sheet[oy:oy + h, ox:ox + w] = np.where(sc[..., 3:4] > 0, sc, reg)
    if retouch:
        sheet = quantize_sheet(sheet)
    return sheet, cols, (cw, ch), (L, T), k * kk


def icon_fit(im):
    """리터치: 칸(fetch_icons.FRAME)보다 큰 원작 아이템 그림을 fetch_icons.normalise의 LANCZOS(흐림·테두리 번짐) 대신 pixel_down으로 먼저
    줄여 넣는다 — normalise는 칸에 드는 그림을 픽셀 그대로 둔다."""
    import fetch_icons
    im = fetch_icons.key_out_backdrop(im.convert('RGBA'))
    a = np.asarray(im).copy()
    a[..., 3] = np.where(a[..., 3] >= 72, 255, 0)
    bb = sw.bbox(a[..., 3] > 0)
    if not bb:
        return im
    a = a[bb[1]:bb[3] + 1, bb[0]:bb[2] + 1]
    if max(a.shape[:2]) > fetch_icons.FRAME:
        a = despeckle(pixel_down(a, (fetch_icons.FRAME - 2) / max(a.shape[:2]), cover=0.4))
    return Image.fromarray(a)


def icons(gear, refdir=None):
    import fetch_gear
    import fetch_icons
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, OUT, 'gicon')
    os.makedirs(out, exist_ok=True)
    ref = fetch_icons.reference(refdir or gear)
    idx = {}
    for c in pieces().values():
        n = c['item']
        print(n, fetch_gear.fetch(raw, n)[1])
        p = os.path.join(raw, n + '.png')
        if not os.path.exists(p):
            continue
        im = fetch_icons.normalise(icon_fit(Image.open(p).convert('RGBA')), ref)
        fn = n.encode('utf-8').hex() + '.png'
        im.save(os.path.join(out, fn), optimize=True)
        idx[n] = fn
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def sheet(gear, outp, scale=3):
    """직업마다 한 줄: 연 영웅(몸·머리)에 그 직업의 명품의 의상과 등 장식을 연 순서대로 — 앞·뒤·옆 서기, 옆 걷기, 앞 공격, 앞 시전."""
    h2 = os.path.join(gear, OUT, 'work', 'yhero2')
    index = json.load(open(os.path.join(h2, 'index.json'), encoding='utf-8'))
    wi = json.load(open(os.path.join(gear, OUT, 'worn', 'index.json'), encoding='utf-8'))
    views = [('idle_down', 0), ('idle_up', 0), ('idle_side', 0), ('walk_side', 1), ('walk_down', 1), ('atk_down', 1), ('atk_side', 1), ('cast_down', 0)]
    classes = list(wi)
    CW, CH = 110, 110
    img = Image.new('RGB', (len(views) * CW, len(classes) * CH), (52, 40, 30))
    cache = {}

    def load(p):
        if p not in cache:
            cache[p] = Image.open(p).convert('RGBA')
        return cache[p]
    for ci, cls in enumerate(classes):
        H = index[cls]
        mine = {m['kind']: m for m in wi[cls].values()}
        for vi, (an, f) in enumerate(views):
            a = H['anims'][an]
            f = min(f, a['n'] - 1)
            canvas = Image.new('RGBA', (CW, CH))
            foot = (CW // 2, CH - 16)
            z = (a.get('z') or [[]])[f]
            for kind in z:
                m = mine.get(kind)
                if m:
                    im = load(os.path.join(gear, OUT, 'worn', os.path.basename(m['file'])))
                elif kind in ('body', 'head'):
                    m = H['layers'][kind]['base']
                    im = load(os.path.join(h2, m['file']))
                elif kind == 'weapon' and H['layers'].get('weapon'):
                    m = H['layers']['weapon'][sorted(H['layers']['weapon'])[0]]
                    im = load(os.path.join(h2, m['file']))
                else:
                    continue
                cw, ch = m.get('cell', H['cell'])
                mfx, mfy = m.get('foot', H['foot'])
                cell = im.crop((f * cw, a['row'] * ch, (f + 1) * cw, (a['row'] + 1) * ch))
                layer = Image.new('RGBA', (CW, CH))
                layer.paste(cell, (foot[0] - mfx, foot[1] - mfy))
                canvas.alpha_composite(layer)
            img.paste(canvas, (vi * CW, ci * CH), canvas)
        ImageDraw.Draw(img).text((3, ci * CH + 2), cls, fill=(255, 230, 120))
    img = img.resize((img.width * scale // 2, img.height * scale // 2), Image.NEAREST)
    img.save(outp)
    print(outp, img.size)


if __name__ == '__main__':
    {'worn': worn, 'icons': icons, 'sheet': sheet, 'fetch': fetch}[sys.argv[1]](*sys.argv[2:])
