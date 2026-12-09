#!/usr/bin/env python3
"""레이드 기믹 (2026-12-05)의 사용자 제공 그림 (상호 사용허락을 받은 리소스, GEAR_DIR/ext_df/): 보스 기술 그림과 이계 레이드의 보스.

    raid_ext_assets.py GEAR_DIR        out: GEAR_DIR/yraid_add/fx/<id>.png + index.json, yunit/<id>.webp + index.json, mon/<id>.png

그림은 그대로 붙이지 않고 게임 그림으로 다시 만든다:
  - xoxd/p1355_*, p1365_* (흰 바탕의 픽셀 이펙트, 일부러 느리게 돌린 것): 흰 바탕을 빼고(흰 위에 그린 색을 되돌림: 알파 = 255 − 가장
    어두운 채널), 프레임 220 ms → 기술마다 45~80 ms로 빠르게. 픽셀 그림이라 줄일 때 최근접.
  - hell/h*, igye/i* (투명 GIF의 큰 렌더): 모든 프레임의 그림 상자로 자르고, 프레임은 골라 쓰고(최대 24장), 크기를 줄인다(부드럽게).
  - 한 보스의 기술 묶음은 한 색조로(tone): 이계 레이드는 푸른 번개를 자홍으로 돌리는 식(hue, 채도 sat) — 사용자 "리소스마다 분위기가
    다르니 어울리게".
  - 이계 레이드의 보스 둘(i1, i2)과 선계의 수호천(h3)은 연 유닛과 같은 꼴의 시트(서기=걷기, 공격, 쓰러짐 줄; 정면 그림뿐: game.js
    yunitRowsOf가 위·옆도 그 줄로)와 카드 그림.
쓰지 않은 것: h1(작은 보라 인물), h2(푸른 망토 술사), misc/x1(검금빛 용: 이계·지옥 어디와도 결이 달라 이번엔 쓰지 않음).
다른 작업의 몫(쓰지 않음): h7~h9, i3·i4(천축·서라벌 몬스터, region_assets.py), xoxd p1365_5·p1365_6(9차 기술), mon/·fx/·brk/.
tools/repack_from_apk.py의 yraid_add()가 이 폴더를 www에 합친다. 그림은 저장소에 넣지 않는다.
"""
import colorsys
import json
import os
import sys

import numpy as np
from PIL import Image

COLS = 8

# id: (file, mode, frames (None: all, or a list / a step), ms a frame, max side px, tone)
#   mode 'white': on white (xoxd), 'key': transparent GIF; tone: None or (hue shift 0..1, saturation ×)
FX = {
    # 지옥 (지하국대적): 뼈 팔의 낫, 검붉은 칼날, 검은 불 폭탄, 불기둥
    'rx_bonearm': ('hell/h4.gif', 'key', 3, 45, 380, None),
    'rx_bonearm2': ('hell/h6.gif', 'key', 2, 50, 360, None),
    'rx_hellcut': ('xoxd/p1355_5.gif', 'white', None, 60, 300, None),
    'rx_hellbomb': ('xoxd/p1355_4.gif', 'white', None, 70, 330, None),
    'rx_flamecol': ('xoxd/p1355_1.gif', 'white', None, 75, 260, None),
    # 피의 제단: 핏빛 먹물 줄기, 핏빛 빛줄기, 제단의 환영 (h5: 날개 달린 관 — 피의 대의식 동안 보스 뒤에)
    'rx_bloodink': ('xoxd/p1355_8.gif', 'white', None, 80, 280, None),
    'rx_bloodbeam': ('xoxd/p1355_6.gif', 'white', None, 70, 320, (0.0, 1.0)),
    'rx_altar': ('hell/h5.gif', 'key', 9, 110, 300, None),
    # 암흑왕: 보라 촉수 소용돌이, 어둠의 해골 혼
    'rx_darkcoil': ('xoxd/p1355_7.gif', 'white', None, 70, 300, None),
    'rx_darkskull': ('xoxd/p1355_3.gif', 'white', None, 80, 280, None),
    # 선계 (번개·빛): 번개 조각, 번개 기둥 둘, 원진, 고리, 혼, 번개 구슬 (p1365_5·p1365_6은 9차 기술의 몫: fx_ext_sheets.py)
    'rx_skyshard': ('xoxd/p1365_7.gif', 'white', None, 70, 300, None),
    'rx_skypillar': ('xoxd/p1365_4.gif', 'white', None, 50, 320, None),
    'rx_skypillar2': ('xoxd/p1365_8.gif', 'white', None, 70, 300, None),
    'rx_skycircle': ('xoxd/p1365_1.gif', 'white', None, 70, 180, None),
    'rx_skyring': ('xoxd/p1365_2.gif', 'white', None, 60, 160, None),
    'rx_skyorb': ('xoxd/p1365_3.gif', 'white', None, 60, 300, None),
    'rx_skyball': ('xoxd/p1355_2.gif', 'white', None, 80, 200, None),
    # 이계 레이드: 선계의 푸른 그림을 자홍(기계 군주의 보라·자홍 불빛)으로 — 한 색조
    'rx_ig_shard': ('xoxd/p1365_7.gif', 'white', None, 60, 300, (0.17, 1.3)),
    'rx_ig_pillar': ('xoxd/p1365_4.gif', 'white', None, 45, 320, (0.17, 1.3)),
    'rx_ig_orb': ('xoxd/p1355_2.gif', 'white', None, 70, 220, (0.33, 1.2)),
    'rx_ig_circle': ('xoxd/p1365_1.gif', 'white', None, 60, 180, (0.17, 1.3)),
    'rx_ig_ring': ('xoxd/p1365_2.gif', 'white', None, 55, 170, (0.17, 1.3)),
    # 바수키 레이드 (2026-12-09, 천축): 시바가 삼킨 할라할라 독 — 같은 그림들을 독빛 초록으로
    'rx_vs_circle': ('xoxd/p1365_1.gif', 'white', None, 60, 180, (0.71, 1.2)),
    'rx_vs_bomb': ('xoxd/p1355_4.gif', 'white', None, 65, 330, (0.3, 1.2)),
    'rx_vs_pillar': ('xoxd/p1355_6.gif', 'white', None, 65, 320, (0.43, 1.3)),
    'rx_vs_coil': ('xoxd/p1355_7.gif', 'white', None, 65, 300, (0.58, 1.2)),
    'rx_vs_ring': ('xoxd/p1365_2.gif', 'white', None, 55, 170, (0.71, 1.3)),
}

