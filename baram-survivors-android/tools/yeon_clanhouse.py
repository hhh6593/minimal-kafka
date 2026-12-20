#!/usr/bin/env python3
"""문파 집 (2026-12-16, 사용자 "문파는 컨텐츠는 있지만 문파 장소가 없다"): 바람의나라 연의 국내성 문파 집 맵 그대로 (Maps_6401
kow_clanhouse_kucknaesung: 남쪽 돌길로 들어서면 흙마당, 붉은 융단 십자 단상의 큰 마당, 연못과 연꽃 뜰, 북쪽 계단 위 본당과 양옆 전각).
청운 문파의 터로 쓴다 (web/js/guildhall.js). 국내성 남쪽 수로 사이 초가 집의 왼쪽 문으로 들어간다.

    yeon_clanhouse.py DEC_DIR OUT_DIR

DEC_DIR: 연 번들을 푼 곳(tools/yeon_dexor.py). 쓰는 곳 OUT_DIR/ytown/:
  clan_gn_<cx>_<cy>.png     땅 그림 (연의 32픽셀 칸, 1024 조각: 국내성처럼 화면 곁 조각만 그린다)
  mm_clan_gn.png            작은 지도 (연의 Minimaps_6401 kow_clanhouse_kucknaesung_m, 자른 만큼)
  gh_master.png, gh_elder.png, gh_keeper.png, gh_board.png   문주, 장로, 창고지기, 문파 게시판 (연 NPC 한 장 그림)
  clan_gn_obj.png           키 큰 물체(나무, 대문, 전각, 담장 머리)를 한 장에 모은 것: 땅에 굽지 않고 사람들 사이에 발치 순서로 그린다
  OUT_DIR/clan_gn.json      {"areas": {"clan_gn": {...walk...}}, "folk": {...}}  (tools/merge_guild.py가 매니페스트 ui.ytown에 합친다)

맵의 물체(연은 Units 묶음의 kow_obj_*: 문파 깃발, 석등, 화로, 나무, 담장 조각)는 첫 그림을 땅에 그려 넣는다. 그 칸은 연의 걷는
칸에서 막혀 있으니 보이는 것 = 맞는 것. 날아다니는 나비(kow_obj_butterfly*)와 NPC 자리는 그리지 않는다.
"""
import json
import os
import sys

import UnityPy
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yeon_maps  # noqa: E402
import yeon_towns  # noqa: E402

T = 32
AREA = 'clan_gn'
SRC = ('Maps_6401.unity3d', 'kow_clanhouse_kucknaesung')
MM = ('Minimaps_6401.unity3d', 'kow_clanhouse_kucknaesung_m')
CROP = None  # (tiles x0, y0, x1, y1) or None: the map's lit part, found from its walk grid
CHUNK = 1024
SKIP = ('kow_obj_butterfly', 'NPC_', '@')
OVER_H = 64
# 문파 사람 (연 Units 한 장 그림, 마을·본진이 안 쓰는 것): 문주는 관 쓰고 지팡이 든 노사(587), 장로는 푸른 두루마기의 노인(802),
# 창고지기는 단지와 보따리를 벌여 놓고 앉은 상인(593), 출전 사범은 칼 찬 애꾸 무사(601), 문파 게시판은 기와 지붕 얹은 방(350)
FOLK = {'gh_master': 'baram_Unit_587', 'gh_elder': 'baram_Unit_802', 'gh_keeper': 'baram_Unit_593', 'gh_drill': 'baram_Unit_601',
        'gh_board': 'baram_Unit_350'}


def objects(units):
    """{name: (image of its first frame, pivot x, pivot y as fractions; y from the bottom)} of every kow_obj_* / Brazier in Units."""
    env = UnityPy.load(units)
    tex, meta = {}, {}
    for o in env.objects:
        n = o.peek_name() or ''
        if not (n.startswith('kow_obj_') or n.startswith('Brazier')):
            continue
        if o.type.name == 'Texture2D':
            tex[n] = o
        elif o.type.name == 'TextAsset':
            meta[n] = o
    return tex, meta


def first_frame(tex, meta, name):
    if name not in tex or name not in meta:
        return None
    s = meta[name].read().m_Script
    if isinstance(s, bytes):
        s = s.decode('utf-8', 'replace')
    m = json.loads(s)
    shot = m['actions'][0]['shots'][0]
    im = tex[name].read().image.convert('RGBA')
    x, y, w, h = (int(float(shot[k])) for k in ('x', 'y', 'width', 'height'))
    # (Unity's rect: y from the bottom of the texture)
    top = im.height - y - h
    fr = im.crop((x, top, x + w, top + h))
    return fr, float(shot['pivotX']), float(shot['pivotY'])


