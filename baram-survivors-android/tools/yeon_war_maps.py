#!/usr/bin/env python3
"""사신수 대항전 네 모드와 백호 난투의 큰 전장 (2026-12-16, 1단계: 맵 에셋과 배치).

연 원본 지도 하나를 모드마다 따로 쓴다 (장안성은 통합 대항전, tools/yeon_war.py jangan):

    cheong_baekdu    청룡전(거점)   kow_baekdusan_pk_00_main_00_01          백두산 설원, 강과 다섯 건널목
    baekho_castle    백호전(대장)   kow_zodiac_whitetiger_siege_00_00_castle 백호성 전체 (예전엔 안뜰만 잘라 씀)
    jujak_road       주작전(호위)   kow_zodiac_redbird_siege_03_00_entrance  주작성 앞 진입로, 강 위 다리들을 건너 성문까지
    hyeonmu_pyeong   현무전(공성)   kow_goguryeo_01_00_castle_pyeongyang     평양성, 외성 네 문과 내성
    nanjeon_wae      백호 난투      kow_japan_30_01_japan_pk_palace (성 부분) 왜성 해자 안 내성과 외곽 마당

(백호성 전체와 주작성 전체는 연 데이터가 같은 그림이라 주작전은 주작성 진입로를 쓴다.)

    yeon_war_maps.py DEC_DIR OUT_DIR [--only=id,id] [--preview=DIR] [--check]

DEC_DIR: 복호화한 Maps_*.unity3d. 쓰는 것:
  OUT_DIR/ywar/<id>_<cx>_<cy>.png   1024px 조각 (연 32px 타일 그대로)
  OUT_DIR/ywar/<id>_mm.png          미니맵 그림 (긴 변 MINI px)
  OUT_DIR/ywar/maps2.json           {"<id>": {"w","h","chunk","cols","rows","walk","map","crop","mini"}} (manifest ywar 항목 모양)
--preview=DIR: DIR/<mode>.png 에 걷는 칸(막힌 칸 붉게), 배치(tools/war_maps2/<id>.json)를 겹친 그림.
--check: 조각을 다시 만들지 않고 걷는 칸과 배치만 검증 (OUT_DIR/ywar/maps2.json 이 있으면 그것으로).

걷는 칸 정리 (yeon_war.py 의 blocked32 / walk_grid 규칙에 더해):
  - unseen (지도마다): 연의 "보이지 않는 막이" 규칙(yeon_war.blocked32)을 켤지. 백호성 해자, 주작성 강, 평양성 울타리 줄처럼
    물과 덤불이 땅 타일과 같은 층인 지도에서 그 규칙은 물과 덤불을 걷게 열었다. 그래서 기본은 끄고(그림 없는 작은 막이,
    SMALL32 칸 이하만 연다), 백두산은 전체, 다른 지도는 연이 건물이나 석상을 세우는 빈 자리(게임 칸 사각형)에서만 켠다.
  - 지도 밖 띠: 그림이 거의 검은 칸(평균 밝기 DARK 미만)은 막는다.
  - SHUT / OPEN: 지도마다 손으로 막고 여는 칸 (게임 48px 칸, x0 y0 x1 y1 포함).
  - 고립된 칸: 가장 큰 덩어리와 이어지지 않는 걸을 수 있는 칸은 모두 막는다(목록과 크기를 출력).
    마지막에 BFS 로 걸을 수 있는 칸이 한 덩어리인지 다시 확인한다.
배치 검증: 모든 좌표가 걸을 수 있는 칸인지, 호위 경로 웨이포인트가 실제 길찾기(BFS)로 이어지는지,
각 진영에서 주요 목표까지의 길 길이 차이가 15% 이내인지 (balance 항목).
"""
import json
import os
import sys
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yeon_maps  # noqa: E402
import yeon_war  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

