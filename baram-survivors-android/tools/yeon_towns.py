#!/usr/bin/env python3
"""마을 늘리기 (2026-12-04, docs/9cha_rules.md "마을 셋"): 국내성 말고 두 마을을 바람의나라 연의 맵 그대로 — 부여성 장터와 그 가게들,
북방 한지 마을과 그 대장간·주막. tools/yeon_town.py가 국내성을 만든 것과 같은 방식(연의 32픽셀 칸과 걷는 칸, 연의 NPC 그림).

    yeon_towns.py DEC_DIR GEAR_DIR

DEC_DIR: 연 번들을 푼 곳(tools/yeon_dexor.py). 쓰는 곳: GEAR_DIR/ytown_add/ (repack_from_apk.py ytown_add가 assets/ytown에 넣고
매니페스트 ui.ytown의 areas·folk·towns에 합친다):
  <area>.png, mm_<area>.png      땅 그림(연의 칸)과 작은 지도
  <folk>.png                     마을 사람: 연 NPC 프리팹이 있으면 움직이는 시트(yeon_units.py), 없으면 연 NPC 한 장 그림;
                                 동네 짐승(삽사리·말·소)은 걷는 시트
  index.json                     {"areas": {area: {w, h, tile, cols, rows, walk, spawn, mm}}, "folk": {...},
                                  "towns": {town: {name, hub, spawn, spots, doors, exits, gates, lines}}}

보이는 것 = 맞는 것: 연의 맵은 나무·깃발·항아리 같은 물체를 따로 받는 묶음에 두는데 그 묶음이 없다. 그 물체가 섰던 칸은 연의 걷는 칸에서
막혀 있지만 그림에는 눈밭·흙바닥만 보인다(보이지 않는 벽). 그런 칸(둘레가 다 걷는 칸인 작은 막힌 덩이)은 연다. 장터의 깃발 자리는 대신
(장터의 깃발 자리도: 그 깃발 그림이 없으니 연다.)
"""
import json
import os
import subprocess
import sys

import UnityPy
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yeon_maps  # noqa: E402

T = 32
# area: (bundle, 연 map, crop in tiles (x0, y0, x1, y1) or None for what is drawn)
AREAS = {
    'buyeo': ('Maps.unity3d', 'kow_buyeo_01_00_market', (6, 6, 56, 62)),
    'buyeo_smithy': ('Maps_1201.unity3d', 'kow_buyeo_01_00_smithy', None),
    'buyeo_armor': ('Maps_1201.unity3d', 'kow_buyeo_01_00_armorshop', None),
    'buyeo_jumak': ('Maps_1201.unity3d', 'kow_buyeo_01_00_jumak1', None),
    'buyeo_dress': ('Maps_1201.unity3d', 'kow_buyeo_01_00_dressshop', None),
    'buyeo_shrine': ('Maps_1201.unity3d', 'kow_buyeo_01_00_sunghwangdang_left', None),
    'hanji': ('Maps_1010.unity3d', 'kow_map_coldland_town', (12, 6, 80, 60)),
    'hanji_smithy': ('Maps_1010.unity3d', 'kow_map_coldland_smithy', None),
    'hanji_jumak': ('Maps_1010.unity3d', 'kow_map_coldland_jumak', None),
}
MINIMAP = {'buyeo': ('Minimaps.unity3d', 'kow_buyeo_01_00_market_m'), 'hanji': ('Minimaps_1010.unity3d', 'kow_map_coldland_town_m')}

# The townsfolk: prefab (animated, yeon_units.py) or still (연's one NPC picture, Units/Characters/NPC/<still>.png).
FOLK = {
    'b_smith': {'prefab': 'Baram_Unit_305'}, 'b_armor': {'prefab': 'Baram_Unit_307'}, 'b_inn': {'prefab': 'Baram_Unit_302'},
    'b_dress': {'prefab': 'Baram_Unit_306'}, 'b_granny': {'prefab': 'Baram_Unit_308'}, 'b_butcher': {'prefab': 'Baram_Unit_310'},
    'b_peddler': {'still': 'baram_Unit_320'}, 'b_hair': {'still': 'baram_Unit_333'},
    'h_smith': {'still': 'baram_Unit_452'}, 'h_woman': {'still': 'baram_Unit_456'}, 'h_elder': {'still': 'baram_Unit_484'},
    'h_saba': {'still': 'baram_Unit_469'}, 'h_murji': {'still': 'baram_Unit_481'}, 'h_suraeon': {'still': 'baram_Unit_490'},
    'h_sahana': {'still': 'baram_Unit_463'}, 'h_spirit': {'still': 'baram_Unit_457'}, 'h_hairy': {'still': 'baram_Unit_458'},
    # 동네 짐승: 연의 삽사리(Monster_0005), 말(Monster_0007), 소(Monster_0009) — 걷는 시트
    'c_dog': {'prefab': 'Monster_0005'}, 'c_horse': {'prefab': 'Monster_0007'}, 'c_cow': {'prefab': 'Monster_0009'},
}

