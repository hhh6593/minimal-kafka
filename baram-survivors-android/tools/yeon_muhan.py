#!/usr/bin/env python3
"""무한장 (2026-12-06, 사용자 "무한장 컨셉으로 가고 맵의 구조도 맞춰줘"): 바람의나라 연의 국내성 무한장 그대로 — 마을의 무한장 건물,
들어가면 무한장 로비(연의 chip_kow_guknesung_infinite1 '무한장': 북쪽 벽에 방 넷의 문, 동쪽에 소무한장 문, 남쪽이 마을로 나가는 길),
로비 북쪽 가운데 문으로 싸움방 중앙무한장(chip_kow_guknesung_infinite6, tools/yeon_war.py 'muhan_mid').

    yeon_muhan.py DEC_DIR GEAR_DIR

DEC_DIR: 연 번들을 푼 곳(tools/yeon_dexor.py). 쓰는 곳 GEAR_DIR/ymuhan_add/ (repack_from_apk.py ymuhan_add가 합친다):
  ytown/muhan_hall.png, ytown/mm_muhan_hall.png   로비 땅 그림과 작은 지도 (연의 32픽셀 칸)
  ytown/muhan_bld.png                             마을에 서는 무한장 건물 (연의 꿈 속의 국내성 맵, 무한장 자리 @WARP_2025의 집:
                                                  붉은 기와 지붕, 문과 돌계단; 담장과 마당 땅은 빼고 집과 나무만)
  ytown/g_mudu.png, g_mucheon.png, g_keyman.png   무두(Unit_334: 연 표의 그림 NPC_336, 창 든 무사), 무천(무한장 관리자 100014,
                                                  그림이 빌드에 없어 연의 앉은 NPC baram_Unit_334), 열쇠교환상(335)
  ywar/muhan_mid_*.png + ywar/index.json          싸움방 (python3 yeon_war.py DEC_DIR GEAR_DIR/ymuhan_add --only=muhan_mid)
  index.json   {"areas": {"muhan_hall": {...walk...}}, "folk": {...}, "muhan": {"hall": {...}, "bld": {...}}}

보이는 것 = 맞는 것: 로비의 걷는 칸은 연의 것, 빌드에 없는 물체(사신수 석상 넷)가 섰던 작은 막힌 덩이는 연다(yeon_towns.open_ghosts).
건물의 막힌 칸은 그린 그대로: 지붕 두 줄과 벽 네 줄, 왼쪽 나무 밑동.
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
import yeon_towns  # noqa: E402

T = 32
HALL = ('Maps_1001.unity3d', 'chip_kow_guknesung_infinite1', (6, 6, 28, 28))
ROOM = ('Maps_1001.unity3d', 'chip_kow_guknesung_infinite6')
# The lobby's doors (연's @WARP in the hall, tiles): its own way back to town, and the rooms'. 'room' leads to a fight room the
# game has (war.js MUHAN_ROOMS); the others are 연's rooms the game does not open (their doors drawn, shut).
HALL_DOORS = {'out': (16, 27), 'muhan_mid': (16, 8), 'bu': (10, 8), 'clan': (19, 8), 'ready': (22, 8), 'so': (27, 11)}
HALL_DOOR_NAMES = {'muhan_mid': '중앙무한장', 'bu': '부무한장', 'clan': '문파대결장', 'ready': '무한장 준비실', 'so': '소무한장'}
# 연's people of the hall (NPC_<id> in the map, tiles): 무천 the hall's keeper, 열쇠교환상; 무두 stands by the hall's own door.
HALL_FOLK = {'mucheon': ((18, 20), 'g_mucheon', '무천'), 'keyman': ((14, 13), 'g_keyman', '열쇠교환상')}
FOLK_STILL = {'g_mudu': 'baram_unit_336', 'g_mucheon': 'baram_unit_334', 'g_keyman': 'baram_unit_335'}
# The building, out of the event map (kow_map_kucknaesung_event) at 연's 무한장 (kow_map_kucknaesung @WARP_2025 197,49 = event
# 191,54): its tiles x0..x1, y0..y1 (exclusive), layers by row (the compound's back wall and its coping left out), the doorway's floor.
BLD = {'src': ('Maps.unity3d', 'kow_map_kucknaesung_event'), 'box': (185, 49, 199, 57), 'l1from': 51, 'l2from': 49,
       'floor': (191, 53, 193, 54),
       # blocked (event tiles): the roof (49~50), the walls (51~54), the left tree's foot
       'block': [(186, 49, 197, 50), (187, 51, 196, 54), (186, 51, 186, 51)],
       'door': (191.5, 55)}  # the step in front of the doorway (its two tiles' middle)


def still(units, want, out):
    got = {}
    for o in UnityPy.load(units).objects:
        if o.type.name != 'Texture2D':
            continue
        n = o.peek_name().lower()
        for k, v in want.items():
            if v == n and k not in got:
                im = o.read().image.convert('RGBA')
                im = im.crop(im.getbbox())
                im.save(os.path.join(out, k + '.png'))
                got[k] = {'cell': list(im.size), 'foot': [im.width // 2, im.height - 2], 'row': 0, 'n': 1, 'ms': 1000}
    return got


def building(dec, out):
    (bundle, name), (x0, y0, x1, y1) = BLD['src'], BLD['box']
    d, atlas = yeon_maps.load_map(os.path.join(dec, bundle), name)
    W = d['width']
    img = Image.new('RGBA', ((x1 - x0) * T, (y1 - y0) * T))
    fx0, fy0, fx1, fy1 = BLD['floor']
    for L in range(5):
        for y in range(y0, y1):
            for x in range(x0, x1):
                if L == 0 and not (fx0 <= x <= fx1 and fy0 <= y <= fy1):
                    continue
                if (L == 1 and y < BLD['l1from']) or (L == 2 and y < BLD['l2from']):
                    continue
                t = d['tileLayers'][L]['tiles'][y * W + x]['aioTileID']
                if t >= 0:
                    img.alpha_composite(yeon_maps.tile(atlas, t), ((x - x0) * T, (y - y0) * T))
    img.save(os.path.join(out, 'ytown', 'muhan_bld.png'), optimize=True)
    rows = [['.'] * (x1 - x0) for _ in range(y1 - y0)]
    for bx0, by0, bx1, by1 in BLD['block']:
        for y in range(by0, by1 + 1):
            for x in range(bx0, bx1 + 1):
                rows[y - y0][x - x0] = '#'
    dx, dy = BLD['door']
    # foot: the bottom of the walls (what stands below is in front of the house, above it behind)
    return {'w': img.width, 'h': img.height, 'tile': T, 'block': [''.join(r) for r in rows],
            'door': [round((dx - x0 + 0.5) * T), round((dy - y0) * T + T // 2 + 4)], 'foot': (55 - y0) * T}


def main():
    dec, gear = sys.argv[1:3]
    out = os.path.join(gear, 'ymuhan_add')
    os.makedirs(os.path.join(out, 'ytown'), exist_ok=True)
    bundle, name, crop = HALL
    img, walk, off, objs = yeon_towns.crop_area(dec, bundle, name, crop)
    n = yeon_towns.open_ghosts(walk, set())
    print(f'muhan_hall: opened {n} tiles under objects not drawn')
    ox, oy = crop[0], crop[1]
    at = lambda tx, ty: [(tx - ox) * T + T // 2, (ty - oy) * T + T // 2]
    # the doors: on the open tile below a north door (its swirl on the floor in front of it), the way out on its own tile
    doors = {}
    for k, (tx, ty) in HALL_DOORS.items():
        x, y = at(tx, ty)
        if k in ('out',):
            doors[k] = {'x': x + T // 2, 'y': y}
        elif k == 'so':
            doors[k] = {'x': x - T, 'y': y + 8, 'name': HALL_DOOR_NAMES[k], 'shut': True}
        else:
            for kk in range(1, 5):
                if walk[ty - oy + kk][tx - ox]:
                    break
            doors[k] = {'x': x + (T // 2 if k == 'muhan_mid' else 0), 'y': (ty - oy + kk) * T + T // 2 + 4, 'name': HALL_DOOR_NAMES[k], 'shut': k != 'muhan_mid'}
    folk_spots = {k: {'x': at(*p)[0], 'y': at(*p)[1] + T // 2 - 4, 'look': lk, 'name': nm} for k, (p, lk, nm) in HALL_FOLK.items()}
    img.save(os.path.join(out, 'ytown', 'muhan_hall.png'), optimize=True)
    z = 180 / max(img.size)
    img.resize((round(img.width * z), round(img.height * z)), Image.LANCZOS).save(os.path.join(out, 'ytown', 'mm_muhan_hall.png'))
    area = {'w': img.width, 'h': img.height, 'tile': T, 'cols': len(walk[0]), 'rows': len(walk),
            'walk': [''.join('.' if c else '#' for c in row) for row in walk],
            'spawn': [doors['out']['x'], doors['out']['y'] - 48], 'mm': [round(img.width * z), round(img.height * z)]}
    for k, d in list(doors.items()) + [(k, s) for k, s in folk_spots.items()]:
        tx, ty = int(d['x'] // T), int((d['y'] + (24 if k in folk_spots else 0)) // T)
        ok = any(walk[yy][xx] for yy in range(max(0, ty - 1), min(len(walk), ty + 2)) for xx in range(max(0, tx - 1), min(len(walk[0]), tx + 2)))
        if not ok:
            print('  WARN', k, 'not by open ground', d)
    folk = still(os.path.join(dec, 'Units.unity3d'), FOLK_STILL, os.path.join(out, 'ytown'))
    bld = building(dec, out)
    index = {'areas': {'muhan_hall': area}, 'folk': folk, 'muhan': {'hall': {'doors': doors, 'folk': folk_spots}, 'bld': bld}}
    json.dump(index, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    # the fight room: yeon_war.py's own cut (its 48-pixel walk grid)
    subprocess.run([sys.executable, '-I', os.path.join(HERE, 'yeon_war.py'), dec, out, '--only=muhan_mid'], check=True)
    print('hall', img.size, 'doors', doors, 'folk', sorted(folk), 'bld', bld['w'], bld['h'])


if __name__ == '__main__':
    main()