T, G, CH = 32, 48, 1024
MINI = 1536
DARK = 26        # 칸 평균 밝기가 이보다 낮으면 지도 밖 띠
SMALL32 = 3      # unseen=False 에서 그림 없는 막이 덩어리를 여는 크기 (연 타일 수)
BALANCE = 0.15   # 진영별 목표 거리 차 허용

# id -> 설정. crop 은 연 타일 (x0, y0, x1, y1); 원점은 3의 배수 (게임 칸 2개).
MAPS = {
    # (백두산: 들판 가운데 연이 천막과 목책을 세우는 자리가 그림 없이 막혀 있다(1900여 칸, 투명 벽). 강은 막이 층이라 열리지 않음: unseen 전체)
    'cheong_baekdu': dict(mode='cheong', bundle='Maps_512001.unity3d', map='kow_baekdusan_pk_00_main_00_01', crop=(0, 0, 170, 170), unseen=True),
    # (백호성: 해자와 연못이 땅 층이라 unseen 을 끄고, 정전 마당 가운데 백호 석상 단(연이 석상을 세우는 자리)만 연다)
    'baekho_castle': dict(mode='baekho', bundle='Maps_5200.unity3d', map='kow_zodiac_whitetiger_siege_00_00_castle', crop=(0, 0, 165, 160),
                          unseen=[(49, 30, 58, 36)]),
    'jujak_road': dict(mode='jujak', bundle='Maps_5100.unity3d', map='kow_zodiac_redbird_siege_03_00_entrance', crop=(0, 0, 108, 170)),
    # (평양성: 성 북쪽 바깥 들판(공성 진영)만 연다. 성 안은 울타리 줄을 따라 그림 없는 막이가 있어 그대로)
    'hyeonmu_pyeong': dict(mode='hyeonmu', bundle='Maps_1101.unity3d', map='kow_goguryeo_01_00_castle_pyeongyang', crop=(0, 0, 234, 251),
                           unseen=[(4, 2, 151, 16)]),
    # (왜성: 바깥 성벽 안쪽만. 내성 마당 가운데 흙 마당은 연이 천수각을 세우는 자리라 그림 없이 막혀 있어 연다)
    'nanjeon_wae': dict(mode='nanjeon', bundle='Maps_405408.unity3d', map='kow_japan_30_01_japan_pk_palace', crop=(33, 27, 129, 99),
                        unseen=[(26, 13, 37, 19)]),
}
# 손으로 막는 칸 / 여는 칸 (게임 칸, 크롭 기준, 양끝 포함)
SHUT = {
    # 왜성 난투: 바깥 성벽 밖 띠(크롭 가장자리)와 북문, 동문 문길 밖. 서문은 연이 문루 밑을 막아 두어 이미 닫힘, 동문도 맞춰 닫는다.
    'nanjeon_wae': [(0, 0, 63, 3), (62, 0, 63, 47), (0, 47, 63, 47), (57, 11, 63, 24),
                    (5, 34, 15, 40), (48, 34, 57, 40)],  # (남쪽 양옆 창고의 회색 지붕 가장자리)
}
OPEN = {
    # 평양성 외성 네 문의 문길 (연은 문루 지붕 밑을 막아 두어 성 밖 둘레길이 성 안과 끊겨 있었다, 2443칸).
    # 2단계에서 war.js 가 이 칸에 성문을 세워 부서질 때까지 막는다 (배치 JSON gates.rect 와 같은 칸).
    'hyeonmu_pyeong': [(77, 24, 78, 28), (77, 149, 78, 157), (15, 87, 16, 90), (140, 87, 144, 90),
                       # (동쪽 높은 정원: 연은 동서 계단 한 타일 폭으로 이어 두었는데 48px 칸에서 끊겨 정원 전체가 막혔다)
                       (118, 104, 118, 104), (109, 101, 109, 101)],
}
OPEN32 = {}  # 연 타일 (크롭 기준) 단위로 여는 칸: 다리 위처럼 연이 막아 둔 길


