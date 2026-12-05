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


def build(gear, fid, spec):
    src, rng, ms, px, _ = spec
    fr = load(os.path.join(gear, src))
    if isinstance(rng, list):  # (the frames picked: a stray flash between the seal and its burst left out)
        fr = [fr[i] for i in rng]
    elif rng:
        fr = fr[rng[0]:rng[1]]
    fr = [tone(unwhite(a)) for a in fr]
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
    print(fid, n, 'frames', (cw, ch), 'sheet', sheet.size, 'k', round(k, 3))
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
