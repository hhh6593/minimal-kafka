#!/usr/bin/env python3
"""The 사신수 길드대항전's battlefields, from 바람의나라 연's own maps (decrypted Maps_* bundles):
연's 사신수 공성전 castles (kow_zodiac_*_siege) and the 길림 쟁탈 field (kow_jilin_pk_castle).

    yeon_war.py DEC_DIR OUT_DIR [--preview] [--assets | --props] [--only=war,war]

DEC_DIR holds the decrypted Maps_*.unity3d. Writes OUT_DIR/ywar/<war>_<cx>_<cy>.png (1024-pixel
chunks of the crop, every tile layer, at the map's own scale: one 연 tile is 32 pixels, as the
town is drawn) and OUT_DIR/ywar/index.json:

    {"<war>": {"w", "h", "chunk": 1024, "cols", "rows", "walk": ["..#.", ...], "map", "crop"}}

walk is the map's own movables on the game's 48-pixel tiles (walk_grid: a tile is open when 연's
32-pixel tiles under its middle and under a body's feet are, no wall of 연's runs between it and an
open neighbour, and it is not under a roof's eaves). With --walk only index.json is rewritten (the
pieces kept). With --preview also OUT_DIR/ywar_preview/<war>.png: the crop at a
third, with the 48-pixel grid every 5 tiles, for placing the objectives.

Also (OUT_DIR is the GEAR_DIR the build reads):
  - the war's props from MapObjects.unity3d: OUT_DIR/prop_y/war_<name>.png + index.json entries
    (the gate's red doors, the 주작 수레 — its body is drawn in the additive pass, kept alone —
    the totem post, braziers, a row of the rock ring as a wall);
  - each side's helmeted guards from Units.unity3d (연's 평양성 / 동부여성 경비병 and 경비대장):
    OUT_DIR/yunit/war_*.png + index.json entries, through tools/yeon_units.py.
The UI art (the ▼ marker, the flags, 勝/敗, the ink blots, the medallions) comes with
tools/yeon_hud.py's UI_SPRITES.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yeon_maps  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

T, G, CH = 32, 48, 1024
# war id -> bundle, map, crop in 연 tiles (x0, y0, x1, y1)
WARS = {
    # (대규모 전투 맵 확장, 2026-11-28: each field cut wider from the same 연 map, its origin moved by whole steps of
    # three 연 tiles — two of the game's 48-pixel tiles — so the walk grid is the same cells and war.js's spots only shift.)
    'cheong': ('Maps_1311.unity3d', 'kow_jilin_pk_castle', (25, 15, 140, 126)),
    'baekho': ('Maps_5200.unity3d', 'kow_zodiac_whitetiger_siege_00_00_castle', (26, 28, 138, 106)),
    'jujak': ('Maps_5100.unity3d', 'kow_zodiac_redbird_siege_00_00_castle', (40, 24, 121, 142)),
    'hyeonmu': ('Maps_5200.unity3d', 'kow_zodiac_whitetiger_siege_00_00_castle', (21, 76, 141, 151)),
    # 월드 보스 쟁탈전 「쟁」: 연's world-boss arenas were 28x20 tiles of ground, too small for three guilds' squads to go
    # round one another; now 연's own PK fields of the same lands, the boss's altar and the seal stones stood on them as props.
    'bosspk_jp': ('Maps_405500.unity3d', 'kow_japan_35_01_pyo_pk_palace', (9, 42, 141, 108)),
    'bosspk_sea': ('Maps_509001.unity3d', 'kow_dragonpalace_pk_00_00_castle', (36, 66, 126, 138)),
    'bosspk_sky': ('Maps_515701.unity3d', 'kow_map_assembly_skybelow', (12, 58, 148, 148)),
    # 백호 난투 (엔드게임 2차, 2026-11-28): its own small field — 연's 백호성 정전 마당 (the 백호 statue's hall of the same siege),
    # 32x36 tiles inside its walls, left and right alike (the fight was on the whole 74x52 castle, its camps drawn in).
    'nanjeon': ('Maps_5200.unity3d', 'kow_zodiac_whitetiger_siege_01_01_place1', (6, 6, 54, 60)),
    # 통합 대항전 (2026-11-30): the whole walled 백호성 — its outer yard all round (the four guilds' camps in its corners) and the
    # 정전 compound in the middle, entered by its four ways (the south gatehouse, the west and east gateways between the
    # pavilions, the north way between the two halls), the stone dais in the compound's middle as the 단상. 78x60 tiles.
    'grand': ('Maps_5200.unity3d', 'kow_zodiac_whitetiger_siege_00_00_castle', (24, 24, 141, 114)),
    # 장안성 쟁탈전 (2026-12-16, 통합 대항전을 교체): 연의 장안성 — 바깥 성벽의 네 문 밖 길에 네 문파의 진영, 성벽 안 해자 둘레의 외성 마당,
    # 해자 다리들, 가운데 내궁(빨간 옥좌 단). war.js JANGAN.
    'jangan': ('Maps_410001.unity3d', 'kow_china_01_jangan_00_00_castle', (0, 0, 234, 234)),
    # 무한장 (2026-12-06): 국내성 무한장의 싸움방, 연의 중앙무한장(chip_kow_guknesung_infinite6) — 사신수 넷이 모서리에 선 방, 바닥 가운데
    # 주작 문양, 위아래의 붉은 단과 푸른 단. 북쪽 벽 가운데의 문(@WARP_2025)이 무한장 로비로 나가는 길(war.js MUHAN.out).
    'muhan_mid': ('Maps_1001.unity3d', 'chip_kow_guknesung_infinite6', (7, 6, 40, 39)),
    # 1:1 대결장 (2026-12-13 사용자 "토너먼트 맵이 그냥 쟁 맵 재활용 같아서"): 연이 1:1 대결로 만든 지도와 문파 도장. 고구려 무한장 큰 방은
    # 연이 얹는 물건(나무·화로·문파 장식 350여 개, 이 빌드에 그림 없음)을 빼면 맨바닥이라 쓰지 않음. war.js ARENAS.
    # 비무대: 연의 대결 지도(kow_map_first_attack_battle_always) — 깃발 두른 전각 안 높은 돌 단, 연 데이터에 BattleSpawnLeft/Right(두 대결자),
    # ObserverSpawn 여덟(단 둘레 관전 자리), 북쪽 기둥 사이 심판 자리. 콜로세움.
    'bimu': ('Maps_1001.unity3d', 'kow_map_first_attack_battle_always', (6, 6, 27, 24)),
    # 문파 도장: 연 문파 거처(kow_clanhouse_infinite_small_01) — 무기 걸이 놓인 도장 건물, 그 앞 돌 대련장과 둘레 마당. 지역 챔피언전.
    'dojo': ('Maps_6501.unity3d', 'kow_clanhouse_infinite_small_01', (6, 0, 57, 33)),
    # 대연무장: 연 문파 거처(kow_clanhouse_infinite_middle_02) — 연못 넷에 둘러싸인 넓은 돌 연무장, 사방 돌길. 주말 토너먼트.
    'court': ('Maps_6501.unity3d', 'kow_clanhouse_infinite_middle_02', (6, 0, 51, 33)),
}
# The world-boss arenas used before (FLOOR_OPEN's rule is theirs).
OLD_ARENAS = {
    'bosspk_jp': ('Maps_416001.unity3d', 'kow_japan2_worldboss_01', (9, 9, 52, 40)),
    'bosspk_sea': ('Maps_416501.unity3d', 'kow_younggung2_worldboss_01', (8, 8, 53, 41)),
    'bosspk_sky': ('Maps_415501.unity3d', 'kow_map_worldboss_undersky_wave1', (8, 8, 49, 44)),
}
# 연 lets one walk only on a square in the middle of its world-boss arenas (the screen it fights
# on); round it lies the same ground, painted. On these the ground the square is laid with (its
# tiles found eight times or more in it) counts as open wherever nothing stands on it.
FLOOR_OPEN = {'kow_japan2_worldboss_01', 'kow_younggung2_worldboss_01', 'kow_map_worldboss_undersky_wave1'}
# 「쟁」's PK fields: 연's own movables only (blocked32's unseen-blocker rule opened 왜국's lake — its water is the
# ground layer the shore's movable tiles also use — and 하늘 아래's dark pits round the bridges: 300~430 tiles walked on
# that the eye reads as water or chasm).
SEEN_ONLY = {'kow_japan_35_01_pyo_pk_palace', 'kow_dragonpalace_pk_00_00_castle', 'kow_map_assembly_skybelow'}


PROPS = {'gate': ('1070', 'wall'), 'door': ('1054', 'wall'), 'wall': ('1034', 'wall'), 'brazier': ('1052', 'torch'),
         'totem': ('0058_totem_l', 'statue'), 'altar': ('1092', 'statue'), 'lock': ('0212_a', 'wall'), 'seal': ('0228', 'decal'),
         'stonewall': ('20004', 'wall'), 'lantern': ('1053', 'torch'),
         # 「쟁」: the boss's chained totems, its seal on the ground and the stone altar it rises from.
         # (glow: its additive part kept under the rest, its brightness as its cover.)
         'totem_r': ('0058_totem_r', 'statue'), 'bossmark': ('1023', 'decal', 'glow'), 'bossaltar': ('0086', 'decal')}
# Objects whose renderer the effect pipeline draws empty (an additive-named shader on a plain
# sprite, a node the animator shows): their sprites as they are. name -> (object, node, kind).
SPRITES = {'sealstone1': ('0003', 'Sprite', 'statue'), 'sealstone2': ('0004', 'Sprite', 'statue'), 'sealstone3': ('0007', 'Sprite', 'statue'),
           'sealring': ('0003', 'Select/Sprite', 'decal')}
CARTS = {'cart': '0146', 'cart2': '0147', 'cart3': '0145'}
UNITS = {'war_g1': ('Monster_0515', '평양성 경비병(검)'), 'war_g2': ('Monster_0517', '평양성 경비병(창)'),
         'war_g3': ('Monster_0518', '동부여성 경비병(검)'), 'war_g4': ('Monster_0520', '동부여성 경비병(창)'),
         'war_cap1': ('Monster_0516', '평양성 경비대장'), 'war_cap2': ('Monster_0519', '동부여성 경비대장')}


def props(dec, out):
    import numpy as np
    import UnityPy
    import yeon_skills as K
    pdir = os.path.join(out, 'prop_y')
    os.makedirs(pdir, exist_ok=True)
    ip = os.path.join(pdir, 'index.json')
    idx = json.load(open(ip)) if os.path.isfile(ip) else {'props': {}}
    env = UnityPy.load(os.path.join(dec, 'MapObjects.unity3d'))
    found = {}
    for k, v in env.container.items():
        found[k.rsplit('/', 1)[-1]] = v
    def put(name, im, ox, oy, box, kind, obj):
        im.save(os.path.join(pdir, 'war_' + name + '.png'))
        idx['props']['war_' + name] = {'size': list(im.size), 'terrain': 'war', 'kind': kind, 'foot': [ox - box[0], oy - box[1]], 'src': 'object_' + obj}
    for name, (obj, kind, *opt) in PROPS.items():
        frames, _, ox, oy, _ = K.render(found['object_' + obj + '.prefab'].read())
        # (The first frame that shows something: an orb's opens empty and grows.)
        fi = next((i for i, f in enumerate(frames) if f[0].getbbox() or np.asarray(f[1]).max() > 3), 0) if 'glow' in opt else 0
        al = frames[fi][0]
        if 'glow' in opt:
            ad = np.clip(frames[fi][1], 0, 255)
            a = ad.max(2)
            rgb = np.where(a[..., None] > 0, ad * 255.0 / np.maximum(a, 1)[..., None], 0)
            glow = Image.fromarray(np.dstack([rgb, a]).astype(np.uint8), 'RGBA')
            glow.alpha_composite(al)
            al = glow
        box = al.getbbox()
        im = al.crop(box)
        if name == 'wall':
            # Its black top band made clear (the build skips a fully opaque square as a floor piece).
            a = np.asarray(im).copy()
            a[:, :, 3] = np.where(a[:, :, :3].max(2) < 12, 0, 255)
            im = Image.fromarray(a)
        put(name, im, ox, oy, box, kind, obj)
        if name == 'stonewall':
            top = im.crop((0, 0, im.width, 26))
            top = top.crop(top.getbbox())
            top.save(os.path.join(pdir, 'war_rocks.png'))
            idx['props']['war_rocks'] = {'size': list(top.size), 'terrain': 'war', 'kind': 'wall', 'foot': [top.width // 2, top.height - 2], 'src': 'object_' + obj}
    for name, (obj, node, kind) in SPRITES.items():
        go = found['object_' + obj + '.prefab'].read()
        tr = K.comp(go, 'Transform')
        r = next(K.comp(t.m_GameObject.read(), 'SpriteRenderer') for p, t in [('', tr)] + K.child_paths(tr) if p == node)
        im = r.m_Sprite.read().image.convert('RGBA')
        box = im.getbbox()
        im = im.crop(box)
        foot = [im.width // 2, im.height // 2] if kind == 'decal' else [im.width // 2, im.height - 2]
        im.save(os.path.join(pdir, 'war_' + name + '.png'))
        idx['props']['war_' + name] = {'size': list(im.size), 'terrain': 'war', 'kind': kind, 'foot': foot, 'src': 'object_' + obj + '/' + node}
    for name, obj in CARTS.items():
        frames, _, ox, oy, _ = K.render(found['object_' + obj + '.prefab'].read())
        ad = np.clip(frames[0][1], 0, 255)
        im = Image.fromarray(np.dstack([ad, np.where(ad.max(2) > 3, 255, 0)]).astype(np.uint8), 'RGBA')
        box = im.getbbox()
        if box is None:
            print('war_' + name, 'drawn empty: kept as it was', file=sys.stderr)
            continue
        put(name, im.crop(box), ox, oy, box, 'wood', obj)
    json.dump(idx, open(ip, 'w'), indent=1)


def units(dec, out):
    import subprocess
    import tempfile
    udir = os.path.join(out, 'yunit')
    os.makedirs(udir, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        match = os.path.join(tmp, 'match.json')
        json.dump({k: {'prefab': p, 'name': n, 'yeon': n, 'tier': 0} for k, (p, n) in UNITS.items()}, open(match, 'w'), ensure_ascii=False)
        subprocess.run([sys.executable, '-I', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'yeon_units.py'),
                        os.path.join(dec, 'Units.unity3d'), match, tmp], check=True, stdout=subprocess.DEVNULL)
        got = json.load(open(os.path.join(tmp, 'index.json')))
        ip = os.path.join(udir, 'index.json')
        idx = json.load(open(ip)) if os.path.isfile(ip) else {}
        for k, u in got.items():
            os.replace(os.path.join(tmp, k + '.png'), os.path.join(udir, k + '.png'))
            u.update({'tier': 0, 'name': UNITS[k][1], 'yeon': UNITS[k][1]})
            idx[k] = u
        json.dump(idx, open(ip, 'w'), ensure_ascii=False)


ROOF = 2  # 연's tile layer drawn over the walkers: roofs, the caps of walls, a gate's lintel


FLOOR_PATCH = 25  # 「쟁」: a patch of other ground (nothing standing on it) smaller than this is walked over
FLOOR_BIT = 2     # 「쟁」: a group of drawn things this small (a pebble, a sprout, a starfish) is walked over


def floor_open(data, crop):
    """FLOOR_OPEN's rule: 연's own movables, and its square's ground tiles wherever no upper layer is drawn.

    Round 연's square the ground is painted, not built: what this rule shut there beyond the
    arena's own borders (a sea's deep water, a cliff's rim, a reef, a thicket's corner) was bits
    the eye reads as ground — a patch of brambles or a pool's rim (other ground tiles, nothing on
    them), a lone pebble, a sprout, a starfish (one or two drawn tiles). On the 48-pixel grid each
    shut a cell or two with nothing to see there, by the camps where the fights are: the hero was
    stopped by thin air and leapt short. Those are open now; a patch of other ground of
    FLOOR_PATCH tiles or more, and a group of drawn things of more than FLOOR_BIT, still shut.
    """
    from collections import Counter
    W, H = data['width'], data['height']
    x0, y0, x1, y1 = crop
    mv = data['movables']
    L = data['tileLayers']
    gid = lambda x, y: L[0]['tiles'][y * W + x]['aioTileID']
    floor = Counter(gid(x, y) for y in range(H) for x in range(W) if mv[y * W + x])
    keep = {k for k, v in floor.items() if v >= 8}
    up = lambda x, y: any(L[i]['tiles'][y * W + x]['aioTileID'] >= 0 for i in (1, 2, 3))
    shut = {(x, y) for y in range(y0, y1) for x in range(x0, x1) if not (mv[y * W + x] or (gid(x, y) in keep and not up(x, y)))}
    ground = {c for c in shut if not up(*c)}
    drawn = shut - ground
    for cells, small in ((ground, lambda n: n < FLOOR_PATCH), (drawn, lambda n: n <= FLOOR_BIT)):
        seen = set()
        for c in cells:
            if c in seen:
                continue
            part, st = [c], [c]
            seen.add(c)
            while st:
                x, y = st.pop()
                for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if n in cells and n not in seen:
                        seen.add(n)
                        part.append(n)
                        st.append(n)
            if small(len(part)):
                shut.difference_update(part)
    return [[(x, y) in shut for x in range(x0, x1)] for y in range(y0, y1)]


# Maps whose upper layer over a walked floor is no roof: 비무대's stone ring is drawn in that layer (the eaves rule shut the whole ring).
NO_EAVES = {'kow_map_first_attack_battle_always'}
# Fields whose eaves rule looks at the roof tile's picture (ROOF_SEEN): those made since (장안성, the 「쟁」's three).
SEE_ROOF = {'jangan', 'bosspk_jp', 'bosspk_sea', 'bosspk_sky'}


# The eaves rule shut 연's movable tiles under its roof layer even where that layer holds only empty or nearly empty tiles over
# plain ground (평양성's walls: two rows of empty roof tiles over the grass before every wall shut a band two or three game rows
# deep, 2026-12-17 사용자 "길이 있는데 투명벽으로 막혀서 못가는 구간"). With the atlas, such a tile opens again when nothing over it is
# drawn to ROOF_SEEN and its ground tile is plain floor (of its movable tiles, FLOOR_K or more stay open, 8 or more):
# the 왜성 moat's rim, also under empty roof tiles but of its own rim tiles that are never open floor, stays shut.
FLOOR_K = 0.7
BIT_SEEN = 0.3
ROOF_SEEN = 0.25


def roof_cover(atlas):
    """tid -> the share of a tile's pixels drawn (alpha > 128) in the map's atlas."""
    import numpy as np
    a = np.asarray(atlas.convert('RGBA'))[..., 3] > 128
    cols = atlas.width // T
    memo = {}

    def cov(tid):
        if tid not in memo:
            x, y = (tid % cols) * T, (tid // cols) * T
            memo[tid] = float(a[y:y + T, x:x + T].mean()) if y + T <= a.shape[0] else 0.0
        return memo[tid]
    return cov


def blocked32(data, crop, unseen=True, eaves=True, atlas=None):
    """연's 32-pixel tiles in the crop a body may not stand on: not movable, or under the eaves.

    The eaves: 연 draws its roof layer over the walkers, so a movable tile under a roof's edge is
    one a walker passes behind. This game draws the whole field under its bodies, and one there
    stood on the roof or the top of the wall. Such a tile is closed when the roof over it ends on a
    wall or a house below (the tiles under it, roofed and movable, run into an unmovable one within
    four): a gate's passage under its lintel runs on into open ground (or on under a deep roof) and
    stays open.
    """
    W = data['width']
    x0, y0, x1, y1 = crop
    mv = data['movables']
    roof = data['tileLayers'][ROOF]['tiles']
    w, h = x1 - x0, y1 - y0
    blk = [[not mv[(y0 + y) * W + x0 + x] for x in range(w)] for y in range(h)]
    under = [[mv[(y0 + y) * W + x0 + x] and roof[(y0 + y) * W + x0 + x]['aioTileID'] >= 0 for x in range(w)] for y in range(h)]
    # 연's unseen blockers: unmovable tiles with nothing drawn over a floor the walkers walk on
    # elsewhere (a bar of three in the 길림 meadow, the 백호 statue's square on the court), where 연
    # stands a map object (a tree, a lantern, a statue) this field does not draw. An unseen wall
    # held the bodies back for no reason the player could see, and the timid hid behind thin air:
    # such a tile is opened.
    # (unseen=False: not on a map whose void, chasms and cliff faces are that same bare ground —
    # 연's hell maps, 화탕지옥: there the rule opened some 1900 tiles of void past the cliffs, and the
    # hero and the monsters walked off the map.)
    ground = data['tileLayers'][0]['tiles']
    gid = lambda x, y: ground[(y0 + y) * W + x0 + x]['aioTileID']
    on_floor = {}
    for y in range(h):
        for x in range(w):
            if not blk[y][x]:
                on_floor[gid(x, y)] = on_floor.get(gid(x, y), 0) + 1
    # (atlas given: "nothing drawn" is nothing drawn to BIT_SEEN: a tuft of grass or a pebble on the meadow, 연's decoration over
    # the floor round an object it stands there, is no wall — 평양성's camp meadow was dotted with single shut cells)
    cov = roof_cover(atlas) if atlas is not None else None
    drawn = (lambda t: t >= 0 and cov(t) >= BIT_SEEN) if cov else (lambda t: t >= 0)
    for y in range(h):
        for x in range(w):
            if unseen and blk[y][x] and on_floor.get(gid(x, y), 0) >= 8 and not any(
                    drawn(L['tiles'][(y0 + y) * W + x0 + x]['aioTileID']) for L in data['tileLayers'][1:]):
                blk[y][x] = False
    out = [row[:] for row in blk]
    for y in range(h):
        for x in range(w):
            if not eaves or not under[y][x]:
                continue
            yy = y
            while yy < h and yy - y <= 4 and under[yy][x]:
                yy += 1
            if yy - y <= 4 and (yy >= h or blk[yy][x]):
                out[y][x] = True
    if eaves and atlas is not None:
        def seen_at(x, y):
            if y >= h or blk[y][x]:
                return True
            return any(t >= 0 and cov(t) >= ROOF_SEEN for t in (L['tiles'][(y0 + y) * W + x0 + x]['aioTileID'] for L in data['tileLayers'][1:]))
        tot, ok = {}, {}
        for y in range(h):
            for x in range(w):
                if blk[y][x]:
                    continue
                g = gid(x, y)
                tot[g] = tot.get(g, 0) + 1
                ok[g] = ok.get(g, 0) + (not out[y][x])
        for y in range(h):
            for x in range(w):
                if not out[y][x] or blk[y][x]:
                    continue
                g = gid(x, y)
                if g < 0 or tot[g] < 8 or ok[g] < FLOOR_K * tot[g]:
                    continue
                # (and the tile under it too: the row right over a drawn roof or wall stays shut, a body there stood on its edge)
                if any(seen_at(x, yy) for yy in (y, y + 1)):
                    continue
                out[y][x] = False
    return out


def walk_grid(blk, cols, rows, keep=None):
    """The game's 48-pixel walk grid from 연's 32-pixel blocked tiles.

    A cell is closed when the 연 tile under its middle or under a body's feet (6 pixels above its
    bottom) is. Sampling the middle alone missed 연's thin walls (one tile thick, a cliff's edge, a
    fence) on every third 연 row and column, the ones split between two cells: bodies walked
    through them. So a pair of open neighbours with a closed 연 tile on the line between their
    middles (or their feet) has one of them closed: the one with more wall in it.
    """
    h, w = len(blk), len(blk[0])

    def b(px, py):
        x, y = int(px) // T, int(py) // T
        return x < 0 or y < 0 or x >= w or y >= h or blk[y][x]

    def wall(gx, gy):
        n = 0
        for py in range(gy * G, gy * G + G, 8):
            for px in range(gx * G, gx * G + G, 8):
                n += b(px + 4, py + 4)
        return n

    cells = [[not (b(gx * G + G // 2, gy * G + G // 2) or b(gx * G + G // 2, gy * G + G - 6)) for gx in range(cols)] for gy in range(rows)]
    for _ in range(4):
        changed = 0
        for gy in range(rows):
            for gx in range(cols):
                if not cells[gy][gx]:
                    continue
                for nx, ny in ((gx + 1, gy), (gx, gy + 1)):
                    if nx >= cols or ny >= rows or not cells[ny][nx]:
                        continue
                    ax, ay, bx, by = gx * G + G // 2, gy * G + G // 2, nx * G + G // 2, ny * G + G // 2
                    cut = False
                    for k in range(0, G + 1, 4):
                        if nx != gx:
                            cut = cut or b(ax + k, ay) or b(ax + k, ay + G // 2 - 6)
                        else:
                            cut = cut or b(ax, ay + k) or b(ax, ay + k + G // 2 - 6)
                    if cut:
                        if wall(nx, ny) > wall(gx, gy):
                            cells[ny][nx] = False
                        else:
                            cells[gy][gx] = False
                        changed += 1
                        if not cells[gy][gx]:
                            break
        if not changed:
            break
    # Pockets cut off from the field (a yard walled round, a corner behind a roof): closed too, so
    # no one is placed where it can never walk out of.
    comp, best = {}, None
    for gy in range(rows):
        for gx in range(cols):
            if not cells[gy][gx] or (gx, gy) in comp:
                continue
            part, st = [(gx, gy)], [(gx, gy)]
            comp[(gx, gy)] = part
            while st:
                x, y = st.pop()
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < cols and 0 <= ny < rows and cells[ny][nx] and (nx, ny) not in comp:
                        comp[(nx, ny)] = part
                        part.append((nx, ny))
                        st.append((nx, ny))
            if best is None or len(part) > len(best):
                best = part
    if keep in comp:
        best = comp[keep]  # (a field whose fight is a walled ring, 비무대: the ring, not the larger floor round it)
    for (x, y), part in comp.items():
        if part is not best:
            cells[y][x] = False
    return [''.join('.' if c else '#' for c in row) for row in cells]


# Doorways out of a field cut from a room (game tiles x0, y0, x1, y1 inclusive), shut: 백호 난투's hall's north stair and south
# gate led two tiles out to the crop's edge — dead ends a leap or a shove could land in (wallscan, 2026-11-28).
SHUT = {'bimu': [(0, 0, 13, 3), (0, 9, 13, 11), (0, 4, 2, 8), (10, 4, 13, 8)],  # (비무대: the floor round the ring, the onlookers')
        'nanjeon': [(15, 3, 16, 3), (15, 32, 16, 34)],
        # 통합 대항전: the castle's own south gate (its passage under the gatehouse, drawn shut) and the strip outside the
        # south wall it led to — the fight is inside the walls; the road up to the gatehouse stays open.
        'grand': [(36, 56, 39, 56), (0, 57, 77, 57)],
        # 장안성 쟁탈전: the strip outside the outer wall, shut but for the road before each of the four gates (the camps) — a
        # guild walks into the city by its own gate, not round the wall to another's camp. (동쪽은 143부터: 144였을 때 성벽 바로 밖
        # 한 칸 줄이 열려 막다른 길이었다. 경계의 막힌 칸에는 war.js 가 연의 돌무더기를 세워 막힌 것이 보이게 한다, JANGAN_SHUT)
        'jangan': [(0, 0, 57, 11), (91, 0, 155, 11), (0, 139, 57, 155), (91, 139, 155, 155),
                   (0, 12, 13, 55), (0, 81, 13, 138), (143, 12, 155, 55), (143, 81, 155, 138)]}
# 장안성 쟁탈전: the west and east gates' passages under their gatehouses (drawn open, 연's blocked layer shuts them), opened.
OPEN_G = {'jangan': [(13, 67, 16, 69), (141, 67, 143, 69)]}
# Fields too big to keep whole in memory (war.js streams their pieces): a small picture of the whole for the minimap,
# <war>_mm.png, MINI px on its longer side.
MINI = {'jangan': 1536}


# 비무대: the ring's raised stone lip (연 tiles, crop-relative) is open — the two fight on the whole stone ring, not only inside its lip
# (8x5 연 tiles, three game rows); the floor round it is the onlookers' (SHUT). RING: a cell inside the ring, the walk grid keeps that part.
OPEN32 = {'bimu': [(5, 6, 14, 12)]}
RING = {'bimu': (6, 6)}


def open32(war, blk):
    for x0, y0, x1, y1 in OPEN32.get(war, []):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                blk[y][x] = False
    return blk


def shut(war, walk):
    rows = [list(r) for r in walk]
    for x0, y0, x1, y1 in SHUT.get(war, []):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                rows[y][x] = '#'
    for x0, y0, x1, y1 in OPEN_G.get(war, []):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                rows[y][x] = '.'
    return [''.join(r) for r in rows]


# 통합 대항전 2차 (2026-11-30, 사용자 "마지막 결전은 백호전처럼 건물 내부"): the castle's outer yard ('grand' above) and, to its right on
# the same field ('grandhall'), the 정전's own hall (the 백호 난투 hall, kow_zodiac_whitetiger_siege_01_01_place1, its crop and walk as 'nanjeon')
# : one picture, one walk grid. The castle's compound courtyard is closed (its broken west and east gates lead into the hall by
# its south door: war.js GRAND_MAP.hallIn); the two dark stairways in the hall's side alcoves lead back out (hallOut).
GRAND_HALL = ('Maps_5200.unity3d', 'kow_zodiac_whitetiger_siege_01_01_place1', (6, 6, 54, 60))
GRAND_HALL_AT = (80, 12)          # the hall's top left on the field (game tiles)
GRAND_COMPOUND_SEED = (37, 16)    # a courtyard tile: the compound shut from here, its gates' tiles kept
GRAND_GATES = [(33, 6, 42, 7), (36, 31, 39, 32), (13, 18, 15, 19), (60, 18, 62, 19)]


def grand_compose(dec, out_dir, preview=False):
    """The 'grand' field: the castle crop on the left, the hall to the right, black between; the walk grids joined."""
    from collections import deque
    cb, cn, cc = WARS['grand']
    hb, hn, hc = GRAND_HALL
    outs = []
    for bundle, name, crop, war in ((cb, cn, cc, 'grand'), (hb, hn, hc, 'nanjeon')):
        b = os.path.join(dec, bundle)
        data, _ = yeon_maps.load_map(b, name)
        full = yeon_maps.render(b, name)
        x0, y0, x1, y1 = crop
        im = Image.new('RGBA', ((x1 - x0) * T, (y1 - y0) * T), (0, 0, 0, 255))
        im.alpha_composite(full.crop((x0 * T, y0 * T, x1 * T, y1 * T)))
        cols, rows = im.width // G, im.height // G
        walk = shut(war, walk_grid(blocked32(data, crop, unseen=name not in SEEN_ONLY), cols, rows))
        outs.append((im, cols, rows, walk))
    (ci, ccols, crows, cwalk), (hi, hcols, hrows, hwalk) = outs
    ax, ay = GRAND_HALL_AT
    cols, rows = ax + hcols, max(crows, ay + hrows)
    img = Image.new('RGBA', (cols * G, rows * G), (0, 0, 0, 255))
    img.alpha_composite(ci, (0, 0))
    img.alpha_composite(hi, (ax * G, ay * G))
    grid = [['#'] * cols for _ in range(rows)]
    for y in range(crows):
        for x in range(ccols):
            grid[y][x] = cwalk[y][x]
    for y in range(hrows):
        for x in range(hcols):
            grid[ay + y][ax + x] = hwalk[y][x]
    # the courtyard behind the gates: closed (the gates' own tiles stay, war.js shuts them until they fall)
    gate = {(x, y) for x0, y0, x1, y1 in GRAND_GATES for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}
    seen, q = {GRAND_COMPOUND_SEED}, deque([GRAND_COMPOUND_SEED])
    while q:
        x, y = q.popleft()
        for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if n not in seen and n not in gate and 0 <= n[0] < ccols and 0 <= n[1] < crows and grid[n[1]][n[0]] == '.':
                seen.add(n)
                q.append(n)
    for x, y in seen:
        grid[y][x] = '#'
    walk = [''.join(r) for r in grid]
    img = img.convert('RGB')
    w, h = img.size
    d = os.path.join(out_dir, 'ywar')
    os.makedirs(d, exist_ok=True)
    for cy in range(0, -(-h // CH)):
        for cx in range(0, -(-w // CH)):
            img.crop((cx * CH, cy * CH, min(w, (cx + 1) * CH), min(h, (cy + 1) * CH))).save(os.path.join(d, f'grandhall_{cx}_{cy}.png'), optimize=True)
    entry = {'w': w, 'h': h, 'chunk': CH, 'cols': cols, 'rows': rows, 'walk': walk, 'map': cn + '+' + hn, 'crop': list(cc), 'hall': list(hc), 'hallAt': [ax, ay]}
    print('grandhall', (w, h), (cols, rows), 'courtyard closed', len(seen), 'open', sum(r.count('.') for r in walk))
    if preview:
        pd = os.path.join(out_dir, 'ywar_preview')
        os.makedirs(pd, exist_ok=True)
        p = img.resize((w // 3, h // 3)).convert('RGBA')
        ov = Image.new('RGBA', p.size)
        dr = ImageDraw.Draw(ov)
        for gy in range(rows):
            for gx in range(cols):
                if walk[gy][gx] == '#':
                    dr.rectangle((gx * 16, gy * 16, gx * 16 + 15, gy * 16 + 15), fill=(255, 0, 0, 70))
        for gx in range(0, cols, 5):
            dr.text((gx * 16 + 2, 2), str(gx), fill=(255, 255, 0, 255))
        for gy in range(0, rows, 5):
            dr.text((2, gy * 16 + 2), str(gy), fill=(255, 255, 0, 255))
        p.alpha_composite(ov)
        p.save(os.path.join(pd, 'grandhall.png'))
    return entry


def main():
    dec, out = sys.argv[1], sys.argv[2]
    if '--assets' in sys.argv:
        props(dec, out)
        units(dec, out)
    elif '--props' in sys.argv:
        props(dec, out)
    only = [a[len('--only='):].split(',') for a in sys.argv if a.startswith('--only=')]
    preview = '--preview' in sys.argv
    walk_only = '--walk' in sys.argv
    d = os.path.join(out, 'ywar')
    os.makedirs(d, exist_ok=True)
    index = {}
    if walk_only:
        with open(os.path.join(d, 'index.json'), encoding='utf-8') as f:
            index = json.load(f)
    full_cache = {}
    if only:
        # Some wars only (--only=a,b): the others' pieces and index entries are kept.
        ip = os.path.join(d, 'index.json')
        if os.path.isfile(ip) and not walk_only:
            with open(ip, encoding='utf-8') as f:
                index = json.load(f)
    for war, (bundle, name, (x0, y0, x1, y1)) in WARS.items():
        if only and war not in only[0]:
            continue
        if war == 'grand':
            # (통합 대항전: the castle and the hall in one field, 'grandhall' (grand_compose; war.js WARS.grand.map). The castle
            # alone, 'grand', is no longer made (4차: nothing reads it); its crop above is grand_compose's input.)
            index['grandhall'] = grand_compose(dec, out, preview)
            index.pop('grand', None)
            continue
        b = os.path.join(dec, bundle)
        data, atlas = yeon_maps.load_map(b, name)
        if walk_only:
            v = index[war]
            v['walk'] = shut(war, walk_grid(open32(war, (floor_open(data, (x0, y0, x1, y1)) if name in FLOOR_OPEN else blocked32(data, (x0, y0, x1, y1), unseen=name not in SEEN_ONLY, eaves=name not in NO_EAVES, atlas=atlas if war in SEE_ROOF else None))), v['cols'], v['rows'], RING.get(war)))
            print(war, 'walk', sum(r.count('#') for r in v['walk']), 'closed of', v['cols'] * v['rows'])
            continue
        if (b, name) not in full_cache:
            full_cache[(b, name)] = yeon_maps.render(b, name)
        full = full_cache[(b, name)]
        crop = full.crop((x0 * T, y0 * T, x1 * T, y1 * T))
        img = Image.new('RGBA', crop.size, (0, 0, 0, 255))
        img.alpha_composite(crop)
        img = img.convert('RGB')
        w, h = img.size
        for cy in range(0, -(-h // CH)):
            for cx in range(0, -(-w // CH)):
                img.crop((cx * CH, cy * CH, min(w, (cx + 1) * CH), min(h, (cy + 1) * CH))).save(
                    os.path.join(d, f'{war}_{cx}_{cy}.png'), optimize=True)
        cols, rows = w // G, h // G
        walk = walk_grid(open32(war, (floor_open(data, (x0, y0, x1, y1)) if name in FLOOR_OPEN else blocked32(data, (x0, y0, x1, y1), unseen=name not in SEEN_ONLY, eaves=name not in NO_EAVES, atlas=atlas if war in SEE_ROOF else None))), cols, rows, RING.get(war))
        walk = shut(war, walk)
        index[war] = {'w': w, 'h': h, 'chunk': CH, 'cols': cols, 'rows': rows, 'walk': walk, 'map': name, 'crop': [x0, y0, x1, y1]}
        if war in MINI:
            k = MINI[war] / max(w, h)
            img.resize((round(w * k), round(h * k)), Image.LANCZOS).save(os.path.join(d, f'{war}_mm.png'), optimize=True)
            index[war]['mini'] = f'{war}_mm'
        print(war, name, (w, h), (cols, rows))
        if preview:
            pd = os.path.join(out, 'ywar_preview')
            os.makedirs(pd, exist_ok=True)
            p = img.resize((w // 3, h // 3)).convert('RGBA')
            ov = Image.new('RGBA', p.size)
            dr = ImageDraw.Draw(ov)
            for gy in range(rows):
                for gx in range(cols):
                    if walk[gy][gx] == '#':
                        dr.rectangle((gx * 16, gy * 16, gx * 16 + 15, gy * 16 + 15), fill=(255, 0, 0, 70))
            for gx in range(0, cols, 5):
                dr.line((gx * 16, 0, gx * 16, p.height), fill=(255, 255, 0, 120))
                dr.text((gx * 16 + 2, 2), str(gx), fill=(255, 255, 0, 255))
            for gy in range(0, rows, 5):
                dr.line((0, gy * 16, p.width, gy * 16), fill=(255, 255, 0, 120))
                dr.text((2, gy * 16 + 2), str(gy), fill=(255, 255, 0, 255))
            p.alpha_composite(ov)
            p.save(os.path.join(pd, war + '.png'))
    with open(os.path.join(d, 'index.json'), 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
