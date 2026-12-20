#!/usr/bin/env python3
"""9차 추가 기술의 효과 (2026-12-05, 사용자 "9차 스킬도 좀 부족해서 추가 필요. 이펙트 적절하고 너무 크지 않게 리소스 활용할 것"):
사용자가 상호 사용허락을 받아 가져온 효과 GIF(GEAR_DIR/ext_df/fx/f*.gif, GEAR_DIR/ext_df/xoxd/p13*.gif)를 가공한 재료로만 쓴다
(그대로 붙이지 않음): 바탕 빼기 → 연 색 맞춤 → 맞는 범위 크기로 줄이기 → 빠르게 다시 박자 → 게임의 fx 시트 꼴.

    fx_ext_sheets.py GEAR_DIR [ids]     → GEAR_DIR/yfx_ext/<id>.png + index.json, GEAR_DIR/yfx_ext/icon/<id>.png

1. 바탕 빼기: 받은 GIF는 흰 바탕(xoxd)이거나 투명 바탕에 흰 테두리(스티커처럼 흰 바탕에서 오려 낸 가장자리, ext_df)가 남아 있다.
   흰 바탕에 올린 뒤, 가장자리에서 이어진 거의 흰 곳(가장 어두운 채널 > WHITE)을 바탕으로 보고, 바탕과 그 둘레 BAND 픽셀 안에서만
   알파를 흰색에서 떨어진 만큼으로(색은 흰색을 걷어 낸 값) — 안쪽의 흰 빛(번개 심, 폭발 가운데)은 그대로 불투명.
2. 연 색 맞춤: 연 효과처럼 진하게 — 밝기 TONE[0], 채도 TONE[1]배, 그리고 아주 옅은 점(알파 < 24)은 버림(뿌연 막이 바닥을 덮지 않게).
3. 크기: 모든 프레임이 그리는 상자(합)의 긴 변을 그 기술이 치는 범위의 크기(px, 아래 표 px)로. 게임은 이 그림을 거의 제 크기(k≈1)로
   그리고, 판정은 그려진 상자 그대로(game.js X10_KINDS: 보이는 범위 = 맞는 범위).
4. 박자: 받은 GIF가 느리게(150~220ms) 되어 있어 ms로 다시(빠르게). 끝의 빈 프레임은 뺀다.
5. 시트: 프레임마다 같은 칸(합 상자), 한 줄 COLS칸, 프레임마다 그린 상자 bb (tools/fx_src_sheets.py와 같은 꼴; game.js drawFx·fxBlit).
아이콘: 가장 많이 그린 프레임을 잘라 64px 안으로(game.js skillIconImage의 icon/<fx>.png).
tools/repack_from_apk.py yfx_src_add()가 이 폴더(yfx_ext)를 yfx_src와 함께 www에 넣는다. 그림은 저장소에 넣지 않는다.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageSequence
from scipy import ndimage

WHITE = 232
BAND = 2
PEEL = 10
TONE = (0.93, 1.12)
COLS = 8
PACE_T = 0.8
PACE_MS = (60, 140)
# id: (source, frames [a, b) / a list / None for all, ms a frame, px of the longer side, what it is)
SPECS = {
    # 전사 청월참: 푸른 초승달이 몸을 한 바퀴 감는 고리 (가로 3.4칸)
    'xe_crescent': ('ext_df/fx/f1.gif', (1, 15), 50, 168, '푸른 초승달 고리'),
    # 전사 파천일섬: 검은 균열과 금빛 사선 (한 몸 + 둘레: 3칸)
    'xe_crack': ('ext_df/fx/f10.gif', (1, 16), 45, 150, '검은 균열 금빛 사선'),
    # 차사 명부귀화: 푸른 해골 혼령 (3칸)
    'xe_skull': ('ext_df/fx/f5.gif', None, 65, 150, '푸른 해골 혼령'),
    # 차사 혈옥윤회: 검붉은 돌 소용돌이 고리 → 붉은 터짐 (5칸; 흰 해 같은 섬광 프레임은 뺌 — 차사의 검붉은 결에 안 맞음)
    'xe_vortex': ('ext_df/fx/f3.gif', list(range(2, 14)) + list(range(15, 22)), 50, 236, '검붉은 돌 소용돌이 고리'),
    # 궁사 쌍성관일시: 붉은·푸른 화살 줄기 (한 줄 6칸)
    'xe_arrow_r': ('ext_df/fx/f7.gif', None, 45, 288, '붉은 화살 줄기'),
    'xe_arrow_b': ('ext_df/fx/f13.gif', None, 45, 288, '푸른 화살 줄기'),
    # 도적 자정쌍인: 보랏빛 결정 두 갈래 베기 (한 몸: 1.4칸)
    'xe_crystal': ('ext_df/fx/f9.gif', (1, 11), 45, 74, '보랏빛 결정 베기'),
    # 천인 천뢰강림: 분홍 번개 기둥 (폭 3칸)
    'xe_pink': ('ext_df/fx/f2.gif', (1, 9), 60, 230, '분홍 번개 기둥'),
    # 주술사 뇌전낙하: 푸른 벼락이 떨어져 검은 고리로 (한 몸: 폭 1.4칸)
    'xe_bolt': ('ext_df/xoxd/p1365_6.gif', None, 55, 130, '푸른 벼락'),
    # 도사 연화법인: 푸른 연꽃 법진 → 터짐 (5칸)
    'xe_lotus': ('ext_df/xoxd/p1365_5.gif', list(range(8, 16)) + list(range(18, 27)), 55, 236, '푸른 연꽃 법진'),
    # 격투가 진각파쇄: 갈색 돌 고리 (3.4칸)
    'xe_stone': ('ext_df/fx/f6.gif', (1, 15), 50, 168, '갈색 돌 고리'),
    # 도깨비 귀화폭염: 보랏빛 구슬 → 불꽃 터짐 → 연기 (3칸)
    'xe_fire': ('ext_df/fx/f8.gif', (1, 15), 55, 150, '불꽃 터짐'),
    # ---- 10차 (2026-12-09, 사용자 "10차 전직을 추가하자 … 스킬이펙트로 쓸만한것들이 꽤나 보이던데"): 직업마다 둘.
    # 받은 GIF가 220ms로 느려 45~70ms로. 직업 색에 맞춰 돌린 것은 HUE (색상 이동, 채도 배).
    'xt_heavensword': ('yeon:warrior_4th_03_3#280x300', None, None, 300, '연 전사 하늘의 거검과 검비 (전사 천검강림)'),
    'xt_swordring': ('yeon:warrior_3rd_01', (6, 24), None, 200, '연 전사 검을 박아 둘레를 베는 검기 (전사 검풍난참)'),
    'xt_shadow': ('ext_df/xoxd/p1355_3.gif', None, 60, 96, '보랏빛 그림자 짐승 (도적 암영쇄혼)'),
    'xt_coil': ('ext_df/xoxd/p1355_7.gif', (1, 13), 55, 236, '보랏빛 촉수 소용돌이 (도적 흑영박쇄)'),
    'xt_thunderorb': ('ext_df/xoxd/p1355_2.gif', None, 90, 150, '푸른 번개 구슬 (주술사 벽력구)'),
    'xt_icecircle': ('ext_df/xoxd/p1365_1.gif', None, 55, 236, '푸른 법진 (주술사 빙뢰법진)'),
    'xt_holylight': ('yeon:light_power', None, None, 200, '연 성광 폭발 (도사 성령광휘)'),
    'xt_bubble': ('ext_df/fx/f11.gif', (1, 24), 50, 168, '물의 막 (도사 정화수막)'),
    'xt_windarrow': ('yeon:archer_wind_arrow_b', None, None, 200, '연 바람 화살 회오리 (궁사 선풍시)'),
    'xt_starfall': ('ext_df/xoxd/p1365_8.gif', None, 55, 170, '보랏빛 낙뢰 (궁사 낙성시)'),
    'xt_fang': ('ext_df/fx/f12.gif', (1, 13), 50, 150, '물빛 용의 이빨 (창술사 용아천공)'),
    'xt_sparkring': ('yeon:lancer_t_05_1', (3, 17), None, 200, '연 창술사 번개 조각 (창술사 창룡뇌격)'),
    'xt_palm': ('yeon:fighter_4th_03_1', None, None, 300, '연 격투가 기의 손바닥 충격파 (격투가 파천권)'),
    'xt_goldring': ('ext_df/xoxd/p1365_2.gif', None, 50, 236, '금빛 고리 (격투가 금강파동)'),
    'xt_rune': ('yeon:warlock_boundary_break_hit', None, None, 150, '연 마도사 결계가 깨지는 금빛 문양 (마도사 마력붕괴)'),
    'xt_crystal': ('ext_df/fx/f4.gif', (1, 20), 45, 90, '보랏빛 결정 가시 (마도사 비전결정)'),
    'xt_dragon': ('yeon:celestial_thunderdragon_03', None, None, 300, '연 뇌룡 (천인 뇌룡승천)'),
    'xt_halo': ('ext_df/hell/h7.gif', None, 40, 168, '금빛 천륜 (천인 천륜)'),
    'xt_bluebomb': ('yeon:blue_ifritking_firebomb_c', None, None, 150, '연 푸른 화염탄 (도깨비 청귀염탄)'),
    'xt_firegod': ('yeon:kyeog_god_of_fire', (8, 24), None, 300, '연 화신의 불바퀴 (도깨비 염라화륜)'),
    'xt_windslash': ('yeon:reaper_windslash_cast', None, None, 245, '연 푸른 바람 칼날 (차사 귀풍참)'),
    'xt_wraith': ('yeon:reaper_redemption_cast', None, None, 200, '연 원혼이 솟는 보랏빛 문 (차사 저승개문)'),
    # ---- 9차 문파 절기 (2026-12-12, 사용자 "이런 겹치는 상황 안 나오게 잘 검토해"): 다른 기술이 쓰지 않는 그림만, 절기마다 하나씩
    'xs_bloodspear': ('ext_df/xoxd/p1355_1.gif', None, 60, 150, '붉은 불꽃 창 (혈교 혈하창)'),
    'xs_bloodcut': ('ext_df/xoxd/p1355_5.gif', (1, 15), 50, 150, '검붉은 칼날 베기 (혈도문 혈도대법)'),
    'xs_soulorb': ('ext_df/xoxd/p1355_4.gif', None, 60, 130, '검은 혼 구슬과 금빛 고리 (살막 탈명추혼)'),
    'xs_pinkpillar': ('ext_df/xoxd/p1355_6.gif', None, 55, 150, '분홍 소용돌이 기둥 (성수파 소요삼소산)'),
    'xs_bloodsmear': ('ext_df/xoxd/p1355_8.gif', None, 70, 150, '검붉은 핏자국 (혈교 혈하창의 피의 강)'),
    'xs_thundercircle': ('ext_df/xoxd/p1365_4.gif', None, 50, 150, '푸른 법진에서 솟는 벼락 (종남파 오뢰정법)'),
    'xs_thunderblast': ('ext_df/xoxd/p1365_3.gif', None, 55, 170, '검푸른 벼락 폭발 (벽력당 벽력뇌공)'),
    'xs_thundercrack': ('ext_df/xoxd/p1365_7.gif', None, 50, 130, '푸른 벼락 갈래 (벽력당 벽력뇌공의 연쇄)'),
}
# 색 돌리기 (색상 이동 0..1, 채도 배): 직업의 빛깔로.
HUE = {
    'xt_goldring': (0.47, 1.3),      # 푸른 고리 → 금빛
}


def load(path):
    fr = [np.asarray(f.convert('RGBA')).astype(np.float32) for f in ImageSequence.Iterator(Image.open(path))]
    return fr


def unwhite(a):
    """RGBA (any background) → RGBA with the white ground and its fringe taken out (see 1)."""
    rgb = a[..., :3] * (a[..., 3:4] / 255) + 255 * (1 - a[..., 3:4] / 255)
    mn, mx = rgb.min(-1), rgb.max(-1)
    # the ground: clear in the GIF itself, or white joined to the edge (a GIF on white)
    pale = (mn > WHITE)
    lab, n = ndimage.label(pale)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge)) | (a[..., 3] < 10)
    # the sticker's white rim (and a pale glow left on it) peeled off from the ground inwards, PEEL px at most
    rim = (mn > 196) & ((mx - mn) < 70)
    for _ in range(PEEL):
        grow = ndimage.binary_dilation(bg) & rim & ~bg
        if not grow.any():
            break
        bg |= grow
    near = ndimage.binary_dilation(bg, iterations=BAND) & ~bg
    al = np.full(mn.shape, 255.0)
    al[near] = np.clip((255 - mn[near]) * 255 / (255 - 70), 0, 255)
    al[bg] = 0
    k = np.maximum(al, 1)[..., None] / 255
    col = np.clip((rgb - (1 - k) * 255) / k, 0, 255)
    col = np.where(al[..., None] > 0, col, 0)
    return np.dstack([col, al])


def tone(a):
    rgb = a[..., :3] / 255
    mx = rgb.max(-1, keepdims=True)
    mean = rgb.mean(-1, keepdims=True)
    rgb = np.clip(mean + (rgb - mean) * TONE[1], 0, 1) * TONE[0]
    out = a.copy()
    out[..., :3] = rgb * 255
    out[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    return out


def hue(a, dh, sk, gain=1.0):
    """Hue turned by dh (0..1) and saturation ×sk, the alpha kept."""
    rgb = a[..., :3] / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = np.maximum(mx - mn, 1e-6)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    h = (h + dh) % 1
    s = np.clip(np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0) * sk, 0, 1)
    v = np.clip(mx * gain, 0, 1)
    i = (np.floor(h * 6) % 6).astype(int)
    f = h * 6 - np.floor(h * 6)
    p, q, t = v * (1 - s), v * (1 - f * s), v * (1 - (1 - f) * s)
    R = np.choose(i, [v, q, p, p, t, v])
    G = np.choose(i, [t, v, v, q, p, p])
    B = np.choose(i, [p, p, t, v, v, q])
    out = a.copy()
    out[..., :3] = np.dstack([R, G, B]) * 255
    return out


def resize(a, k):
    h, w = a.shape[:2]
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    pm = a.copy()
    pm[..., :3] *= a[..., 3:4] / 255
    r = np.asarray(Image.fromarray(pm.astype(np.uint8), 'RGBA').resize((nw, nh), Image.LANCZOS)).astype(np.float32)
    al = np.asarray(Image.fromarray(a[..., 3].astype(np.uint8)).resize((nw, nh), Image.LANCZOS)).astype(np.float32)
    col = np.where(al[..., None] > 0, np.clip(r[..., :3] * 255 / np.maximum(al[..., None], 1), 0, 255), 0)
    al = np.where(al < 20, 0, al)
    return np.dstack([col, al]).astype(np.uint8)


def load_yeon(gear, name):
    """연's own effect, rendered by tools/yeon_skills.py (GEAR_DIR/ext_yeon/<name>.png strip + index.json): frames, ms."""
    d = os.path.join(gear, 'ext_yeon')
    name, _, cut = name.partition('#')  # ('이름#가로x세로': 칸 가운데만 — 검비 한가운데의 거검이 작게 묻히지 않게)
    e = json.load(open(os.path.join(d, 'index.json')))[name]
    w, h = e['cell']
    st = np.asarray(Image.open(os.path.join(d, name + '.png')).convert('RGBA')).astype(np.float32)
    fr = [st[:h, i * w:(i + 1) * w] for i in range(e['n'])]
    if cut:
        cw, ch = (int(v) for v in cut.split('x'))
        x0, y0 = max(0, (w - cw) // 2), max(0, (h - ch) // 2)
        fr = [a[y0:y0 + ch, x0:x0 + cw] for a in fr]
    return fr, e['ms']


def pace(n, ms):
    """박자 (2026-12-09 사용자 "너무 크고 빠른느낌이라 배속도 전체적으로 체크"): 한 번 도는 데 PACE_T초 안팎,
    한 프레임 PACE_MS[0]~[1]ms. 연 자체 효과가 50~90ms에 12~24프레임(0.6~2초)이라, 몇 프레임 안 되는 그림이 0.2~0.5초에
    지나가던 것을 연의 박자에 맞춘다."""
    return int(min(PACE_MS[1], max(PACE_MS[0], ms, round(PACE_T * 1000 / n))))


def build(gear, fid, spec):
    src, rng, ms, px, _ = spec
    yeon = src.startswith('yeon:')
    if yeon:
        fr, ms0 = load_yeon(gear, src[5:])
        ms = ms or ms0
    else:
        fr = load(os.path.join(gear, src))
    if isinstance(rng, list):  # (the frames picked: a stray flash between the seal and its burst left out)
        fr = [fr[i] for i in rng]
    elif rng:
        fr = fr[rng[0]:rng[1]]
    if not yeon:  # (연 자체 그림은 이미 연의 빛깔과 투명 바탕)
        fr = [tone(unwhite(a)) for a in fr]
    if fid in HUE:
        fr = [hue(a, *HUE[fid]) for a in fr]
    # the union box of what the frames draw
    m = np.zeros(fr[0].shape[:2], bool)
    for a in fr:
        m |= a[..., 3] > 30
    ys, xs = np.nonzero(m)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    k = min(1.0, px / max(x1 - x0, y1 - y0))  # (never blown up)
    cells = [resize(a[y0:y1, x0:x1], k) for a in fr]
    while len(cells) > 1 and (cells[-1][..., 3] > 40).sum() < 12:
        cells.pop()
    ch, cw = cells[0].shape[:2]
    n = len(cells)
    ms = pace(n, ms)
    gc = min(COLS, n)
    sheet = Image.new('RGBA', (gc * cw, ((n + gc - 1) // gc) * ch))
    bb = []
    for i, c in enumerate(cells):
        im = Image.fromarray(c, 'RGBA')
        sheet.paste(im, ((i % gc) * cw, (i // gc) * ch))
        box = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        bb += [box[0], box[1], box[2] - box[0], box[3] - box[1]] if box else [0, 0, 0, 0]
    out = os.path.join(gear, 'yfx_ext')
    sheet.save(os.path.join(out, fid + '.png'), optimize=True)
    best = max(range(n), key=lambda i: (cells[i][..., 3] > 60).sum())
    ic = Image.fromarray(cells[best], 'RGBA')
    ic = ic.crop(ic.getchannel('A').getbbox())
    ic.thumbnail((64, 64), Image.LANCZOS)
    ic.save(os.path.join(out, 'icon', fid + '.png'), optimize=True)
    print(fid, n, 'frames', ms, 'ms', (cw, ch), 'sheet', sheet.size, 'k', round(k, 3))
    return {'w': cw, 'h': ch, 'n': n, 'durs': [ms] * n, 'add': False, 'cls': 'gx', 'k': 1.0, 'cols': gc, 'bb': bb}


def main():
    gear = sys.argv[1]
    only = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
    out = os.path.join(gear, 'yfx_ext')
    os.makedirs(os.path.join(out, 'icon'), exist_ok=True)
    ip = os.path.join(out, 'index.json')
    index = json.load(open(ip)) if only and os.path.exists(ip) else {}
    for fid, spec in SPECS.items():
        if only and fid not in only:
            continue
        index[fid] = build(gear, fid, spec)
    json.dump(index, open(ip, 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