# Each town, in its 연 maps' own pixels (before the crop): where its people stand (role → area, x, y, folk, name), the doors
# from the hub into the houses, the ways out (gates: x, y, tab — the hunting-ground map it opens, or 'town:<id>' for the road
# to another town), the hero's start.
TOWNS = {
    'buyeo': {
        'name': '부여성', 'hub': 'buyeo', 'spawn': ('buyeo', 960, 1730),
        'spots': {
            'smith': ('buyeo_smithy', 400, 288, 'b_smith', '떡쇠'),
            'merchant': ('buyeo_armor', 384, 252, 'b_armor', '뭉치'),
            'inn': ('buyeo_jumak', 416, 424, 'b_inn', '연실이'),
            'coordi': ('buyeo_dress', 384, 320, 'b_dress', '예쁜이'),
            'codex': ('buyeo_shrine', 288, 300, 'b_granny', '성황당 할머니'),
            'clerk': ('buyeo', 1136, 1736, 'clerk', '알림판'),
            'guide': ('buyeo', 848, 1736, 'b_peddler', '장돌뱅이'),
            'hair': ('buyeo_jumak', 416, 276, 'b_hair', '소소'),
        },
        # (the market's stalls: each door on the floor in front of a stall's middle)
        'doors': [('buyeo', 560, 448, 'buyeo_smithy', '대장간'), ('buyeo', 1472, 448, 'buyeo_armor', '갑옷점'),
                  ('buyeo', 704, 1024, 'buyeo_dress', '포목상'), ('buyeo', 1312, 1024, 'buyeo_shrine', '성황당'),
                  ('buyeo', 704, 1568, 'buyeo_jumak', '주막')],
        'gates': [{'x': 960, 'y': 1850, 'tab': 'world_1', 'label': '남문', 'sub': '대륙 사냥터'},
                  {'x': 1104, 'y': 1310, 'tab': 'town:gungnae', 'label': '국내성 가는 길', 'sub': '마을'},
                  {'x': 816, 'y': 1310, 'tab': 'town:hanji', 'label': '북방 한지 마을', 'sub': '마을'}],
    },
    'hanji': {
        'name': '한지 마을', 'hub': 'hanji', 'spawn': ('hanji', 1554, 1790),
        'spots': {
            'smith': ('hanji_smithy', 400, 384, 'h_smith', '천금장인'),
            'inn': ('hanji_jumak', 768, 352, 'b_inn', '연실이'),
            'merchant': ('hanji', 1152, 1120, 'h_murji', '무르지야'),
            'war': ('hanji', 1728, 448, 'h_elder', '장로 바야스'),
            'clerk': ('hanji', 1664, 1792, 'clerk', '극지방 알림판'),
            'guide': ('hanji', 800, 1088, 'h_woman', '마을여인'),
            'codex': ('hanji', 2112, 1184, 'h_suraeon', '수라언'),
        },
        'doors': [('hanji', 1024, 784, 'hanji_jumak', '주막'), ('hanji', 1440, 576, 'hanji_smithy', '대장간')],
        'gates': [{'x': 1724, 'y': 1700, 'tab': 'skybelow', 'label': '눈길', 'sub': '하늘 아래 사냥터'},
                  {'x': 1554, 'y': 1700, 'tab': 'hell', 'label': '얼음 굴', 'sub': '지옥 사냥터'},
                  {'x': 1384, 'y': 1700, 'tab': 'town:buyeo', 'label': '부여성 가는 길', 'sub': '마을'}],
    },
}
# 연's own idle words of each, kept for the folk's chatter (Units_Npc IdleText); the 장돌뱅이's etc.
LINES = {
    'b_smith': ['이런 장비는 처음 보는군!', '좋은 장비는 날 더 기쁘게 하지!'],
    'b_armor': ['무기도 중요하지만 갑옷도 매우 중요하죠!', '갑옷 바꿀 때가 되신 것 같은데요?'],
    'b_inn': ['바쁜데 왜 자꾸 귀찮게 하고 그래.', '따끈한 국밥 한 그릇 말아 드시겠어요?'],
    'b_dress': ['강력한 갑옷이 준비되어있답니다', '저는 고급 비단으로만 갑옷을 만들고 있답니다'],
    'b_granny': ['다들 정직하고 올바르게 살아야 한다.', '착하고 착한 영혼은 깨끗하고 투명하지.'],
    'b_peddler': ['날마다 서는 장이 아니라네.'],
    'b_hair': ['오늘은 머리하기 딱 좋은 날이야!'],
}