def walk_raw(blk, cols, rows):
    """yeon_war.walk_grid 와 같은 칸 판정, 단 고립된 덩어리는 아직 막지 않는다."""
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
                    ax, ay = gx * G + G // 2, gy * G + G // 2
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
    return cells


def open_small(data, crop, blk):
    """그림 없는 작은 막이(연이 나무, 등불 같은 물건을 세우는 자리)를 연다. 물은 크게 이어져 있어 열리지 않는다."""
    W = data['width']
    x0, y0 = crop[0], crop[1]
    L = data['tileLayers']
    h, w = len(blk), len(blk[0])
    up = lambda x, y: any(L[i]['tiles'][(y0 + y) * W + x0 + x]['aioTileID'] >= 0 for i in range(1, len(L)))
    seen = set()
    n = 0
    for y in range(h):
        for x in range(w):
            if not blk[y][x] or (x, y) in seen:
                continue
            part, st = [(x, y)], [(x, y)]
            seen.add((x, y))
            while st:
                a, c = st.pop()
                for u, v in ((a + 1, c), (a - 1, c), (a, c + 1), (a, c - 1)):
                    if 0 <= u < w and 0 <= v < h and blk[v][u] and (u, v) not in seen:
                        seen.add((u, v))
                        part.append((u, v))
                        st.append((u, v))
            if len(part) <= SMALL32 and not any(up(a, c) for a, c in part):
                for a, c in part:
                    blk[c][a] = False
                n += len(part)
    return n


BARE_K = 0.7     # open_bare: a ground tile walked on at least this share of the times it is laid


def open_bare(data, crop, blk, atlas):
    """연이 물건(나무, 천막, 울타리, 석등)을 세워 막아 둔 맨땅을 연다. 이 게임은 그 물건을 그리지 않아 보이는 것은 땅뿐이고,
    그 칸은 보이지 않는 벽이었다(2026-12-17 사용자 "길이 있는데 투명벽"; 평양성 남동 정원과 성 밖 둘레길 끝).
    여는 칸: 막혔고, 위 층에 보이는 그림이 없고(ROOF_SEEN 의 덮인 비율 5% 미만: 빈 타일만 놓인 칸 포함), 그 바닥 타일이 지도에서
    BARE_K 이상 걷는 칸에 깔린 것(8번 이상). 물과 덤불 타일은 대부분 막힌 칸에 깔려 있어 열리지 않는다."""
    from collections import Counter
    W = data['width']
    x0, y0 = crop[0], crop[1]
    L = data['tileLayers']
    mv = data['movables']
    cov = yeon_war.roof_cover(atlas)
    tot, walk = Counter(), Counter()
    for i, c in enumerate(L[0]['tiles']):
        tot[c['aioTileID']] += 1
        walk[c['aioTileID']] += bool(mv[i])
    n = 0
    for y in range(len(blk)):
        for x in range(len(blk[0])):
            if not blk[y][x]:
                continue
            i = (y0 + y) * W + x0 + x
            if mv[i]:
                continue  # (막힌 까닭이 처마: 그대로)
            g = L[0]['tiles'][i]['aioTileID']
            if g < 0 or tot[g] < 8 or walk[g] < BARE_K * tot[g]:
                continue
            if any(L[k]['tiles'][i]['aioTileID'] >= 0 and cov(L[k]['tiles'][i]['aioTileID']) >= 0.05 for k in range(1, len(L))):
                continue
            blk[y][x] = False
            n += 1
    return n


def components(walk):
    rows, cols = len(walk), len(walk[0])
    seen, parts = set(), []
    for y in range(rows):
        for x in range(cols):
            if walk[y][x] != '.' or (x, y) in seen:
                continue
            part, q = [], deque([(x, y)])
            seen.add((x, y))
            while q:
                a, c = q.popleft()
                part.append((a, c))
                for u, v in ((a + 1, c), (a - 1, c), (a, c + 1), (a, c - 1)):
                    if 0 <= u < cols and 0 <= v < rows and walk[v][u] == '.' and (u, v) not in seen:
                        seen.add((u, v))
                        q.append((u, v))
            parts.append(part)
    parts.sort(key=len, reverse=True)
    return parts


