#!/usr/bin/env python3
"""이계의 도시 (2026-11-28, docs/9cha_rules.md "이계의 도시")의 그림: 사용자가 가져온 무료 도시 그림 여섯 장으로 사냥터 넷,
원작 아바타 서버의 현대 옷·총으로 몬스터, 현대 무기·방어구 아이콘·착용 레이어.

    city_assets.py grounds SRC_DIR GEAR_DIR [--cmp]     땅 넷(그림 + 걷는 칸) → GEAR_DIR/ycity_add/yhunt/
    city_assets.py units GEAR_DIR                        현대 몬스터 → GEAR_DIR/ycity_add/yunit/ · mon/
    city_assets.py icons GEAR_DIR [REF_DIR]              현대 무기·방어구 아이콘 → GEAR_DIR/ycity_add/gicon/
    city_assets.py worn GEAR_DIR YHERO2_SRC [--quick]    AK-47·우주레이저건을 연 영웅 손에 → GEAR_DIR/ycity_add/worn/
    city_assets.py mapimg SRC_DIR GEAR_DIR               지도 탭 그림(fantasy_citymap) → GEAR_DIR/ycity_add/ui/igye.webp

SRC_DIR (사용자 제공, 저장소 밖): city_a.jpg·city_b.jpg(픽셀 아트 도심), ruined_crossroad.jpg(폐허 교차로), battlemap_town.jpg
(전장 마을), aerial_village.jpg(외곽 마을), fantasy_citymap.jpg(지도). 출처는 문서에.

grounds — 스타일이 다른 그림(픽셀 아트·그린 지도·사진 같은 렌더)을 한 픽셀 세계로 묶는다:
  1) 그림마다 '원작 픽셀' 크기로 줄인다(ZONES scale: 차 한 대가 15 px 안팎 = city_a·b 그대로; 박스 평균),
  2) 사진 같은 그림은 살짝 날을 세우고(UnsharpMask),
  3) 모든 땅이 같은 팔레트(city_a·b에서 뽑은 색 + 다른 셋의 색을 섞어 중앙 분할 96색, 디더 없음)로 — JPG 잡티도 여기서 빠진다,
  4) 잇기·거울·자르기(ZONES parts)로 사냥터 크기를 만든다(거울 이음이라 이음매가 맞닿는다),
  5) 게임에서는 원작 픽셀 하나를 화면 2 px로(매니페스트 yhunt px: 2, hunt.js가 최근접으로 키움) — 그래서 저장은 작은 그림(무손실 WebP).
  걷는 칸(TILE 48 = 원작 24 px): 색·밝기·결(가장자리 밀도)로 먼저 나누고(auto), tools/city_walk.json의 손 고침(사각형 'open'/'wall')을
  덮은 뒤, 시작 칸에서 이어진 칸만 남긴다(갇힌 섬은 벽). 가장자리 한 줄은 늘 벽(땅 끝·이음매가 닫힘).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

PX = 2          # 원작 픽셀 하나 = 화면 2 px
TILE = 48       # game.js TILE
ART_T = TILE // PX
CHUNK = 1024    # 세계 px (hunt.js chunk) = 원작 512 px

# ---- 땅 넷 (그림, 원작 픽셀 배율, 잇기)
# base: 그림 하나(배율 scale, 원본 px 자르기 crop) → 원작 24 px 칸에 맞게 자름. tile: 그 바탕을 거울로 잇는 꼴 [nx, ny, h0]
#   (tiled(): 이웃한 두 장은 서로의 거울). 넓은 땅(사용자 2026-11-28 "더 넓은 맵을 돌아다니며 사냥"): 외곽 2×2, 폐허 3×3, 전장 2×2
#   (왼쪽부터 거울), 도심 1×2(아래로 거울).
# 걷는 칸 손 고침(tools/city_walk.json)은 바탕의 칸 좌표로 쓰고 거울 쪽에도 그대로 비춘다(이음매는 거울이라 꼭 맞는다).
ZONES = {
    # 외곽 마을: 사진 같은 시골 마을을 0.7로, 그 왼쪽 거울과 나란히 (흙길이 가운데 개울 둔덕 없이 이어짐)
    'ct_outskirts': {'src': 'aerial_village.jpg', 'scale': 0.7, 'crop': None, 'tile': [2, 2, 0], 'photo': True},
    # 폐허 교차로: 사진 같은 교차로를 0.6으로, 2×2 거울 붙임(바둑판 거리)
    'ct_ruins': {'src': 'ruined_crossroad.jpg', 'scale': 0.6, 'crop': None, 'tile': [3, 3, 0], 'photo': True},
    # 전장 군부대: 그린 전투 지도를 0.7로, 왼쪽 가장자리(무너진 건물·주차장 건물)에서 거울
    'ct_front': {'src': 'battlemap_town.jpg', 'scale': 0.7, 'crop': None, 'tile': [2, 2, 1], 'photo': True},
    # 도심: 픽셀 아트 그대로(1.0) — city_a의 오른쪽 건물 줄을 잘라 내고, city_b를 거울로 돌려 그 큰길이 맞닿게(넓은 대로)
    'ct_downtown': {'parts': [('city_a.jpg', (0, 0, 565, 942), False, (0, 0)), ('city_b.jpg', (70, 0, 640, 942), True, (565, 0))],
                    'photo': False, 'tile': [1, 2, 0]},
}
PAL_N = 96


def fit(im):
    return im.crop((0, 0, im.width - im.width % ART_T, im.height - im.height % ART_T))


def base(src, zid):
    """바탕 그림(원작 픽셀, 칸에 맞춤)과 이어 붙인 모양의 칸 수 배율 (nx, ny)."""
    z = ZONES[zid]
    if 'parts' in z:  # 도심: 거울로 돌린 city_b를 잘라 city_a 옆에
        out = Image.new('RGB', (565 + 570, 942))
        for name, crop, mir, at in z['parts']:
            im = Image.open(os.path.join(src, name)).convert('RGB')
            if mir:
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            out.paste(im.crop(crop), at)
        return fit(out)
    im = Image.open(os.path.join(src, z['src'])).convert('RGB')
    if z['crop']:
        im = im.crop(z['crop'])
    im = im.resize((round(im.width * z['scale']), round(im.height * z['scale'])), Image.BOX)
    if z['photo']:
        im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=2))
    return fit(im)


def tiled(b, how, mirror_of=None):
    """바탕을 거울로 잇는다 (그림이든 칸 배열이든: mirror_of가 뒤집기). how = [nx, ny, h0]: 가로 nx·세로 ny 장, (i + h0)가 홀수면
    좌우, j가 홀수면 상하 거울 — 이웃한 두 장은 늘 서로의 거울이라 이음매가 꼭 맞는다. None = 바탕 그대로."""
    fl = mirror_of or (lambda x, d: x.transpose(Image.FLIP_LEFT_RIGHT if d == 'h' else Image.FLIP_TOP_BOTTOM))
    if how is None:
        return [(b, 0, 0)]
    nx, ny, h0 = how
    out = []
    for j in range(ny):
        for i in range(nx):
            x = b
            if (i + h0) % 2:
                x = fl(x, 'h')
            if j % 2:
                x = fl(x, 'v')
            out.append((x, i, j))
    return out


def compose(src, zid):
    b = base(src, zid)
    parts = tiled(b, ZONES[zid]['tile'])
    nx = max(p[1] for p in parts) + 1
    ny = max(p[2] for p in parts) + 1
    out = Image.new('RGB', (b.width * nx, b.height * ny))
    for im, i, j in parts:
        out.paste(im, (i * b.width, j * b.height))
    return out


def palette(src):
    """city_a·b(가중 2) + 다른 땅 셋을 섞은 그림에서 중앙 분할 PAL_N색."""
    tiles = []
    for zid in ZONES:
        im = compose(src, zid)
        im.thumbnail((400, 400), Image.BOX)
        tiles += [im] * (2 if zid == 'ct_downtown' else 1)
    w = sum(t.width for t in tiles)
    h = max(t.height for t in tiles)
    mosaic = Image.new('RGB', (w, h))
    x = 0
    for t in tiles:
        mosaic.paste(t, (x, 0))
        x += t.width
    return mosaic.quantize(PAL_N, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def quant(im, pal):
    return im.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')


# ---- 걷는 칸: 색·결로 먼저
def auto_walk(art, zid):
    a = np.asarray(art).astype(np.float32)
    g = a.mean(-1)
    mx, mn = a.max(-1), a.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1)
    ex = np.abs(np.diff(g, axis=1, append=g[:, -1:])) + np.abs(np.diff(g, axis=0, append=g[-1:, :]))
    H, W = art.height // ART_T, art.width // ART_T
    walk = np.zeros((H, W), bool)
    for ty in range(H):
        for tx in range(W):
            sl = (slice(ty * ART_T, ty * ART_T + ART_T), slice(tx * ART_T, tx * ART_T + ART_T))
            G, Sa, E = g[sl], sat[sl], ex[sl]
            r, gg, b = (a[sl][..., c].mean() for c in range(3))
            edge = (E > 40).mean()
            dark = (G < 45).mean()
            if zid == 'ct_downtown':
                # 길·보도·주차장: 회색(채도 낮음), 너무 어둡지 않고 결이 적음; 공원: 초록
                grey = (Sa < 0.16).mean()
                green = gg > r + 6 and gg > b
                walk[ty, tx] = (grey > 0.8 and dark < 0.15 and edge < 0.22 and 70 < G.mean() < 175) or (green and edge < 0.3 and dark < 0.2)
            elif zid == 'ct_front':
                grey = (Sa < 0.14).mean()
                grass = gg >= r - 2 and gg > b + 8 and edge < 0.25
                walk[ty, tx] = (grey > 0.75 and edge < 0.25 and dark < 0.12 and G.mean() > 95) or (grass and dark < 0.1)
            elif zid == 'ct_ruins':
                walk[ty, tx] = edge < 0.28 and dark < 0.25 and G.mean() > 70
            else:  # ct_outskirts: 흙길·마당 (밝은 갈색·회색), 나무 덩이(어둡고 결 많음)·지붕은 벽
                dirt = r > gg - 4 and r > b + 6 and G.mean() > 85
                walk[ty, tx] = dirt and edge < 0.3 and dark < 0.1
    return walk


def apply_fix(walk, fixes):
    for f in fixes:
        kind, x0, y0, x1, y1 = f
        walk[y0:y1 + 1, x0:x1 + 1] = kind == 'open'
    return walk


def keep_reachable(walk, start):
    H, W = walk.shape
    walk[0, :] = walk[-1, :] = False
    walk[:, 0] = walk[:, -1] = False
    seen = np.zeros_like(walk)
    if start is None:  # (손 고침 전: 가장 큰 덩이에서)
        from scipy import ndimage
        lab, n = ndimage.label(walk)
        if not n:
            return seen
        big = np.bincount(lab.ravel())[1:].argmax() + 1
        ys, xs = np.nonzero(lab == big)
        start = (int(xs[len(xs) // 2]), int(ys[len(ys) // 2]))
    sx, sy = start
    if not walk[sy, sx]:
        raise SystemExit(f'start {start} is a wall')
    q = [(sx, sy)]
    seen[sy, sx] = True
    while q:
        x, y = q.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H and walk[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((nx, ny))
    return seen


def camps(walk, n=10, r=3):
    """자리 잡기 좋은 곳(광장·주차장·교차로): 둘레 r칸이 가장 넓게 열린 칸들(서로 2r 넘게 떨어지게), 넓은 곳부터 n개.
    다른 작업의 영역 몬스터 무리(사냥터의 진지)가 쓸 수 있게 매니페스트 yhunt[id].camps = [[x, y, 열린 칸 수], …]."""
    from scipy import ndimage
    H, W = walk.shape
    k = np.ones((2 * r + 1, 2 * r + 1))
    score = ndimage.convolve(walk.astype(float), k, mode='constant') * walk
    out = []
    for idx in np.argsort(-score, axis=None):
        y, x = divmod(int(idx), W)
        if score[y, x] < (2 * r + 1) ** 2 * 0.6 or len(out) >= n:
            break
        if all(max(abs(x - a), abs(y - b)) > 2 * r for a, b, _ in out):
            out.append((x, y, int(score[y, x])))
    return [list(c) for c in out]


def overlay(art, walk, path, camp=()):
    big = art.resize((art.width * PX, art.height * PX), Image.NEAREST).convert('RGBA')
    ov = Image.new('RGBA', big.size)
    d = ImageDraw.Draw(ov)
    H, W = walk.shape
    for y in range(H):
        for x in range(W):
            if not walk[y, x]:
                d.rectangle((x * TILE, y * TILE, x * TILE + TILE - 1, y * TILE + TILE - 1), fill=(255, 0, 0, 90))
            d.rectangle((x * TILE, y * TILE, x * TILE + TILE - 1, y * TILE + TILE - 1), outline=(0, 0, 0, 40))
    for cx, cy, _ in camp:
        d.ellipse((cx * TILE - 30, cy * TILE - 30, cx * TILE + TILE + 30, cy * TILE + TILE + 30), outline=(0, 255, 255, 255), width=4)
    for x in range(0, W, 5):
        d.text((x * TILE + 2, 2), str(x), fill=(255, 255, 0, 255))
    for y in range(0, H, 5):
        d.text((2, y * TILE + 2), str(y), fill=(255, 255, 0, 255))
    big.alpha_composite(ov)
    big.convert('RGB').save(path, quality=85)


def gridpic(art, path):
    """손 고침용: 칸 선(5칸마다 굵게)과 번호만."""
    big = art.resize((art.width * PX, art.height * PX), Image.NEAREST).convert('RGBA')
    d = ImageDraw.Draw(big)
    W, H = art.width // ART_T, art.height // ART_T
    for x in range(W + 1):
        d.line((x * TILE, 0, x * TILE, big.height), fill=(255, 255, 0) if x % 5 == 0 else (0, 0, 0), width=2 if x % 5 == 0 else 1)
    for y in range(H + 1):
        d.line((0, y * TILE, big.width, y * TILE), fill=(255, 255, 0) if y % 5 == 0 else (0, 0, 0), width=2 if y % 5 == 0 else 1)
    for x in range(0, W, 5):
        for y in range(0, H, 5):
            d.rectangle((x * TILE + 2, y * TILE + 2, x * TILE + 40, y * TILE + 14), fill=(0, 0, 0))
            d.text((x * TILE + 4, y * TILE + 3), f'{x},{y}', fill=(255, 255, 0))
    big.convert('RGB').save(path, quality=88)


def grounds(src, gear, *argv):
    out = os.path.join(gear, 'ycity_add', 'yhunt')
    work = os.path.join(gear, 'ycity_add', 'work')
    os.makedirs(out, exist_ok=True)
    os.makedirs(work, exist_ok=True)
    pal = palette(src)
    pal.save(os.path.join(work, 'palette.png'))
    fixes = json.load(open(os.path.join(HERE, 'city_walk.json'), encoding='utf-8'))
    idx = {}
    for zid in ZONES:
        raw = compose(src, zid)
        art = quant(raw, pal)
        art.save(os.path.join(work, zid + '_art.png'))
        if '--cmp' in argv:
            raw.save(os.path.join(work, zid + '_raw.png'))
        fz = fixes.get(zid, {})
        # 손 고침은 바탕 그림의 칸 좌표로(base 'wall': 모두 벽에서 연 칸만), 그다음 거울 꼴대로 잇는다
        b = base(src, zid)
        bw = auto_walk(quant(b, pal), zid) if fz.get('base', 'auto') == 'auto' else np.full((b.height // ART_T, b.width // ART_T), fz['base'] == 'open')
        bw = apply_fix(bw, fz.get('fix', []))
        parts = tiled(bw, ZONES[zid]['tile'], lambda x, d: x[:, ::-1] if d == 'h' else x[::-1, :])
        walk = np.zeros((art.height // ART_T, art.width // ART_T), bool)
        for g, i, j in parts:
            walk[j * g.shape[0]:(j + 1) * g.shape[0], i * g.shape[1]:(i + 1) * g.shape[1]] = g
        if '--base' in argv:
            gridpic(quant(b, pal), os.path.join(work, zid + '_base.jpg'))
        start = fz.get('start')
        walk = keep_reachable(walk, start)
        if start is None:
            ys, xs = np.nonzero(walk)
            start = [int(xs[len(xs) // 2]), int(ys[len(ys) // 2])]
        cp = camps(walk)
        overlay(art, walk, os.path.join(work, zid + '_walk.jpg'), cp)
        gridpic(art, os.path.join(work, zid + '_grid.jpg'))
        H, W = walk.shape
        # 조각: 세계 CHUNK px = 원작 CHUNK/PX px
        # 저장은 바탕 하나(원작 픽셀, 손실 WebP q76): 게임이 거울 꼴(tile)대로 PX배 최근접으로 그린다(hunt.js arenaPieces)
        for n in os.listdir(out):
            if n.startswith(zid + '_'):
                os.remove(os.path.join(out, n))
        quant(b, pal).save(os.path.join(out, f'{zid}_base.webp'), 'WEBP', quality=76, method=6)
        idx[zid] = {'w': art.width * PX, 'h': art.height * PX, 'chunk': CHUNK, 'cols': W, 'rows': H, 'px': PX, 'ext': 'webp',
                    'base': [b.width, b.height], 'tile': ZONES[zid]['tile'], 'camps': cp,
                    'walk': [''.join('.' if walk[y, x] else '#' for x in range(W)) for y in range(H)], 'start': start}
        size = sum(os.path.getsize(os.path.join(out, n)) for n in os.listdir(out) if n.startswith(zid + '_'))
        print(zid, art.size, f'{W}x{H} tiles', f'open {walk.mean():.0%}', f'{size / 1024:.0f} KB')
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)


# ---- 현대 몬스터: 원작 아바타 서버(남자 몸)에 원작 아이템을 입혀(pi=a|b|…) 네 방향·동작을 받아 연 유닛 꼴 시트로.
# (cd 2 정면, 0 뒤, 3 왼쪽; mt 1 서기, 2 걷기, 3 공격, 6 줍기 — 쓰러짐으로 씀). 크기는 괴수의상 소환수와 같은 0.62배(game.js drawBeast).
# role: 다른 작업의 몬스터 역할(ranged·charger·flank·shield·summoner) 꼬리표 — data.js CITY_ROLES에 그대로.
COORDI = 'https://avatar.baram.nexon.com/Coordi/RenderAvatar/M'
CANVAS_FOOT = (167, 231)
UNIT_K = 0.62
UNITS = {
    'ct_punk': ('사이버펑크 선동꾼', ['사이버펑크의상(남)', '사이버펑크헤어(남)', '사이버펑크헤드셋', '사이버펑크메가폰'], 'summoner'),
    'ct_dj': ('방독면 DJ 총잡이', ['사이버디제잉의상(남)', '사이버디제잉헤어(남)', '사이버디제잉방독면', 'AK-47'], 'ranged'),
    'ct_space': ('2088 우주 대원', ['우주복2088의상(남)', '우주탐사대원헬멧', '우주레이저건'], 'ranged'),
    'ct_rider': ('블랙 라이더', ['블랙라이더수트(남)', '블랙라이더헬멧(남)', 'SG-870.v2'], 'charger'),
    'ct_vr': ('VR 격투가', ['VR수트(남)', 'VR헤드셋', 'VR장갑'], 'flank'),
    'ct_suit': ('정장 조직원', ['정장', '정장중절모', '릴렉스선글라스', 'M4A1.Aim'], 'ranged'),
    'ct_school': ('교복 불량배', ['명문교복(남)', '명문교복헌팅캡', '매드사이버건틀렛'], None),
    'ct_army': ('블루 특공 저격수', ['베이직블루군복', '베이직블루헬멧', 'TRG-21'], 'ranged'),
    'ct_shield': ('진압 방패병', ['베이직레드군복', '베이직블루헬멧', '매드사이버베리어', '매드사이버건틀렛'], 'shield'),
    'ct_captain': ('이계 분대장', ['우주복2088의상(남)', '우주탐사캡틴헬멧', '매드사이버날개', '매드사이버베리어', 'M4A1.Aim'], 'ranged'),
}
ROWS = [('walk_down', 2, 2), ('walk_up', 0, 2), ('walk_side', 3, 2), ('atk_down', 2, 3), ('atk_up', 0, 3), ('atk_side', 3, 3),
        ('idle_down', 2, 1), ('idle_up', 0, 1), ('idle_side', 3, 1), ('dead', 2, 6)]
MS = {'walk': 150, 'atk': 110, 'idle': 600, 'dead': 200}


def coordi_get(items, cd, mt, cache):
    import urllib.parse
    import urllib.request
    key = os.path.join(cache, '_'.join(it.encode('utf-8').hex()[:12] for it in items) + f'_{cd}_{mt}.gif')
    if not os.path.exists(key):
        q = f'?cd={cd}&mt={mt}&pi=' + '|'.join(urllib.parse.quote(x) for x in items)
        err = None
        for _ in range(3):
            try:
                data = urllib.request.urlopen(COORDI + q, timeout=40).read()
                break
            except Exception as e:  # noqa: BLE001
                err = e
        else:
            raise err
        open(key, 'wb').write(data)
    im = Image.open(key)
    out = []
    try:
        i = 0
        while True:
            im.seek(i)
            out.append(im.convert('RGBA').copy())
            i += 1
    except EOFError:
        pass
    return out


def shrink(im, k):
    """알파를 미리 곱해 박스로 줄이고 가장자리는 0/255 (sahyung_assets.half와 같은 규칙)."""
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3:4] / 255.0
    pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    ch = [np.asarray(Image.fromarray(pm[..., c]).resize((w, h), Image.BOX)) for c in range(4)]
    r = np.stack(ch, -1)
    A_ = r[..., 3:4]
    rgb = np.where(A_ > 0, r[..., :3] / np.maximum(A_, 1e-3) * 255.0, 0)
    alpha = np.where(A_[..., 0] >= 110, 255, 0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), alpha[..., None]], -1).astype(np.uint8), 'RGBA')


def bbox_of(ims):
    b = None
    for f in ims:
        bb = f.getchannel('A').getbbox()
        if bb:
            b = bb if b is None else (min(b[0], bb[0]), min(b[1], bb[1]), max(b[2], bb[2]), max(b[3], bb[3]))
    return b


def units(gear, *argv):
    root = os.path.join(gear, 'ycity_add')
    out, mon, cache = os.path.join(root, 'yunit'), os.path.join(root, 'mon'), os.path.join(root, 'work', 'coordi')
    for d in (out, mon, cache):
        os.makedirs(d, exist_ok=True)
    idx = {}
    for uid, (name, items, role) in UNITS.items():
        rows = {}
        for an, cd, mt in ROWS:
            fr = coordi_get(items, cd, mt, cache)
            if an.startswith('idle'):
                fr = fr[:2]
            if an == 'dead':
                fr = fr[-1:]  # 주저앉은 마지막 프레임 하나
            rows[an] = [shrink(f, UNIT_K) for f in fr]
        body = bbox_of(rows['walk_down'] + rows['walk_side'] + rows['walk_up'])
        allb = bbox_of([f for v in rows.values() for f in v])
        bw, bh = body[2] - body[0], body[3] - body[1]
        # 효과(메가폰 음파·VR 빛·날개)는 몸 상자 둘레 반까지만
        lim = (body[0] - bw // 2, body[1] - bh // 2, body[2] + bw // 2, body[3] + bh // 4)
        x0, y0 = max(allb[0], lim[0], 0), max(allb[1], lim[1], 0)
        x1, y1 = min(allb[2], lim[2]) + 1, min(allb[3], lim[3]) + 1
        cw, ch = x1 - x0, y1 - y0
        fx, fy = round(CANVAS_FOOT[0] * UNIT_K) - x0, round(CANVAS_FOOT[1] * UNIT_K) - y0
        cols = max(len(v) for v in rows.values())
        sheet = Image.new('RGBA', (cols * cw, len(rows) * ch))
        anims = {}
        for r, (an, fr) in enumerate(rows.items()):
            for c, f in enumerate(fr):
                sheet.paste(f.crop((x0, y0, x1, y1)), (c * cw, r * ch))
            anims[an] = {'row': r, 'n': len(fr), 'ms': MS[an.split('_')[0]]}
        sheet.save(os.path.join(out, uid + '.webp'), 'WEBP', lossless=True, method=6)
        pic = rows['idle_down'][0].crop(rows['idle_down'][0].getbbox())
        pic.save(os.path.join(mon, uid + '.png'), optimize=True)
        idx[uid] = {'cell': [cw, ch], 'foot': [fx, fy], 'anims': anims, 'cols': cols, 'name': name, 'ext': 'webp', 'role': role,
                    'foot_w': max(10, (body[2] - body[0]) // 2), 'w': pic.width, 'h': pic.height, 'items': items}
        print(uid, name, 'cell', cw, ch, os.path.getsize(os.path.join(out, uid + '.webp')) // 1024, 'KB')
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # 모아 보기
    tiles = [Image.open(os.path.join(out, u + '.webp')) for u in idx]
    W_ = sum(t.width for t in tiles[:5])
    H_ = max(t.height for t in tiles[:5]) + max(t.height for t in tiles[5:])
    sheet = Image.new('RGBA', (max(W_, sum(t.width for t in tiles[5:])), H_), (70, 75, 80, 255))
    x = y = 0
    for i, t in enumerate(tiles):
        if i == 5:
            x, y = 0, max(t.height for t in tiles[:5])
        sheet.alpha_composite(t, (x, y))
        x += t.width
    sheet.save(os.path.join(root, 'work', 'units_all.png'))


def icons(gear, refdir=None):
    """현대 무기·방어구의 원작 아이템 렌더를 연 아이콘 틀에 (fetch_icons.normalise) → ycity_add/gicon/<hex>.png + index.json."""
    import fetch_gear
    import fetch_icons
    import subprocess
    js = "import('./web/js/items.js').then(m => console.log(JSON.stringify(m.cityPictures())))"
    names = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, 'ycity_add', 'gicon')
    os.makedirs(out, exist_ok=True)
    ref = fetch_icons.reference(refdir or gear)
    idx = {}
    for n in names:
        print(n, fetch_gear.fetch(raw, n)[1])
        p = os.path.join(raw, n + '.png')
        if not os.path.exists(p):
            continue
        im = fetch_icons.normalise(Image.open(p).convert('RGBA'), ref)
        fn = n.encode('utf-8').hex() + '.png'
        im.save(os.path.join(out, fn), optimize=True)
        idx[n] = fn
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('icons', len(idx), '/', len(names))


GUNS = {'ak': 'AK-47', 'laser': '우주레이저건'}
CLASSES = ['warrior', 'rogue', 'mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper']


def worn(gear, src, *argv):
    """AK-47·우주레이저건을 연 영웅 손에 (tools/sinsu_worn.py 그대로, sahyung_assets.worn과 같은 길) → ycity_add/worn/."""
    import sinsu_worn
    work = os.path.join(gear, 'ycity_add', 'work')
    h2 = os.path.join(work, 'yhero2')
    os.makedirs(h2, exist_ok=True)
    man = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf-8'))
    json.dump(man['yhero2'], open(os.path.join(h2, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    for cls, H in man['yhero2'].items():
        for kind, vs in H['layers'].items():
            for v, meta in vs.items():
                d = os.path.join(h2, os.path.dirname(meta['file']))
                os.makedirs(d, exist_ok=True)
                p = os.path.join(h2, meta['file'])
                if not os.path.exists(p):
                    os.symlink(os.path.join(src, 'yhero2', meta['file']), p)
    cfg = os.path.join(work, 'city_worn.json')
    json.dump({f'ct_gun_{k}_{c}': {'item': n, 'mode': 'weapon', 'classes': [c]} for k, n in GUNS.items() for c in CLASSES},
              open(cfg, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    raw = os.path.join(gear, 'sinsu_worn', 'raw')
    os.makedirs(raw, exist_ok=True)
    wr = os.path.join(work, 'sinsu_worn')
    if not os.path.exists(wr):
        os.symlink(os.path.join(gear, 'sinsu_worn'), wr)
    sinsu_worn.fetch(work, cfg, *[a for a in argv if a == '--quick'])
    outd = os.path.join(work, 'built')
    sinsu_worn.build(work, cfg, outd)
    dst = os.path.join(gear, 'ycity_add', 'worn')
    os.makedirs(dst, exist_ok=True)
    idx = json.load(open(os.path.join(outd, 'index.json'), encoding='utf-8'))
    for cls, ps in idx.items():
        for piece, meta in ps.items():
            fn = os.path.basename(meta['file'])
            web = fn[:-4] + '.webp'
            Image.open(os.path.join(outd, fn)).save(os.path.join(dst, web), 'WEBP', lossless=True, method=6)
            meta['file'] = 'sinsu/' + web
    json.dump(idx, open(os.path.join(dst, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('worn layers', sum(len(v) for v in idx.values()))


def extras(src, gear):
    """바닥 무늬(지형을 끈 설정에서 쓰는 256 px 바닥: 각 땅의 걷는 곳 한 조각, 2배)와 지도 탭 그림(fantasy_citymap → 같은 팔레트, ui/igye.webp)."""
    root = os.path.join(gear, 'ycity_add')
    fl = os.path.join(root, 'floor_y')
    ui = os.path.join(root, 'ui')
    os.makedirs(fl, exist_ok=True)
    os.makedirs(ui, exist_ok=True)
    pal = Image.open(os.path.join(root, 'work', 'palette.png'))
    fixes = json.load(open(os.path.join(HERE, 'city_walk.json'), encoding='utf-8'))
    idx = json.load(open(os.path.join(root, 'yhunt', 'index.json'), encoding='utf-8'))
    for zid, m in idx.items():
        art = compose(src, zid)
        art = quant(art, pal)
        sx, sy = m['start']
        x0 = max(0, min(art.width - 128, sx * ART_T - 52))
        y0 = max(0, min(art.height - 128, sy * ART_T - 52))
        # (팔레트 PNG: APK 크기)
        art.crop((x0, y0, x0 + 128, y0 + 128)).resize((256, 256), Image.NEAREST).quantize(palette=pal, dither=Image.Dither.NONE).save(os.path.join(fl, f'y_{zid}.png'), optimize=True)
    im = Image.open(os.path.join(src, 'fantasy_citymap.jpg')).convert('RGB')
    im = im.resize((im.width // 2, im.height // 2), Image.BOX)
    im = im.filter(ImageFilter.UnsharpMask(radius=1, percent=60, threshold=2))
    im = im.quantize(64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    # (절반 크기로 저장: 지도 화면이 높이에 맞춰 키움 — game.js mapFit)
    im.save(os.path.join(ui, 'igye.webp'), 'WEBP', quality=80, method=6)
    print('floor', len(idx), 'map', im.size, os.path.getsize(os.path.join(ui, 'igye.webp')) // 1024, 'KB')

if __name__ == '__main__':
    {'grounds': grounds, 'units': units, 'icons': icons, 'worn': worn, 'extras': extras}[sys.argv[1]](*sys.argv[2:])