# id: (file, name, walk (stand), attack, dead, scale, walk ms, attack ms)
UNITS = {
    'rx_ig_lord': ('igye/i1.gif', '이계의 기계 군주', list(range(0, 28, 3)), list(range(30, 52, 3)), [57, 63, 69, 75], 0.62, 120, 85),
    'rx_ig_gunner': ('igye/i2.gif', '강철 포격수', list(range(9, 22, 2)), list(range(24, 34, 2)), [48, 51, 54], 0.55, 120, 90),
    'rx_angel': ('hell/h3.gif', '선계의 수호천', [0, 3, 6, 9, 12, 42, 48], [84, 87, 90, 93, 96], [144, 150, 156], 0.5, 120, 90),
    # 천축 레이드 (2026-12-09): 흑금빛 용(misc/x1)을 시바의 뱀왕 바수키로. 그림이 GIF 오른쪽 끝에서 잘려 있어 그 끝 FADE px를 흐리게 지운다.
    'rx_vasuki': ('misc/x1.gif', '바수키', list(range(56, 76, 3)), [36, 38, 40, 42, 44, 46], [80, 84, 88, 92], 0.34, 120, 95),
}
# 그림이 캔버스 오른쪽 끝에서 잘린 것: 그 끝에서 px만큼 알파를 0까지 내린다 (잘린 곧은 선이 보이지 않게).
FADE_RIGHT = {'rx_vasuki': 140}


def frames(path):
    im = Image.open(path)
    out = []
    for i in range(im.n_frames):
        im.seek(i)
        out.append(im.convert('RGBA'))
    return out, im.info.get('duration') or 100


