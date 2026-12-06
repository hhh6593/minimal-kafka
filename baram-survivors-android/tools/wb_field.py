#!/usr/bin/env python3
"""「쟁」 월드 보스의 땅 (2026-12-06, 사용자 "쟁 맵도 뭐 새로 그려봐 화탕지옥이랑 안 어울려"): 네 모습의 재앙(web/js/worldboss.js)을 위해
새로 그린 들판 '봉인된 재앙의 제단'. 연의 지옥 땅(거해지옥: 검은 허공 위 잿빛 돌 섬, 낭떠러지, 뿔 가시, 쇠사슬)의 타일로 새 지형을 짜고,
가운데 흑금룡의 제단(연 염라대왕전의 바닥 문양을 검은 금빛으로)과 세 진영 길마다 한 모습의 표지를 놓는다.

    wb_field.py DEC_DIR GEAR_DIR [--preview] [--resynth]   -> GEAR_DIR/ywbfield_add/ywar/wb_altar_<cx>_<cy>.png + index.json

DEC_DIR: 연의 복호화한 번들(tools/yeon_dexor.py). 나오는 것(저장소 밖, 빌드가 tools/repack_from_apk.py ywbfield_add로 assets/ywar에 webp로):
  ywar/wb_altar_<cx>_<cy>.png   1024 px 조각(전장과 같은 꼴: war.js drawMap이 땅 버퍼에 한 번 그리고, 작은 지도도 이것으로)
  ywar/index.json               {"wb_altar": {w, h, chunk, cols, rows, walk, map, lair, camps, seals, shrines}}
  work/synth.npz                타일 짜기의 결과(다시 짜려면 --resynth), work/preview*.png (--preview: 1/3 크기, 닫힌 칸과 자리 표시)

짜는 길 (모두 연 그림, 연 픽셀 크기: 연 타일 하나 32 px, 게임 칸 48 px = 연 타일 1.5개):
  1) 설계 (design): 90x90 연 타일의 걷는 땅과 포장한 돌바닥. 가운데 제단 섬(반지름 12.5), 그 둘레 낭떠러지와 고리 길(봉인석 셋이
     120도마다), 세 진영으로 뻗은 세 팔(120도마다, 가운데 돌길), 바깥 고리(진영과 진영 사이 옆길, 그 가운데 신단 섬). 세 갈래가
     120도 돌림으로 같고, 가장자리는 3x3 타일 덩이로 꺾인다(연의 섬처럼, 남쪽 낭떠러지 면이 들어갈 자리).
  2) 타일 짜기 (synth): 설계의 칸마다 연 거해지옥 지도 다섯 장에서 주변 모양(걷는 땅과 돌바닥, 아래로 길게: 섬 남쪽의 낭떠러지 면)이
     가장 닮고, 이미 놓인 이웃과 연 지도에서 실제로 붙어 있던 타일을 고른다(예시 기반 타일 합성). 타일과 함께 연의 걷는 칸(movables)도
     옮겨 오므로 보이는 벽 = 막는 벽. 떠 있는 장식 섬과 다리 난간(걷지 못하는데 땅처럼 보이는 것)은 쓰지 않는다.
  3) 꾸밈 (dress): 가운데 흑금룡의 제단(염라대왕전 바닥 문양 13x13 타일, 연 MapObjects의 금빛 용 문양 셋, 화로 셋, 불씨 가시, 무너진
     기둥), 위 길 흑창(무사 석상 넷, 꽂힌 창칼과 도끼, 화살, 십자 비석), 왼쪽 아래 길 모래무덤(짐승 해골, 갈비뼈, 뿔, 비석 둘), 오른쪽
     아래 길 핏날개(뼈 가시 둥지, 해골 더미, 가시나무 셋). 장식은 연 지도의 위 층 타일 그대로(연이 그 밑을 막았으면 여기서도 막음),
     막는 장식은 땅 가장자리의 넓은 곳에만, 그리고 진영, 보스, 봉인석, 신단 사이 걸음을 2타일 넘게 늘리면 놓지 않는다.
  4) 땅 빛 (grade): 밝기에 따른 빛깔을 모습마다(제단 검정과 금빛, 흑창 쇳빛, 모래무덤 모래빛, 핏날개 핏빛, 바깥 잿빛), 경계는 부드럽게.
  5) 걷는 칸: 연의 걷는 칸에 막는 장식과 소품의 발치를 더해 tools/yeon_war.py walk_grid로 48 px 칸에(이어진 가장 큰 땅만).
     진영마다 보스, 봉인석, 신단까지의 걸음을 찍어 공정함을 본다(보스 21~22, 가까운 봉인석 19~21, 가까운 신단 24~27).
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yeon_maps  # noqa: E402

T, G, CH = 32, 48, 1024
FID = 'wb_altar'
NW = NH = 90                 # 연 타일
CX, CY = 45.0, 45.0          # 보스 (연 타일)
SRC = [('Maps_414001.unity3d', f'kow_hell_01_underworld_02_07_geohaejiok{i}') for i in range(1, 6)]
EDGE = 6                     # 연 지도 가장자리의 어둠(비네트) 타일은 쓰지 않음
# 이웃 모양 창: 위로 4, 아래로 5 (남쪽 낭떠러지 면), 좌우 4
WY0, WY1, WX = -4, 5, 4
SEED = 7


# ---------------------------------------------------------------- 1) design
def polar(r, deg):
    a = math.radians(deg)
    return CX + r * math.cos(a), CY - r * math.sin(a)


CAMP_DEG = (90, 210, 330)    # 위, 왼쪽 아래, 오른쪽 아래
SEAL_DEG = (150, 270, 30)    # 두 진영 사이 (위-왼아래 사이 = 왼쪽 위, 아래, 오른쪽 위)
R_DISC, R_RING0, R_RING1, R_CAMP, R_OUT0, R_OUT1 = 12.5, 21.0, 26.5, 32.0, 33.0, 37.5
R_SEAL, R_SHRINE = 22.5, 36.5
R_PLAZA = 9.0


def design():
    """(walk, paved): 걷는 땅과 그 가운데 포장한 돌바닥(제단 마당, 세 길의 돌길, 진영, 봉인석, 신단의 단)."""
    yy, xx = np.mgrid[0:NH, 0:NW] + 0.5
    dx, dy = xx - CX, yy - CY
    r = np.hypot(dx, dy)
    m = r <= R_DISC
    m |= (r >= R_RING0) & (r <= R_RING1)
    pv = r <= R_PLAZA
    for deg in CAMP_DEG:                      # 세 팔: 보스에서 진영까지 폭 9, 가운데 돌길 폭 4
        ux, uy = math.cos(math.radians(deg)), -math.sin(math.radians(deg))
        along = dx * ux + dy * uy
        across = np.abs(-dx * uy + dy * ux)
        m |= (along >= 0) & (along <= R_CAMP) & (across <= 4.5)
        pv |= (along >= 0) & (along <= R_CAMP) & (across <= 2.0)
        px, py = polar(R_CAMP, deg)
        m |= np.hypot(xx - px, yy - py) <= 8.0
        pv |= (np.abs(xx - px) <= 3.5) & (np.abs(yy - py) <= 3.0)
    for deg in SEAL_DEG:
        px, py = polar(R_SHRINE, deg)
        m |= np.hypot(xx - px, yy - py) <= 5.5
        pv |= (np.abs(xx - px) <= 2.0) & (np.abs(yy - py) <= 2.0)
        px, py = polar(R_SEAL, deg)
        pv |= (np.abs(xx - px) <= 2.5) & (np.abs(yy - py) <= 2.5)
    m |= (r >= R_OUT0) & (r <= R_OUT1)
    m[:5, :] = m[-5:, :] = False
    m[:, :5] = m[:, -5:] = False
    # 3x3 타일 덩이로 (가장자리가 연의 섬처럼 세 칸씩 꺾이게: 남쪽 낭떠러지 면(세 칸)이 계단마다 들어가게)
    q = lambda a: np.repeat(np.repeat(a.reshape(NH // 3, 3, NW // 3, 3).mean((1, 3)) >= 0.5, 3, 0), 3, 1)
    m, pv = q(m), q(pv)
    return m, pv & m


# ---------------------------------------------------------------- 2) synth
def load_sources(dec):
    srcs = []
    for b, n in SRC:
        data, _ = yeon_maps.load_map(os.path.join(dec, b), n)
        W, H = data['width'], data['height']
        img = Image.new('RGBA', (W * T, H * T), (0, 0, 0, 255))
        img.alpha_composite(yeon_maps.render(os.path.join(dec, b), n))
        mv = np.array(data['movables'], bool).reshape(H, W)
        a = np.asarray(img.convert('RGB'))
        t = a.reshape(H, T, W, T, 3).astype(np.float32).mean((1, 3))
        pv = mv & (t[..., 2] - t[..., 0] > 5.5)     # 푸른 돌바닥(포장, 다리)
        # 걷지 못하는 타일은 허공(어두움)이거나 걷는 땅의 테두리, 낭떠러지(옆과 위 1칸, 아래 5칸 안)만: 떠 있는 장식 섬(걷지 못하는데 땅처럼
        # 보이는 것)은 쓰지 않음: 보이는 땅 = 걷는 땅
        near = np.zeros_like(mv)
        for oy in range(-1, 6):
            for ox in (-1, 0, 1):
                near |= np.roll(np.roll(mv, oy, 0), ox, 1)
        good = mv | (t.mean(-1) < 22) | near
        good &= ~(~mv & (t[..., 2] - t[..., 0] > 5.5) & (t.mean(-1) > 22))   # 다리 난간과 기둥(걷지 못하는 푸른 돌): 다리는 짓지 않음
        srcs.append((n, a, mv, pv, good))
    return srcs


RINGS = None


def ring_masks():
    """창의 칸을 가운데에서 먼 차례로 넷(가중 1/(1+거리)): 64비트 하나씩."""
    cells = [(dy, dx) for dy in range(WY0, WY1 + 1) for dx in range(-WX, WX + 1)]
    groups = {0: [], 1: [], 2: [], 3: []}
    for dy, dx in cells:
        d = max(abs(dx), abs(dy) if dy < 0 else dy * 0.8)
        g = 0 if d <= 1 else 1 if d <= 2 else 2 if d <= 3 else 3
        groups[g].append((dy, dx))
    return [groups[g] for g in range(4)], [20.0, 6.0, 2.0, 0.7]


def pack(mask, cells, pad):
    """mask(H, W)의 모든 칸에서 cells 자리 비트를 uint64 하나로."""
    H, W = mask.shape
    P = np.pad(mask, pad, constant_values=False)
    out = np.zeros((H, W), np.uint64)
    for i, (dy, dx) in enumerate(cells):
        out |= P[pad + dy:pad + dy + H, pad + dx:pad + dx + W].astype(np.uint64) << np.uint64(i)
    return out


def synth(target, tpv, srcs, rng):
    groups, wts = ring_masks()
    pad = 6
    # source tables
    tid_of = {}
    tiles = []
    S_tid, S_feat, S_pos, S_mv, S_lum = [], [], [], [], []
    for si, (n, img, mv, pv, good) in enumerate(srcs):
        H, W = mv.shape
        ids = np.zeros((H, W), np.int32)
        for y in range(H):
            for x in range(W):
                key = img[y * T:(y + 1) * T, x * T:(x + 1) * T].tobytes()
                if key not in tid_of:
                    tid_of[key] = len(tiles)
                    tiles.append((si, x, y))
                ids[y, x] = tid_of[key]
        feats = np.stack([pack(mv, g, pad) for g in groups] + [pack(pv, g, pad) for g in groups], -1)
        ok = np.zeros((H, W), bool)
        ok[EDGE:H - EDGE, EDGE:W - EDGE] = True
        ok &= good
        ys, xs = np.nonzero(ok)
        S_tid.append(ids[ys, xs])
        S_feat.append(feats[ys, xs])
        S_pos.append(np.stack([np.full(len(ys), si), xs, ys], -1))
        S_mv.append(mv[ys, xs] * 1 + pv[ys, xs] * 2)
        S_lum.append(img.reshape(H, T, W, T, 3).astype(np.float32).mean(-1).max((1, 3))[ys, xs])
        srcs[si] = (n, img, mv, ids)
    S_tid = np.concatenate(S_tid)
    S_feat = np.concatenate(S_feat)
    S_pos = np.concatenate(S_pos)
    S_mv = np.concatenate(S_mv)
    S_lum = np.concatenate(S_lum)
    S_empty = (S_feat[:, :4] == 0).all(1)
    deep_bad = np.where(S_empty & (S_lum < 40), 0, 100).astype(np.float32)   # 깊은 허공은 깊은 허공으로 (다리 기둥이 끝없이 이어지지 않게)
    # adjacency seen in 연's maps: (dir, tile) -> set of tiles at that offset
    DIRS = [(-1, 0), (0, -1), (-1, -1), (1, -1)]  # left, up, up-left, up-right (dx, dy)
    adj = {d: {} for d in DIRS}
    for (n, img, mv, ids) in srcs:
        H, W = ids.shape
        for (dx, dy) in DIRS:
            a = ids[max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)]          # neighbour
            b = ids[max(0, -dy):H - max(0, dy), max(0, -dx):W - max(0, dx)]         # tile itself
            for p, q in zip(a.ravel().tolist(), b.ravel().tolist()):
                adj[(dx, dy)].setdefault(p, set()).add(q)
    NT = len(tiles)
    allowed_cache = {}

    def allowed(d, t):
        k = (d, t)
        v = allowed_cache.get(k)
        if v is None:
            v = np.zeros(NT, bool)
            v[list(adj[d].get(t, ()))] = True
            allowed_cache[k] = v
        return v[S_tid]

    T_feat = np.stack([pack(target, g, pad) for g in groups] + [pack(tpv, g, pad) for g in groups], -1)
    T_cls = target * 1 + tpv * 2
    Hh, Ww = target.shape
    out = np.full((Hh, Ww), -1, np.int64)       # index into S arrays
    dist_cache = {}
    w = np.array(wts + [8.0, 3.0, 1.0, 0.3], np.float32)
    for y in range(Hh):
        for x in range(Ww):
            tf = T_feat[y, x]
            key = tuple(tf.tolist()) + (int(T_cls[y, x]),)
            dvec = dist_cache.get(key)
            if dvec is None:
                dvec = (np.bitwise_count(S_feat ^ tf[None, :]).astype(np.float32) * w[None, :]).sum(1)
                dvec = dvec + np.where(S_mv == T_cls[y, x], 0, 50).astype(np.float32)
                if not tf[:4].any():
                    dvec = dvec + deep_bad
                dist_cache[key] = dvec
            cost = dvec.copy()
            coh = []
            for (dx, dy) in DIRS:
                nx, ny = x + dx, y + dy
                if 0 <= nx < Ww and 0 <= ny < Hh and out[ny, nx] >= 0:
                    t = int(S_tid[out[ny, nx]])
                    cost += np.where(allowed((dx, dy), t), 0, 3.0).astype(np.float32)
                    coh.append((out[ny, nx], -dx, -dy))
            cost += rng.random(len(cost)).astype(np.float32) * 0.4
            best = int(np.argmin(cost))
            out[y, x] = best
    return out, S_pos, S_tid, tiles


def render_out(out, S_pos, srcs):
    Hh, Ww = out.shape
    img = np.zeros((Hh * T, Ww * T, 3), np.uint8)
    mv = np.zeros((Hh, Ww), bool)
    for y in range(Hh):
        for x in range(Ww):
            si, sx, sy = S_pos[out[y, x]]
            n, simg, smv, ids = srcs[si]
            img[y * T:(y + 1) * T, x * T:(x + 1) * T] = simg[sy * T:(sy + 1) * T, sx * T:(sx + 1) * T]
            mv[y, x] = smv[sy, sx]
    return Image.fromarray(img), mv


# ---------------------------------------------------------------- 3) dress
HZ = ('Maps_415001.unity3d', 'kow_harrzud_01_plateau_02_03_harrzudeast1')   # 하르주드: 짐승 해골, 갈비뼈, 뿔, 꽂힌 화살
HM = ('Maps_414001.unity3d', 'kow_hell_00_main_00_01')                       # 지옥 들머리: 비석 십자, 해골, 꽂힌 칼, 도끼, 뼈 가시, 무너진 기둥, 불씨 가시
YM = ('Maps_414001.unity3d', 'kow_hell_01_underworld_00_11_yeomradaewang')  # 염라대왕전: 가운데 바닥 문양
# 연 타일 장식(위 층만, 연 지도의 x, y, w, h 타일): 모습마다
DECOR = {
    'sand': [(HZ, 61, 33, 2, 1), (HZ, 15, 83, 1, 1), (HZ, 44, 18, 1, 1), (HZ, 23, 16, 1, 2), (HZ, 25, 52, 2, 1), (HZ, 44, 52, 1, 1),
             (HZ, 63, 65, 1, 1), (HZ, 16, 84, 2, 1), (HZ, 78, 13, 1, 1), (HZ, 30, 15, 2, 1), (HZ, 35, 42, 2, 1), (HM, 126, 40, 1, 1),
             (HM, 40, 55, 1, 1)],
    'spear': [(HZ, 51, 12, 1, 1), (HZ, 73, 12, 1, 1), (HZ, 35, 20, 1, 1), (HZ, 57, 19, 1, 1), (HZ, 29, 13, 1, 1), (HZ, 39, 35, 1, 1),
              (HZ, 77, 37, 1, 1), (HM, 50, 56, 1, 1), (HM, 118, 40, 2, 1), (HM, 20, 140, 2, 1), (HM, 25, 102, 1, 1), (HM, 83, 35, 1, 2),
              (HM, 70, 36, 2, 1), (HM, 110, 97, 1, 1)],
    'blood': [(HM, 55, 25, 3, 2), (HM, 21, 28, 3, 1), (HM, 94, 47, 3, 2), (HM, 31, 22, 2, 2), (HM, 46, 29, 2, 1), (HM, 19, 26, 2, 1),
              (HM, 15, 24, 1, 1), (HM, 63, 32, 1, 2), (HM, 126, 40, 1, 1), (HM, 40, 55, 1, 1)],
    'ember': [(HM, 138, 82, 1, 1), (HM, 134, 81, 1, 2), (HM, 68, 152, 3, 4)],
    'ruin': [(HM, 122, 152, 2, 1), (HM, 125, 152, 3, 2), (HM, 134, 151, 2, 2)],
}
# 연 MapObjects의 그림(SpriteRenderer 하나): 이름 -> (object, 막는가)
OBJS = {'dragon1': ('1005', False), 'dragon2': ('1006', False), 'dragon3': ('1007', False),
        'statue1': ('1066', True), 'statue2': ('1067', True), 'statue3': ('1069', True), 'statue4': ('1074', True),
        'stele': ('30003', True), 'shrine': ('30004', True), 'thorn': ('0183', True), 'brazier': ('1052', True)}
# 땅 빛: 모습마다 밝기에 따른 빛깔(검정 → 그 모습의 빛)
GRAD = {
    'altar': [(0.0, (5, 4, 6)), (0.22, (16, 14, 15)), (0.45, (38, 32, 28)), (0.62, (92, 70, 36)), (0.8, (190, 146, 62)), (1.0, (255, 226, 140))],
    'spear': [(0.0, (5, 6, 9)), (0.25, (24, 27, 35)), (0.5, (58, 64, 78)), (0.75, (112, 120, 138)), (1.0, (196, 204, 220))],
    'sand': [(0.0, (8, 7, 6)), (0.25, (40, 34, 27)), (0.5, (98, 85, 64)), (0.75, (164, 146, 112)), (1.0, (232, 216, 178))],
    'blood': [(0.0, (8, 3, 4)), (0.25, (40, 13, 16)), (0.5, (96, 32, 34)), (0.75, (158, 70, 62)), (1.0, (236, 156, 136))],
    'outer': [(0.0, (5, 4, 7)), (0.25, (24, 21, 28)), (0.5, (58, 52, 64)), (0.75, (104, 96, 112)), (1.0, (190, 184, 200))],
}
SECTOR = {90: 'spear', 210: 'sand', 330: 'blood'}


def load_obj(dec, oid):
    import UnityPy
    import yeon_skills as K
    global _MO
    if '_MO' not in globals():
        env = UnityPy.load(os.path.join(dec, 'MapObjects.unity3d'))
        _MO = {k.rsplit('/', 1)[-1]: v for k, v in env.container.items()}
    go = _MO['object_' + oid + '.prefab'].read()
    tr = K.comp(go, 'Transform')
    best = None
    for p, t in [('', tr)] + K.child_paths(tr):
        r = K.comp(t.m_GameObject.read(), 'SpriteRenderer')
        if r is None or not r.m_Sprite.path_id:
            continue
        im = r.m_Sprite.read().image.convert('RGBA')
        if best is None or im.width * im.height > best.width * best.height:
            best = im
    return best.crop(best.getbbox())


def regions(shape_px):
    """칸(px)마다 모습의 몫: altar, spear, sand, blood, outer (합 1)."""
    H, W = shape_px
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dx, dy = xx / T - CX, yy / T - CY
    r = np.hypot(dx, dy)
    th = np.degrees(np.arctan2(-dy, dx)) % 360
    altar = np.clip((16.0 - r) / 3.0, 0, 1)
    out = {'altar': altar}
    rest = 1 - altar
    tot = np.zeros_like(r)
    for deg, k in SECTOR.items():
        d = np.abs((th - deg + 180) % 360 - 180)
        w = np.clip(1 - (d - 42) / 18.0, 0, 1)
        out[k] = w * rest
        tot += w
    out['outer'] = np.clip(1 - tot, 0, 1) * rest
    return out


def grade(img, gold=None):
    """gold: 금빛을 더 올릴 곳(제단 문양, 픽셀 마스크)."""
    a = np.asarray(img).astype(np.float32)
    lum = (a[..., 0] * 0.3 + a[..., 1] * 0.55 + a[..., 2] * 0.15) / 255.0
    L = np.clip(lum * (1.4 if gold is None else 1.4 + 0.55 * gold), 0, 1)
    reg = regions(a.shape[:2])
    res = np.zeros_like(a)
    for k, stops in GRAD.items():
        xs = [s[0] for s in stops]
        col = np.stack([np.interp(L, xs, [s[1][c] for s in stops]) for c in range(3)], -1)
        res += col * reg[k][..., None]
    res = res * 0.82 + a * 0.18 * (1 - reg['outer'][..., None] * 0.5)
    return Image.fromarray(np.clip(res + 0.5, 0, 255).astype(np.uint8))


class Dresser:
    def __init__(self, dec, img, mv, rng):
        self.dec, self.img, self.mv, self.rng = dec, img.convert('RGBA'), mv.copy(), rng
        self.taken = np.zeros_like(mv)            # 꾸밈이 이미 놓인 타일
        self.keep = np.zeros_like(mv)             # 비워 둘 타일(진영, 봉인석, 신단, 보스 둘레)
        self.maps = {}
        self.gold = np.zeros((img.height, img.width), np.float32)

    def src(self, key):
        if key not in self.maps:
            b, n = key
            data, _ = yeon_maps.load_map(os.path.join(self.dec, b), n)
            W, H = data['width'], data['height']
            up = yeon_maps.render(os.path.join(self.dec, b), n, layers=[1, 2, 3, 4])
            full = yeon_maps.render(os.path.join(self.dec, b), n)
            self.maps[key] = (up, full, np.array(data['movables'], bool).reshape(H, W))
        return self.maps[key]

    def keys(self, pts):
        """길을 지킬 자리들(연 타일): 이 자리들 사이 걸음이 꾸밈으로 늘지 않게."""
        self.pts = [(int(x), int(y)) for x, y in pts]
        self.base = [self.dist(p) for p in self.pts]

    def dist(self, p, mv=None):
        from collections import deque
        mv = self.mv if mv is None else mv
        H, W = mv.shape
        D = np.full((H, W), 1 << 20, np.int32)
        x, y = p
        if not mv[y, x]:   # (가장 가까운 걷는 땅에서)
            ys, xs = np.nonzero(mv)
            i = int(np.argmin((xs - x) ** 2 + (ys - y) ** 2))
            x, y = int(xs[i]), int(ys[i])
        D[y, x] = 0
        q = deque([(x, y)])
        while q:
            x, y = q.popleft()
            d = D[y, x] + 1
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < W and 0 <= ny < H and mv[ny, nx] and D[ny, nx] > d:
                    D[ny, nx] = d
                    q.append((nx, ny))
        return D

    def safe(self, close):
        """close(타일 마스크)를 막아도 지킬 자리들 사이 걸음이 2칸 넘게 늘지 않는가."""
        if not hasattr(self, 'pts') or not close.any():
            return True
        mv = self.mv & ~close
        for p, B in zip(self.pts, self.base):
            Dn = self.dist(p, mv)
            for q in self.pts:
                if Dn[q[1], q[0]] > B[q[1], q[0]] + 2:
                    return False
        return True

    def interior(self, x, y, w, h, m=1):
        """(x, y, w, h) 타일과 그 둘레 m칸이 모두 걷는 땅이고 비워 둘 곳이나 놓인 곳이 아님."""
        H, W = self.mv.shape
        if x - m < 0 or y - m < 0 or x + w + m > W or y + h + m > H:
            return False
        sl = (slice(y - m, y + h + m), slice(x - m, x + w + m))
        return bool(self.mv[sl].all() and not self.keep[y:y + h, x:x + w].any() and not self.taken[sl].any())

    def stamp(self, spec, x, y):
        key, sx, sy, w, h = spec
        up, full, smv = self.src(key)
        piece = up.crop((sx * T, sy * T, (sx + w) * T, (sy + h) * T))
        a = np.asarray(piece)[..., 3].reshape(h, T, w, T).max((1, 3)) > 0
        close = np.zeros_like(self.mv)
        close[y:y + h, x:x + w] = a & ~smv[sy:sy + h, sx:sx + w]
        if not self.safe(close):
            return False
        self.img.alpha_composite(piece, (x * T, y * T))
        # 연이 그 장식 밑을 막아 두었으면 여기서도 막음 (보이는 것 = 맞는 것)
        self.mv &= ~close
        self.taken[y:y + h, x:x + w] |= a
        return True

    def obj(self, name, px, py):
        """MapObjects 그림을 발치(아래 가운데) px, py에. 막는 것은 발치의 타일을 닫음."""
        oid, block = OBJS[name]
        im = self.objcache(oid)
        tx, ty = int(px // T), int((py - 4) // T)
        if block:
            close = np.zeros_like(self.mv)
            close[ty, tx] = True
            if im.width > 44:
                close[ty, int((px - im.width / 2 + 6) // T)] = True
                close[ty, int((px + im.width / 2 - 6) // T)] = True
            if not self.safe(close):
                print('  (skipped, would block a way:', name, tx, ty, ')')
                return False
            self.mv &= ~close
        self.img.alpha_composite(im, (int(px - im.width / 2), int(py - im.height)))
        self.taken[max(0, ty - 1):ty + 1, int((px - im.width / 2) // T):int((px + im.width / 2) // T) + 1] = True

    def flat(self, name, px, py):
        """바닥에 눕힌 그림(가운데 px, py): 걷는 것에 상관없음."""
        im = self.objcache(OBJS[name][0])
        x0, y0 = int(px - im.width / 2), int(py - im.height / 2)
        self.img.alpha_composite(im, (x0, y0))
        self.taken[y0 // T:(y0 + im.height) // T + 1, x0 // T:(x0 + im.width) // T + 1] = True

    def objcache(self, oid):
        if not hasattr(self, '_oc'):
            self._oc = {}
        if oid not in self._oc:
            self._oc[oid] = load_obj(self.dec, oid)
        return self._oc[oid]

    def scatter(self, kind, n, where, m=1, tries=4000):
        """where(x, y) 참인 곳에 kind 장식 n개."""
        H, W = self.mv.shape
        items = DECOR[kind]
        put = 0
        for _ in range(tries):
            if put >= n:
                break
            spec = items[int(self.rng.integers(len(items)))]
            w, h = spec[3], spec[4]
            x, y = int(self.rng.integers(0, W - w)), int(self.rng.integers(0, H - h))
            if not where(x + w / 2, y + h / 2) or not self.interior(x, y, w, h, m):
                continue
            up, full, smv = self.src(spec[0])
            sx, sy = spec[1], spec[2]
            a = np.asarray(up.crop((sx * T, sy * T, (sx + w) * T, (sy + h) * T)))[..., 3].reshape(h, T, w, T).max((1, 3)) > 0
            if (a & ~smv[sy:sy + h, sx:sx + w]).any():
                # 막는 장식(무너진 기둥, 큰 가시)은 땅 가장자리에만: 길 한가운데 홀로 선 벽이 되지 않게
                ring = self.mv[max(0, y - 1):y + h + 1, max(0, x - 1):x + w + 1]
                wide = self.mv[max(0, y - 3):y + h + 3, max(0, x - 3):x + w + 3]
                # (좁은 길(둘레 7칸 안의 걷는 땅이 2/3 아래)에는 놓지 않음: 길목이 막히지 않게)
                if ring.all() or wide.mean() < 0.67:
                    continue
            if self.stamp(spec, x, y):
                put += 1
        return put


def tcell(c):
    """게임 칸(48 px)의 가운데를 연 타일로."""
    return ((c[0] + 0.5) * G / T, (c[1] + 0.5) * G / T)


def spots():
    """보스, 세 진영, 봉인석 셋, 신단 셋 (게임 칸)."""
    cell = lambda p: [int(p[0] * T // G), int(p[1] * T // G)]
    lair = cell((CX, CY))
    camps = [cell(polar(R_CAMP - 1.5, d)) for d in CAMP_DEG]
    seals = [cell(polar(R_SEAL, d)) for d in SEAL_DEG]
    shrines = [cell(polar(R_SHRINE, d)) for d in SEAL_DEG]
    return lair, camps, seals, shrines


def dress(dec, img, mv, rng):
    D = Dresser(dec, img, mv, rng)
    lair, camps, seals, shrines = spots()
    H, W = mv.shape
    yy, xx = np.mgrid[0:H, 0:W] + 0.5

    def clear(c, rad):
        tx, ty = tcell(c)
        D.keep |= np.hypot(xx - tx, yy - ty) <= rad
    D.keys([tcell(c) for c in [lair] + camps + seals + shrines])
    clear(lair, 8.5)
    for c in camps:
        clear(c, 6)
    for c in seals + shrines:
        clear(c, 3.5)
    # 가운데: 염라대왕전의 바닥 문양(13x13 타일, 모든 층)을 제단으로, 그 둘레에 금빛 용 문양 셋(세 길 어귀), 불씨 가시
    up, full, smv = D.src(YM)
    orn = full.crop((20 * T, 22 * T, 33 * T, 35 * T))
    ox, oy = int(CX - 6.5), int(CY - 6.5)
    D.img.alpha_composite(orn.convert('RGBA'), (ox * T, oy * T))
    D.taken[oy:oy + 13, ox:ox + 13] = True
    # 문양의 안쪽(테두리 돌길 빼고 11x11)을 금빛으로
    D.gold[(oy + 1) * T:(oy + 12) * T, (ox + 1) * T:(ox + 12) * T] = 1.0
    for i, deg in enumerate(CAMP_DEG):
        px, py = polar(10.5, deg)
        D.flat(('dragon1', 'dragon2', 'dragon3')[i], px * T, py * T)
    for deg in (30, 150, 270):
        px, py = polar(11.5, deg)
        D.obj('brazier', px * T, py * T + 24)
    r = lambda x, y: math.hypot(x - CX, y - CY)
    th = lambda x, y: math.degrees(math.atan2(-(y - CY), x - CX)) % 360
    near = lambda x, y, deg, w: abs((th(x, y) - deg + 180) % 360 - 180) <= w
    D.scatter('ember', 10, lambda x, y: 9 < r(x, y) < 15, m=0)
    D.scatter('ruin', 5, lambda x, y: 10 < r(x, y) < 15, m=0)
    # 흑창(위 길): 돌길 양쪽에 무사 석상, 부러진 창, 칼, 화살
    for i, (dy_, side) in enumerate([(18, -1), (18, 1), (27, -1), (27, 1)]):
        px = (CX + side * 3.4) * T
        D.obj(('statue1', 'statue2', 'statue3', 'statue4')[i], px, (CY - dy_) * T)
    D.scatter('spear', 34, lambda x, y: near(x, y, 90, 50) and r(x, y) > 12, m=0)
    # 모래무덤(왼쪽 아래 길): 짐승 해골, 갈비뼈, 뿔, 비석
    D.scatter('sand', 36, lambda x, y: near(x, y, 210, 50) and r(x, y) > 12, m=0)
    for d_, rr in ((200, 18.5), (222, 28.0)):
        px, py = polar(rr, d_)
        D.obj('stele', px * T, py * T)
    # 핏날개(오른쪽 아래 길): 뼈 가시 둥지, 가시나무
    D.scatter('blood', 26, lambda x, y: near(x, y, 330, 50) and r(x, y) > 12, m=0)
    for d_, rr in ((318, 18.5), (342, 28.5), (300, 29.5)):
        px, py = polar(rr, d_)
        D.obj('thorn', px * T, py * T)
    # 바깥 고리(옆길): 드문드문
    D.scatter('ember', 6, lambda x, y: r(x, y) > 31, m=0)
    D.scatter('ruin', 4, lambda x, y: r(x, y) > 31, m=0)
    return D.img.convert('RGB'), D.mv, D.gold


# ---------------------------------------------------------------- 4) walk grid, pieces
def walk_of(mv):
    import yeon_war
    blk = [[not v for v in row] for row in mv.tolist()]
    cols, rows = mv.shape[1] * T // G, mv.shape[0] * T // G
    return yeon_war.walk_grid(blk, cols, rows), cols, rows


def bfs(walk, start):
    from collections import deque
    rows, cols = len(walk), len(walk[0])
    D = np.full((rows, cols), -1.0)
    sx, sy = start
    # 가장 가까운 열린 칸에서 (war.js snap처럼)
    best = min(((x - sx) ** 2 + (y - sy) ** 2, x, y) for y in range(rows) for x in range(cols) if walk[y][x] == '.')
    q = deque([(best[1], best[2])])
    D[best[2], best[1]] = 0
    import heapq
    h = [(0.0, best[1], best[2])]
    while h:
        d, x, y = heapq.heappop(h)
        if d > D[y, x] + 1e-9 and D[y, x] >= 0:
            continue
        for ddx, ddy, c in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
            nx, ny = x + ddx, y + ddy
            if 0 <= nx < cols and 0 <= ny < rows and walk[ny][nx] == '.':
                if ddx and ddy and (walk[y][nx] != '.' or walk[ny][x] != '.'):
                    continue
                nd = d + c
                if D[ny, nx] < 0 or nd < D[ny, nx] - 1e-9:
                    D[ny, nx] = nd
                    heapq.heappush(h, (nd, nx, ny))
    return D


def main():
    dec, gear = sys.argv[1], sys.argv[2]
    rng = np.random.default_rng(SEED)
    od = os.path.join(gear, 'ywbfield_add')
    wd = os.path.join(od, 'work')
    os.makedirs(wd, exist_ok=True)
    cache = os.path.join(wd, 'synth.npz')
    target, tpv = design()
    if os.path.isfile(cache) and '--resynth' not in sys.argv:
        z = np.load(cache)
        img, mv = Image.fromarray(z['img']), z['mv']
    else:
        srcs = load_sources(dec)
        out, S_pos, S_tid, tiles = synth(target, tpv, srcs, rng)
        img, mv = render_out(out, S_pos, srcs)
        np.savez_compressed(cache, img=np.asarray(img), mv=mv)
        print('mismatch movable vs design', int((mv != target).sum()), 'of', target.size)
    img, mv, gold = dress(dec, img, mv, np.random.default_rng(SEED + 1))
    img = grade(img, gold)
    walk, cols, rows = walk_of(mv)
    lair, camps, seals, shrines = spots()
    w, h = img.size
    yd = os.path.join(od, 'ywar')
    os.makedirs(yd, exist_ok=True)
    for f in os.listdir(yd):
        if f.startswith(FID + '_'):
            os.remove(os.path.join(yd, f))
    for cy in range(-(-h // CH)):
        for cx in range(-(-w // CH)):
            img.crop((cx * CH, cy * CH, min(w, (cx + 1) * CH), min(h, (cy + 1) * CH))).save(os.path.join(yd, f'{FID}_{cx}_{cy}.png'), optimize=True)
    entry = {'w': w, 'h': h, 'chunk': CH, 'cols': cols, 'rows': rows, 'walk': walk, 'map': 'wb_field:' + '+'.join(n for _, n in SRC[:1]),
             'lair': lair, 'camps': camps, 'seals': seals, 'shrines': shrines}
    json.dump({FID: entry}, open(os.path.join(yd, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    # 공정함: 진영마다 보스, 봉인석, 신단까지 걸음
    opn = sum(r.count('.') for r in walk)
    print(f'{FID} {w}x{h} px, {cols}x{rows} cells, open {opn}')
    dl = bfs(walk, lair)
    for i, c in enumerate(camps):
        dc = bfs(walk, c)
        def at(D, p):
            return round(float(D[p[1], p[0]]), 1) if walk[p[1]][p[0]] == '.' else 'closed'
        print(f' camp {i} {c}: boss {at(dl, c)}  seals {[at(dc, s) for s in seals]}  shrines {[at(dc, s) for s in shrines]}')
    if '--preview' in sys.argv:
        p = img.resize((w // 3, h // 3)).convert('RGBA')
        ov = Image.new('RGBA', p.size)
        dr = ImageDraw.Draw(ov)
        for gy in range(rows):
            for gx in range(cols):
                if walk[gy][gx] == '#':
                    dr.rectangle((gx * 16, gy * 16, gx * 16 + 15, gy * 16 + 15), fill=(255, 0, 0, 60))
        for c, col in [(lair, (255, 200, 0))] + [(c, (0, 255, 0)) for c in camps] + [(c, (0, 200, 255)) for c in seals] + [(c, (255, 0, 255)) for c in shrines]:
            dr.rectangle((c[0] * 16, c[1] * 16, c[0] * 16 + 15, c[1] * 16 + 15), outline=col + (255,), width=3)
        p.alpha_composite(ov)
        p.save(os.path.join(wd, 'preview_walk.png'))
        img.resize((w // 3, h // 3)).save(os.path.join(wd, 'preview.png'))


if __name__ == '__main__':
    main()