def crop_area(dec, bundle, name, crop):
    data, _ = yeon_maps.load_map(os.path.join(dec, bundle), name)
    W, H = data['width'], data['height']
    full = yeon_maps.render(os.path.join(dec, bundle), name)
    if crop is None:
        b = full.getchannel('A').getbbox()
        crop = (b[0] // T, b[1] // T, -(-b[2] // T), -(-b[3] // T))
    x0, y0, x1, y1 = crop
    img = full.crop((x0 * T, y0 * T, x1 * T, y1 * T))
    bg = Image.new('RGBA', img.size, (0, 0, 0, 255))
    img = Image.alpha_composite(bg, img).convert('RGB')
    mv = data['movables']
    walk = [[bool(mv[y * W + x]) for x in range(x0, x1)] for y in range(y0, y1)]
    objs = [(m['name'], m['x'] - x0 * T, m['y'] - y0 * T) for m in data['mapObjects']]
    return img, walk, (x0 * T, y0 * T), objs


def open_ghosts(walk, keep):
    """The blocked tiles of an object 연 draws from a pack we do not have: small blocked lumps (at most 3 tiles) every side
    of which is open ground. (keep: tiles to leave blocked — a prop is drawn on them here.)"""
    R, C = len(walk), len(walk[0])
    seen = [[False] * C for _ in range(R)]
    opened = 0
    for y in range(R):
        for x in range(C):
            if walk[y][x] or seen[y][x]:
                continue
            comp, q, ok = [], [(x, y)], True
            seen[y][x] = True
            while q:
                cx, cy = q.pop()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if not (0 <= nx < C and 0 <= ny < R):
                        ok = False
                        continue
                    if not walk[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        q.append((nx, ny))
                if len(comp) > 3:
                    ok = False
            if ok and len(comp) <= 3 and not any(c in keep for c in comp):
                for cx, cy in comp:
                    walk[cy][cx] = True
                    opened += 1
    return opened


def reach(walk, start):
    R, C = len(walk), len(walk[0])
    sx, sy = start
    seen = [[False] * C for _ in range(R)]
    seen[sy][sx] = True
    q = [(sx, sy)]
    while q:
        x, y = q.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < C and 0 <= ny < R and walk[ny][nx] and not seen[ny][nx]:
                seen[ny][nx] = True
                q.append((nx, ny))
    return seen


def main():
    dec, gear = sys.argv[1:3]
    out = os.path.join(gear, 'ytown_add')
    os.makedirs(out, exist_ok=True)
    areas, shift, walks, objs_of = {}, {}, {}, {}
    for key, (bundle, name, crop) in AREAS.items():
        img, walk, off, objs = crop_area(dec, bundle, name, crop)
        img.save(os.path.join(out, key + '.png'), optimize=True)
        shift[key], walks[key], objs_of[key] = off, walk, objs
        areas[key] = {'w': img.width, 'h': img.height, 'tile': T, 'cols': len(walk[0]), 'rows': len(walk)}
    at = lambda a, x, y: [x - shift[a][0], y - shift[a][1]]

    towns = {}
    for tid, t in TOWNS.items():
        hub = t['hub']
        n = open_ghosts(walks[hub], set())
        print(f'{tid}: opened {n} tiles under objects not drawn')
        exits = {}
        for d in t['doors']:
            room = d[3]
            warps = [(x, y) for nm, x, y in objs_of[room] if nm.startswith('@WARP')]
            x, y = max(warps, key=lambda w: w[1])
            exits[room] = {'x': x + 16, 'y': y + 8}
        sp = t['spawn']
        towns[tid] = {
            'name': t['name'], 'hub': hub, 'spawn': at(*sp),
            'spots': {r: {'area': a, 'x': at(a, x, y)[0], 'y': at(a, x, y)[1], 'look': lk, 'name': nm}
                      for r, (a, x, y, lk, nm) in t['spots'].items()},
            'doors': [{'area': a, 'x': at(a, x, y)[0], 'y': at(a, x, y)[1], 'to': to, 'label': lb} for a, x, y, to, lb in t['doors']],
            'exits': exits,
            'gates': [{**g, 'x': at(hub, g['x'], g['y'])[0], 'y': at(hub, g['x'], g['y'])[1]} for g in t['gates']],
        }
        # every spot, door and gate reachable from the start (보이는 것 = 맞는 것: nothing stands in a wall)
        for a in {hub} | {d[3] for d in t['doors']}:
            if a == hub:
                st = towns[tid]['spawn']
            else:
                st = [towns[tid]['exits'][a]['x'], towns[tid]['exits'][a]['y'] - 40]
            sx, sy = int(st[0] // T), int(st[1] // T)
            if not walks[a][sy][sx]:
                raise SystemExit(f'{tid}/{a}: start {st} is a wall')
            R = reach(walks[a], (sx, sy))
            pts = [(s['x'], s['y'] + 30, 'spot ' + r) for r, s in towns[tid]['spots'].items() if s['area'] == a]
            pts += [(d['x'], d['y'], 'door ' + d['to']) for d in towns[tid]['doors'] if d['area'] == a]
            pts += [(g['x'], g['y'], 'gate ' + g['label']) for g in towns[tid]['gates']] if a == hub else []
            for px, py, what in pts:
                tx, ty = int(px // T), int(py // T)
                ok = any(R[yy][xx] for yy in range(max(0, ty - 1), min(len(R), ty + 2)) for xx in range(max(0, tx - 1), min(len(R[0]), tx + 2)))
                if not ok:
                    print(f'  WARN {tid}/{a}: {what} at {px},{py} not reachable')
        areas[hub]['spawn'] = towns[tid]['spawn']
    for key in areas:
        areas[key]['walk'] = [''.join('.' if c else '#' for c in row) for row in walks[key]]
        areas[key].setdefault('spawn', [areas[key]['w'] // 2, areas[key]['h'] // 2])

    # folk
    units = os.path.join(dec, 'Units.unity3d')
    anim = {k: {'prefab': v['prefab'], 'name': k} for k, v in FOLK.items() if 'prefab' in v}
    match = os.path.join(out, 'folk_match.json')
    json.dump(anim, open(match, 'w', encoding='utf-8'), ensure_ascii=False)
    subprocess.run([sys.executable, '-I', os.path.join(HERE, 'yeon_units.py'), units, match, out], check=True, stdout=subprocess.DEVNULL)
    sheets = json.load(open(os.path.join(out, 'index.json'), encoding='utf-8'))
    os.remove(match)
    os.remove(os.path.join(out, 'index.json'))
    folk = {}
    for role, s in sheets.items():
        cw, ch = s['cell']
        if role.startswith('c_'):
            # 동네 짐승: every row, as yunit sheets are (walk/idle by facing)
            folk[role] = {'cell': s['cell'], 'foot': s['foot'], 'anims': s['anims']}
            continue
        a = s['anims'].get('idle_down') or next(iter(s['anims'].values()))
        sheet = Image.open(os.path.join(out, role + '.png'))
        box = sheet.crop((0, a['row'] * ch, cw, (a['row'] + 1) * ch)).getchannel('A').getbbox()
        foot = [cw // 2, box[3] - 1] if box else s['foot']
        # only the idle row is kept (the rest of the sheet is never drawn in town)
        sheet.crop((0, a['row'] * ch, sheet.width, (a['row'] + 1) * ch)).save(os.path.join(out, role + '.png'), optimize=True)
        folk[role] = {'cell': s['cell'], 'foot': foot, 'row': 0, 'n': a['n'], 'ms': a['ms']}
    want = {v['still'].lower(): k for k, v in FOLK.items() if 'still' in v}
    for o in UnityPy.load(units).objects:
        if o.type.name != 'Texture2D':
            continue
        n = o.peek_name().lower()
        if n in want and want[n] not in folk:
            im = o.read().image.convert('RGBA')
            im = im.crop(im.getbbox())
            im.save(os.path.join(out, want[n] + '.png'))
            folk[want[n]] = {'cell': list(im.size), 'foot': [im.width // 2, im.height - 2], 'row': 0, 'n': 1, 'ms': 1000}
    missing = set(FOLK) - set(folk)
    if missing:
        print('WARN folk missing', sorted(missing))

    # minimaps: 연's own where there is one, else the area drawn small; at most 180 px across
    for key in areas:
        mm = None
        if key in MINIMAP:
            b, nm = MINIMAP[key]
            p = os.path.join(dec, b)
            if os.path.isfile(p):
                for o in UnityPy.load(p).objects:
                    if o.type.name == 'Texture2D' and o.peek_name() == nm:
                        full = o.read().image.convert('RGB')
                        data, _ = yeon_maps.load_map(os.path.join(dec, AREAS[key][0]), AREAS[key][1])
                        k = full.width / (data['width'] * T)
                        ox, oy = shift[key]
                        mm = full.crop((round(ox * k), round(oy * k), round((ox + areas[key]['w']) * k), round((oy + areas[key]['h']) * k)))
        if mm is None:
            mm = Image.open(os.path.join(out, key + '.png'))
        z = 180 / max(mm.size)
        mm = mm.resize((round(mm.width * z), round(mm.height * z)), Image.LANCZOS)
        mm.save(os.path.join(out, 'mm_' + key + '.png'))
        areas[key]['mm'] = [mm.width, mm.height]

    for tid in towns:
        towns[tid]['lines'] = {k: v for k, v in LINES.items()}
    index = {'areas': areas, 'folk': folk, 'towns': towns}
    json.dump(index, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('areas', {k: (v['w'], v['h']) for k, v in areas.items()}, 'folk', sorted(folk))


if __name__ == '__main__':
    main()