def unwhite(im):
    """On white -> RGBA: alpha 255 less the darkest channel, the colour taken back off the white."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    al = 255.0 - a.min(2)
    al[al < 14] = 0
    k = np.maximum(al, 1)[..., None] / 255.0
    rgb = 255.0 - (255.0 - a) / k
    out = np.dstack([np.clip(rgb, 0, 255), np.clip((al - 14) * 255 / 241, 0, 255)]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def tone(im, t):
    if not t:
        return im
    dh, sk = t
    a = np.asarray(im).astype(np.float32) / 255.0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a[..., :3].max(2), a[..., :3].min(2)
    v = mx
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6.0
    h = (h + dh) % 1.0
    s = np.clip(s * sk, 0, 1)
    i = np.floor(h * 6) % 6
    f = h * 6 - np.floor(h * 6)
    p, q, tt = v * (1 - s), v * (1 - f * s), v * (1 - (1 - f) * s)
    R = np.choose(i.astype(int), [v, q, p, p, tt, v])
    G_ = np.choose(i.astype(int), [tt, v, v, q, p, p])
    B = np.choose(i.astype(int), [p, p, tt, v, v, q])
    out = np.dstack([R, G_, B, a[..., 3]]) * 255
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')


def fade_right(im, px):
    """The last px columns thinned out by a fixed, blotchy noise (the sheet's alpha is cut at 110 later: full()), so a body cut
    by the canvas ends in a ragged edge, not a straight line."""
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    ramp = np.clip((w - 1 - np.arange(w)) / px, 0, 1)
    rng = np.random.default_rng(7)
    noise = np.asarray(Image.fromarray((rng.random((max(2, h // 24), max(2, w // 24))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)) / 255.0
    keep = (ramp[None, :] * 1.3 - 0.3 + (noise - 0.5) * 0.7) > 0
    a[..., 3] = np.where(keep, a[..., 3], 0)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def union(ims):
    b = None
    for f in ims:
        bb = f.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
        if bb:
            b = bb if b is None else (min(b[0], bb[0]), min(b[1], bb[1]), max(b[2], bb[2]), max(b[3], bb[3]))
    return b


def pack(cells):
    cw, ch = cells[0].size
    n = len(cells)
    gc = min(COLS, n)
    sheet = Image.new('RGBA', (gc * cw, ((n + gc - 1) // gc) * ch))
    bb = []
    for i, c in enumerate(cells):
        sheet.paste(c, ((i % gc) * cw, (i // gc) * ch))
        box = c.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        bb += [box[0], box[1], box[2] - box[0], box[3] - box[1]] if box else [0, 0, 0, 0]
    return sheet, gc, bb


def fx(src, out):
    os.makedirs(out, exist_ok=True)
    idx = {}
    for fid, (f, mode, sel, ms, side, tn) in FX.items():
        fr, _ = frames(os.path.join(src, f))
        if isinstance(sel, int):
            fr = fr[::sel]
        if len(fr) > 28:
            fr = fr[::(len(fr) + 27) // 28]
        if mode == 'white':
            fr = [unwhite(x) for x in fr]
        fr = [tone(x, tn) for x in fr]
        bb = union(fr)
        fr = [x.crop(bb) for x in fr]
        # (a frame left empty at the end of a clip: dropped)
        while len(fr) > 2 and not fr[-1].getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox():
            fr.pop()
        w, h = fr[0].size
        k = min(1.0, side / max(w, h))
        if k < 1:
            nw, nh = max(1, round(w * k)), max(1, round(h * k))
            fr = [x.resize((nw, nh), Image.NEAREST if mode == 'white' else Image.LANCZOS) for x in fr]
        sheet, gc, boxes = pack(fr)
        sheet.save(os.path.join(out, fid + '.png'), optimize=True)
        idx[fid] = {'w': fr[0].width, 'h': fr[0].height, 'n': len(fr), 'durs': [ms] * len(fr), 'add': False, 'cls': 'rx', 'k': 1.0, 'cols': gc, 'bb': boxes}
        print(fid, len(fr), fr[0].size, sheet.size)
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)


def full(im):
    a = im.getchannel('A').point(lambda v: 255 if v >= 110 else 0)
    out = im.copy()
    out.putalpha(a)
    return out


def units(src, out, mon):
    os.makedirs(out, exist_ok=True)
    os.makedirs(mon, exist_ok=True)
    idx = {}
    for uid, (f, name, walk, atk, dead, k, wms, ams) in UNITS.items():
        fr, _ = frames(os.path.join(src, f))
        if uid in FADE_RIGHT:
            fr = [fade_right(x, FADE_RIGHT[uid]) for x in fr]
        fr = [x.resize((max(1, round(x.width * k)), max(1, round(x.height * k))), Image.LANCZOS) for x in fr]
        rows = {'walk_down': walk, 'idle_down': walk[:1], 'atk_down': atk, 'dead': dead}
        body = union([fr[i] for i in walk])
        allb = union([fr[i] for i in walk + atk + dead])
        x0, y0, x1, y1 = allb
        cw, ch = x1 - x0, y1 - y0
        foot = [(body[0] + body[2]) // 2 - x0, body[3] - y0 - 2]
        cols = max(len(v) for v in rows.values())
        sheet = Image.new('RGBA', (cols * cw, len(rows) * ch))
        anims = {}
        for r, (an, ids) in enumerate(rows.items()):
            for c, i in enumerate(ids):
                sheet.paste(full(fr[i]).crop(allb), (c * cw, r * ch))
            anims[an] = {'row': r, 'n': len(ids), 'ms': {'walk_down': wms, 'idle_down': 1001, 'atk_down': ams, 'dead': 220}[an]}
        sheet.save(os.path.join(out, uid + '.webp'), 'WEBP', lossless=True, method=6)
        pic = full(fr[walk[0]]).crop(body)
        pic.save(os.path.join(mon, uid + '.png'), optimize=True)
        idx[uid] = {'cell': [cw, ch], 'foot': foot, 'anims': anims, 'cols': cols, 'name': name, 'ext': 'webp', 'hd': 1,
                    'foot_w': max(10, pic.width // 2), 'w': pic.width, 'h': pic.height, 'src': f}
        print(uid, name, 'cell', cw, ch, 'sheet', sheet.size, os.path.getsize(os.path.join(out, uid + '.webp')))
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def main():
    gear = sys.argv[1]
    src = os.path.join(gear, 'ext_df')
    base = os.path.join(gear, 'yraid_add')
    fx(src, os.path.join(base, 'fx'))
    units(src, os.path.join(base, 'yunit'), os.path.join(base, 'mon'))


if __name__ == '__main__':
    main()