def main():
    dec, out = sys.argv[1:3]
    os.makedirs(os.path.join(out, 'ytown'), exist_ok=True)
    bundle = os.path.join(dec, SRC[0])
    data, _ = yeon_maps.load_map(bundle, SRC[1])
    W, H = data['width'], data['height']
    full = yeon_maps.render(bundle, SRC[1])
    tex, meta = objects(os.path.join(dec, 'Units.unity3d'))
    drawn, missing = 0, set()
    over, frames = [], {}
    # objects drawn from the back (top) row to the front, each standing on its tile's bottom middle. A tall one (OVER_H px and up:
    # trees, the gate, the pavilions, the walls' coping) is not drawn into the ground but kept apart, to stand among the people
    # by its foot (in front of one behind it, behind one in front of it).
    for mo in sorted(data['mapObjects'], key=lambda m: (m['y'], m['x'])):
        name = mo['name'].replace('.txt', '')
        if name.startswith(SKIP):
            continue
        f = first_frame(tex, meta, name)
        if not f:
            missing.add(name)
            continue
        fr, px, py = f
        # (연's map tool keeps an object's x at its picture's left edge; its y on the tile's foot, the pivot's height above it)
        ay = mo['y'] + T
        at = (int(mo['x']), int(round(ay - (1 - py) * fr.height)))
        if fr.height >= OVER_H and fr.getbbox():
            frames.setdefault(name, fr)
            over.append((name, at[0], at[1], ay))
        else:
            full.alpha_composite(fr, at)
        drawn += 1
    print('objects drawn', drawn, 'missing', sorted(missing))
    mv = data['movables']
    walk = [[bool(mv[y * W + x]) for x in range(W)] for y in range(H)]
    x0, y0, x1, y1 = CROP or (0, 0, W, H)
    if CROP is None:
        xs = [x for y in range(H) for x in range(W) if walk[y][x]]
        ys = [y for y in range(H) for x in range(W) if walk[y][x]]
        x0, x1 = max(0, min(xs) - 2), min(W, max(xs) + 3)
        y0, y1 = max(0, min(ys) - 3), min(H, max(ys) + 1)
    img = full.crop((x0 * T, y0 * T, x1 * T, y1 * T))
    bg = Image.new('RGBA', img.size, (0, 0, 0, 255))
    img = Image.alpha_composite(bg, img).convert('RGB')
    walk = [row[x0:x1] for row in walk[y0:y1]]
    n = yeon_towns.open_ghosts(walk, set())
    print(f'{AREA}: crop {x0, y0, x1, y1} -> {img.size}, opened {n} tiles under objects not drawn')
    for cy in range(0, img.height, CHUNK):
        for cx in range(0, img.width, CHUNK):
            img.crop((cx, cy, min(img.width, cx + CHUNK), min(img.height, cy + CHUNK))).save(
                os.path.join(out, 'ytown', f'{AREA}_{cx // CHUNK}_{cy // CHUNK}.png'), optimize=True)
    # the tall objects: one sheet (shelves), each placed in the cropped map's pixels with its foot's y
    names = sorted(frames, key=lambda n: -frames[n].height)
    SW, rects, x, y, rowh = 1024, {}, 0, 0, 0
    for n in names:
        w, h = frames[n].size
        if x + w > SW:
            x, y, rowh = 0, y + rowh, 0
        rects[n] = [x, y, w, h]
        x += w
        rowh = max(rowh, h)
    sheet = Image.new('RGBA', (SW, y + rowh), (0, 0, 0, 0))
    for n in names:
        sheet.paste(frames[n], tuple(rects[n][:2]))
    sheet.save(os.path.join(out, 'ytown', f'{AREA}_obj.png'), optimize=True)
    objs = [[names.index(n), ox - x0 * T, oy - y0 * T, foot - y0 * T] for n, ox, oy, foot in over
            if ox + frames[n].width > x0 * T and ox < x1 * T and oy < y1 * T and foot > y0 * T]
    # the way in: the bottom row's open run (the stone road) — its middle, two tiles up
    R = len(walk)
    row = next(r for r in range(R - 1, -1, -1) if any(walk[r]))
    cols = [c for c, v in enumerate(walk[row]) if v]
    spawn = [(cols[0] + cols[-1] + 1) * T // 2, (row - 2) * T + T - 4]
    area = {'w': img.width, 'h': img.height, 'tile': T, 'cols': len(walk[0]), 'rows': R, 'chunk': CHUNK,
            'walk': [''.join('.' if c else '#' for c in r) for r in walk], 'spawn': spawn,
            'exit': {'x': (cols[0] + cols[-1] + 1) * T // 2, 'y': row * T + T // 2 + 4}, 'crop': [x0, y0, x1, y1],
            'obj': {'sheet': f'{AREA}_obj.png', 'rects': [rects[n] for n in names], 'at': objs}}
    # minimap: 연's own, cut as the map was
    mm = None
    p = os.path.join(dec, MM[0])
    if os.path.isfile(p):
        for o in UnityPy.load(p).objects:
            if o.type.name == 'Texture2D' and o.peek_name() == MM[1]:
                fm = o.read().image.convert('RGB')
                k = fm.width / (W * T)
                mm = fm.crop((round(x0 * T * k), round(y0 * T * k), round(x1 * T * k), round(y1 * T * k)))
    if mm is None:
        mm = img
    z = 180 / max(mm.size)
    mm = mm.resize((round(mm.width * z), round(mm.height * z)), Image.LANCZOS)
    mm.save(os.path.join(out, 'ytown', f'mm_{AREA}.png'))
    area['mm'] = [mm.width, mm.height]
    # folk: 연's NPC stills
    folk = {}
    want = {v.lower(): k for k, v in FOLK.items()}
    for o in UnityPy.load(os.path.join(dec, 'Units.unity3d')).objects:
        if o.type.name != 'Texture2D':
            continue
        nm = o.peek_name().lower()
        if nm in want and want[nm] not in folk:
            im = o.read().image.convert('RGBA')
            im = im.crop(im.getbbox())
            im.save(os.path.join(out, 'ytown', want[nm] + '.png'), optimize=True)
            folk[want[nm]] = {'cell': list(im.size), 'foot': [im.width // 2, im.height - 2], 'row': 0, 'n': 1, 'ms': 1000}
    if set(FOLK) - set(folk):
        print('WARN folk missing', sorted(set(FOLK) - set(folk)))
    json.dump({'areas': {AREA: area}, 'folk': folk}, open(os.path.join(out, AREA + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('done', area['w'], area['h'], 'spawn', spawn, 'mm', area['mm'], 'folk', sorted(folk))


if __name__ == '__main__':
    main()