def build_walk(mid, data, img, atlas=None):
    cfg = MAPS[mid]
    crop = cfg['crop']
    un = cfg.get('unseen', False)
    blk = yeon_war.blocked32(data, crop, unseen=un is True, atlas=atlas)
    small = 0
    if un is not True:
        small = open_small(data, crop, blk)
        if un:
            # 보이지 않는 막이 규칙을 이 칸들 안에서만 (게임 칸 → 연 타일)
            bu = yeon_war.blocked32(data, crop, unseen=True, atlas=atlas)
            for gx0, gy0, gx1, gy1 in un:
                for y in range(gy0 * G // T, min(len(blk), ((gy1 + 1) * G + T - 1) // T)):
                    for x in range(gx0 * G // T, min(len(blk[0]), ((gx1 + 1) * G + T - 1) // T)):
                        blk[y][x] = blk[y][x] and bu[y][x]  # (open_bare 가 연 칸은 그대로)
    if atlas is not None and un is not True:
        small += open_bare(data, crop, blk, atlas)
    for x0, y0, x1, y1 in OPEN32.get(mid, []):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                blk[y][x] = False
    cols, rows = img.width // G, img.height // G
    cells = walk_raw(blk, cols, rows)
    raw = sum(map(sum, cells))
    # 지도 밖 띠: 거의 검은 칸
    g = img.convert('L').resize((cols, rows), Image.BOX, box=(0, 0, cols * G, rows * G))
    px = g.load()
    dark = 0
    for y in range(rows):
        for x in range(cols):
            if cells[y][x] and px[x, y] < DARK:
                cells[y][x] = False
                dark += 1
    for x0, y0, x1, y1 in SHUT.get(mid, []):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                cells[y][x] = False
    for x0, y0, x1, y1 in OPEN.get(mid, []):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                cells[y][x] = True
    walk = [''.join('.' if c else '#' for c in r) for r in cells]
    parts = components(walk)
    if os.environ.get('MAPS2_RAW'):  # (손질용: 고립 칸을 막기 전, 덩어리 번호를 글자로)
        dbg = [list(r) for r in walk]
        for i, p in enumerate(parts[1:]):
            for a, b in p:
                dbg[b][a] = chr(ord('a') + i % 26)
        with open(os.path.join(os.environ['MAPS2_RAW'], mid + '_raw.txt'), 'w') as f:
            f.write('\n'.join(''.join(r) for r in dbg))
    pockets = []
    rows_l = [list(r) for r in walk]
    for p in parts[1:]:
        xs, ys = [a for a, _ in p], [b for _, b in p]
        pockets.append((len(p), (min(xs), min(ys), max(xs), max(ys))))
        for a, b in p:
            rows_l[b][a] = '#'
    walk = [''.join(r) for r in rows_l]
    rep = dict(raw=raw, small32=small, dark=dark, pockets=len(pockets), pocket_cells=sum(n for n, _ in pockets),
               big_pockets=[(n, bb) for n, bb in pockets if n >= 12], open=sum(r.count('.') for r in walk))
    return walk, rep


# ---------------------------------------------------------------- 배치 검증

def bfs(walk, src):
    rows, cols = len(walk), len(walk[0])
    d = [[-1] * cols for _ in range(rows)]
    q = deque()
    for x, y in src:
        d[y][x] = 0
        q.append((x, y))
    while q:
        x, y = q.popleft()
        for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= u < cols and 0 <= v < rows and walk[v][u] == '.' and d[v][u] < 0:
                d[v][u] = d[y][x] + 1
                q.append((u, v))
    return d


def points(obj, path=''):
    """배치 JSON 안의 모든 [x, y] 좌표 (이름과 함께)."""
    if isinstance(obj, list) and len(obj) == 2 and all(isinstance(v, int) for v in obj):
        yield path, obj
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from points(v, f'{path}[{i}]')
    elif isinstance(obj, dict):
        for k, v in obj.items():
            if k in ('note', 'notes', 'balance', 'rects', 'zone_rect'):
                continue
            yield from points(v, f'{path}.{k}' if path else k)


def resolve(lay, ref):
    """'sides[0].spawn' 같은 참조를 좌표 목록으로."""
    cur = lay
    for part in ref.replace(']', '').replace('[', '.').split('.'):
        if part == '':
            continue
        if ':' in part:
            a, b = part.split(':')
            cur = cur[int(a or 0):int(b) if b else None]
        else:
            cur = cur[int(part)] if part.isdigit() else cur[part]
    if isinstance(cur, dict):
        cur = cur.get('at') or cur.get('pos')
    if cur and isinstance(cur[0], int):
        return [cur]
    return [c['at'] if isinstance(c, dict) else c for c in cur]


def check_layout(mid, walk, lay):
    errs, notes = [], []
    rows, cols = len(walk), len(walk[0])
    parts = components(walk)
    if len(parts) != 1:
        errs.append(f'걷는 칸이 {len(parts)}덩어리')
    n = 0
    for name, (x, y) in points(lay):
        n += 1
        if not (0 <= x < cols and 0 <= y < rows) or walk[y][x] != '.':
            errs.append(f'{name} {x},{y} 걸을 수 없는 칸')
    for g in lay.get('gates', []):
        x0, y0, x1, y1 = g['rect']
        shut = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if walk[y][x] != '.']
        if len(shut) == (x1 - x0 + 1) * (y1 - y0 + 1):
            errs.append(f'성문 {g["name"]} 칸이 모두 막힘')
        # 문을 세우면 안팎이 끊기는지: 문 칸을 막고 at -> inner 길이 없어야 문다운 문
        cut = [list(r) for r in walk]
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                cut[y][x] = '#'
        d = bfs([''.join(r) for r in cut], [g['at']])[g['inner'][1]][g['inner'][0]]
        d0 = bfs(walk, [g['at']])[g['inner'][1]][g['inner'][0]]
        notes.append(f'성문 {g["name"]}: 열림 {d0}걸음, 닫으면 {"막힘" if d < 0 else str(d) + "걸음 우회"}')
    # 성문 무리를 모두 닫으면 안팎이 정말 끊기는지 (연 성벽의 다른 틈으로 새지 않는지)
    for gc in lay.get('group_check', []):
        ids = set(lay['groups'][gc['group']])
        cut = [list(r) for r in walk]
        for g in lay['gates']:
            if g['id'] in ids:
                x0, y0, x1, y1 = g['rect']
                for y in range(y0, y1 + 1):
                    for x in range(x0, x1 + 1):
                        cut[y][x] = '#'
        a, b = resolve(lay, gc['from'])[0], resolve(lay, gc['to'])[0]
        d = bfs([''.join(r) for r in cut], [a])[b[1]][b[0]]
        if d >= 0:
            errs.append(f'{gc["group"]} 문을 모두 닫아도 {d}걸음 길이 있음')
        else:
            notes.append(f'{gc["group"]} 문을 모두 닫으면 안팎이 끊김 (확인)')
    notes.append(f'좌표 {n}개 모두 검사')
    # 경로: 이어지는 웨이포인트
    for key in ('route', 'routes'):
        if key not in lay:
            continue
        routes = lay[key] if key == 'routes' else {'route': lay[key]}
        for rname, wp in routes.items():
            wp = [w['at'] if isinstance(w, dict) else w for w in wp]
            total, eu = 0, 0.0
            for a, b in zip(wp, wp[1:]):
                d = bfs(walk, [a])[b[1]][b[0]]
                if d < 0:
                    errs.append(f'{rname} {a}->{b} 길 없음')
                    continue
                total += d
                eu += abs(a[0] - b[0]) + abs(a[1] - b[1])
            lay.setdefault('_measured', {})[rname] = {'steps': total, 'manhattan': int(eu)}
            notes.append(f'{rname}: 웨이포인트 {len(wp)}개, 길찾기 {total}걸음 (직선 맨해튼 {int(eu)})')
    # 균형
    meas = lay.setdefault('_measured', {})
    for bal in lay.get('balance', []):
        ds = []
        for side in bal['from']:
            src = resolve(lay, side)
            dm = bfs(walk, src)
            tg = resolve(lay, bal['to'][len(ds)] if isinstance(bal['to'], list) and isinstance(bal['to'][0], str) else bal['to'])
            v = [dm[y][x] for x, y in tg]
            if min(v) < 0:
                errs.append(f'{bal["label"]}: {side}에서 길 없음')
                ds.append(0)
                continue
            ds.append(sum(v) / len(v) if bal.get('agg', 'mean') == 'mean' else min(v))
        if len(ds) >= 2 and min(ds) > 0:
            diff = (max(ds) - min(ds)) / min(ds)
            ok = diff <= BALANCE
            meas[bal['label']] = {'dist': [round(x, 1) for x in ds], 'diff': round(diff, 3)}
            notes.append(f'균형 {bal["label"]}: {" / ".join(f"{x:.0f}" for x in ds)} 차 {diff * 100:.1f}% {"OK" if ok else "넘침"}')
            if not ok:
                errs.append(f'균형 {bal["label"]} {diff * 100:.1f}%')
    return errs, notes


# ---------------------------------------------------------------- 그리기

COL = {'spawn': (60, 200, 255), 'spawn1': (255, 90, 80), 'respawn': (140, 220, 255), 'flag': (255, 230, 40), 'cmd': (255, 255, 255),
       'route': (255, 140, 0), 'gate': (200, 60, 255), 'seal': (255, 60, 200), 'neutral': (120, 255, 120), 'zone': (255, 255, 255)}


def font(size):
    for f in ('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', '/usr/share/fonts/truetype/nanum/NanumGothic.ttf'):
        if os.path.isfile(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def draw_preview(mid, img, walk, lay, path, title):
    cols, rows = len(walk[0]), len(walk)
    F, FS = font(15), font(11)
    s = 12
    p = img.resize((cols * s, rows * s), Image.LANCZOS).convert('RGBA')
    ov = Image.new('RGBA', p.size)
    dr = ImageDraw.Draw(ov)
    for y in range(rows):
        for x in range(cols):
            if walk[y][x] == '#':
                dr.rectangle((x * s, y * s, x * s + s - 1, y * s + s - 1), fill=(200, 0, 0, 70))
    for gx in range(0, cols, 10):
        dr.line((gx * s, 0, gx * s, p.height), fill=(255, 255, 0, 50))
        dr.text((gx * s + 2, 2), str(gx), font=FS, fill=(255, 255, 0, 220))
    for gy in range(0, rows, 10):
        dr.line((0, gy * s, p.width, gy * s), fill=(255, 255, 0, 50))
        dr.text((2, gy * s + 2), str(gy), font=FS, fill=(255, 255, 0, 220))
    p.alpha_composite(ov)
    dr = ImageDraw.Draw(p)
    c = lambda pt: (pt[0] * s + s // 2, pt[1] * s + s // 2)

    def dot(pt, col, r=7, label=None, shape='o'):
        x, y = c(pt)
        if shape == 's':
            dr.rectangle((x - r, y - r, x + r, y + r), fill=col + (255,), outline=(0, 0, 0, 255), width=2)
        elif shape == 'd':
            dr.polygon([(x, y - r - 2), (x + r + 2, y), (x, y + r + 2), (x - r - 2, y)], fill=col + (255,), outline=(0, 0, 0, 255))
        else:
            dr.ellipse((x - r, y - r, x + r, y + r), fill=col + (255,), outline=(0, 0, 0, 255), width=2)
        if label:
            dr.text((x + r + 2, y - 8), label, font=F, fill=(255, 255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0, 255))

    # 안전지대(난투)
    for z in lay.get('zones', []):
        x, y = c(z['at'])
        r = z['r'] * s
        dr.ellipse((x - r, y - r, x + r, y + r), outline=(255, 255, 255, 200), width=2)
    # 경로
    routes = lay.get('routes') or ({'route': lay['route']} if 'route' in lay else {})
    for wp in routes.values():
        pts = [c(w['at'] if isinstance(w, dict) else w) for w in wp]
        dr.line(pts, fill=COL['route'] + (255,), width=4)
        for w in wp:
            if isinstance(w, dict) and w.get('kind') == 'checkpoint':
                dot(w['at'], COL['route'], 9, w.get('name'), 'd')
    sidecol = [(60, 170, 255), (255, 80, 70)]
    for i, sd in enumerate(lay.get('sides', [])):
        col = sidecol[i % 2]
        for r in sd.get('respawn', []):
            dot(r, tuple(min(255, v + 80) for v in col), 5)
        if 'spawn' in sd:
            dot(sd['spawn'], col, 10, sd.get('name', f'side{i}'), 's')
        if 'cmd' in sd:
            dot(sd['cmd'], col, 7, '대장' if lay.get('mode') in ('baekho', 'nanjeon') else '지휘')
        for k in ('guard', 'escort'):
            for g in sd.get(k, []):
                dot(g, col, 4)
    rolecol = {'attack': (255, 80, 70), 'defense': (60, 170, 255)}
    for rn, rd in lay.get('roles', {}).items():
        col = rolecol.get(rn, (255, 255, 255))
        for r in rd.get('respawn', []):
            dot(r, tuple(min(255, v + 80) for v in col), 5)
        for pts in rd.get('posts', {}).values():
            for pt in pts:
                dot(pt, col, 6, '초소')
        for pt in rd.get('rams', []):
            dot(pt, col, 6, '충차')
        dot(rd['spawn'], col, 10, '공격 진영' if rn == 'attack' else '수비 진영', 's')
        if 'cmd' in rd:
            dot(rd['cmd'], col, 7, '지휘')
    for i, st in enumerate(lay.get('stages', [])):
        dot(st['att'], rolecol['attack'], 5, f'공{i + 1}')
        dot(st['def'], rolecol['defense'], 5, f'수{i + 1}')
    for a in lay.get('ambush', []):
        dot(a['at'], (200, 120, 255), 6, a.get('name'), 'd')
    for i, sd in enumerate(lay.get('sides', [])):
        for h in sd.get('hideouts', []):
            dot(h, sidecol[i % 2], 8, '은신처', 'd')
        for r in sd.get('late_respawn', []):
            dot(r, sidecol[i % 2], 5, '늦은 부활')
    for g in lay.get('guardians', []):
        dot(g['at'], COL['seal'], 8, g.get('name'), 'd')
    for f in lay.get('flags', []):
        dot(f['at'], COL['flag'], 9, f.get('name'), 'd')
    for f in lay.get('links', []):
        a = next(x['at'] for x in lay['flags'] if x['id'] == f[0])
        b = next(x['at'] for x in lay['flags'] if x['id'] == f[1])
        dr.line([c(a), c(b)], fill=(255, 230, 40, 140), width=2)
    for g in lay.get('gates', []):
        x0, y0, x1, y1 = g['rect']
        dr.rectangle((x0 * s, y0 * s, x1 * s + s - 1, y1 * s + s - 1), outline=COL['gate'] + (255,), width=3)
        dot(g['at'], COL['gate'], 6, g.get('name'))
    for g in lay.get('seals', []):
        dot(g['at'], COL['seal'], 8, g.get('name'), 'd')
    for k in ('altar', 'throne', 'core'):
        if k in lay:
            dot(lay[k]['at'], (255, 255, 255), 10, lay[k].get('name'), 'd')
    for nobj in lay.get('neutral', []):
        dot(nobj['at'], COL['neutral'], 6, nobj.get('name'))
    for sh in lay.get('shrines', []):
        dot(sh['at'], (255, 200, 120), 7, sh.get('name'), 'd')
    dr.rectangle((0, p.height - 24, p.width, p.height), fill=(0, 0, 0, 200))
    dr.text((6, p.height - 21), title, font=F, fill=(255, 255, 255, 255))
    p.convert('RGB').save(path)


# ---------------------------------------------------------------- 실행

def layout_path(mid):
    return os.path.join(HERE, 'war_maps2', mid + '.json')


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    dec, out = sys.argv[1], sys.argv[2]
    only = next((a.split('=', 1)[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
    prev = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--preview=')), None)
    check = '--check' in sys.argv
    d = os.path.join(out, 'ywar')
    os.makedirs(d, exist_ok=True)
    ip = os.path.join(d, 'maps2.json')
    index = json.load(open(ip, encoding='utf-8')) if os.path.isfile(ip) else {}
    bad = 0
    for mid, cfg in MAPS.items():
        if only and mid not in only:
            continue
        b = os.path.join(dec, cfg['bundle'])
        x0, y0, x1, y1 = cfg['crop']
        need_img = not check or prev or mid not in index
        img = None
        if need_img:
            data, atlas = yeon_maps.load_map(b, cfg['map'])
            full = yeon_maps.render(b, cfg['map'])
            crop = full.crop((x0 * T, y0 * T, x1 * T, y1 * T))
            img = Image.new('RGBA', crop.size, (0, 0, 0, 255))
            img.alpha_composite(crop)
            img = img.convert('RGB')
            walk, rep = build_walk(mid, data, img, atlas)
            w, h = img.size
            ent = {'w': w, 'h': h, 'chunk': CH, 'cols': w // G, 'rows': h // G, 'walk': walk, 'map': cfg['map'], 'crop': [x0, y0, x1, y1], 'mini': f'{mid}_mm'}
            print(mid, cfg['map'], (w, h), (ent['cols'], ent['rows']), json.dumps(rep, ensure_ascii=False))
            if not check:
                for cy in range(-(-h // CH)):
                    for cx in range(-(-w // CH)):
                        img.crop((cx * CH, cy * CH, min(w, (cx + 1) * CH), min(h, (cy + 1) * CH))).save(os.path.join(d, f'{mid}_{cx}_{cy}.png'), optimize=True)
                k = MINI / max(w, h)
                img.resize((round(w * k), round(h * k)), Image.LANCZOS).save(os.path.join(d, f'{mid}_mm.png'), optimize=True)
                index[mid] = ent
            yeon_maps._cache.clear()
        else:
            ent = index[mid]
            walk = ent['walk']
        lp = layout_path(mid)
        if os.path.isfile(lp):
            lay = json.load(open(lp, encoding='utf-8'))
            errs, notes = check_layout(mid, walk, lay)
            for nline in notes:
                print('  ', nline)
            for e in errs:
                print('  !!', e)
            bad += len(errs)
            print(f'  {mid}: 검증 {"통과" if not errs else "실패 " + str(len(errs))}')
            if prev and img is not None:
                os.makedirs(prev, exist_ok=True)
                draw_preview(mid, img, walk, lay, os.path.join(prev, cfg['mode'] + '.png'),
                             f'{mid}  {cfg["map"]}  {len(walk[0])}x{len(walk)}  걷는 칸 {sum(r.count(".") for r in walk)}')
        elif prev and img is not None:
            os.makedirs(prev, exist_ok=True)
            draw_preview(mid, img, walk, {}, os.path.join(prev, cfg['mode'] + '.png'), mid)
    if not check:
        with open(ip, 'w', encoding='utf-8') as f:
            json.dump(index, f, ensure_ascii=False, separators=(',', ':'))
    if bad:
        sys.exit(f'검증 실패 {bad}건')


if __name__ == '__main__':
    main()
