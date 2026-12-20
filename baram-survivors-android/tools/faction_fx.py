#!/usr/bin/env python3
"""정사 진영 무공의 표식 그림 (2026-12-19 사용자 "정사구분된 스킬이 매력적이지도 않고 초라해보이고 스타일도 재미가없음").

PVFX Foundry 1.3.0 (nerijs, CC0 1.0, https://nerijs.itch.io/pvfx-foundry, 팩 안 LICENSE.txt) 의 lit/grid 시트에서
정파(천강검, 정기진, 금빛 고리, 기 오름)와 사파(혈폭, 피 베기, 마기, 핏빛 안개) 그림을 잘라 게임 fx 시트(fz_*.png)로 만든다.
모든 칸을 그린 상자의 합으로 자르고, 도트 그대로 두 배(최근접)로 키워 한 줄 8칸 시트로. 게임은 faction.js FZ 에 그 크기와 박자를 적는다.

    faction_fx.py PVFX_DIR OUT_FX_DIR      → OUT_FX_DIR/fz_<id>.png, 그리고 각 그림의 w h n ms 를 출력
그림은 저장소에 넣지 않는다 (assets/fx/ 에 설치).
"""
import json
import os
import sys

from PIL import Image

COLS = 8
# id: (PVFX 효과, [첫 칸, 끝 칸) 또는 None, 배율, 무엇[, 밝기])
# 밝기: 사파의 검붉은 그림은 갈색 땅에서 묻혀 보이지 않았다 (실측 캡처): 빛만 그 배로 (알파는 그대로)
SPECS = {
    'fz_cheongang': ('holy/holy-sword-fall', (3, 14), 2, '금빛 거검이 땅에 박혀 가르는 순간과 균열 (정파 천강검, 떨어지는 칸은 fz_cheongblade)'),
    'fz_cheongblade': ('holy/holy-sword-fall', (1, 2), 3, '하늘에서 내리꽂히는 금빛 거검 한 자루 (정파 천강검, 크게 떨어뜨려 한눈에)'),
    'fz_jungring': ('holy/sanctuary', (0, 20), 2, '발밑에 펼쳐지는 금빛 정기진 (정파 시전)'),
    'fz_jungnova': ('holy/holy-nova', None, 2, '퍼지는 금빛 기의 고리 (정파 천강검 여파)'),
    'fz_jungaura': ('status/power-up-aura', None, 2, '몸에서 타오르는 금빛 기 (정기 셋이 찬 동안)'),
    'fz_hyeolpok': ('shadow/blood-nova', None, 2, '핏덩이가 터져 흩어짐 (사파 혈폭)', 1.9),
    'fz_saslash': ('shadow/blood-slash', None, 2, '붉은 초승달 피 베기 (사파 혈흔이 새겨질 때)', 1.8),
    'fz_saaura': ('status/berserk', None, 2, '몸을 감싸는 붉은 마기 (사파 시전)', 1.6),
    'fz_crimson': ('shadow/crimson-mist', (0, 18), 2, '발밑에 깔리는 핏빛 안개 (사파 시전)', 1.6),
}


def frames(pvfx, name):
    d = os.path.join(pvfx, 'effects', name, 'lit', 'grid')
    m = json.load(open(os.path.join(d, 'manifest.json')))
    sh = Image.open(os.path.join(d, 'sprite-sheet.png')).convert('RGBA')
    out = []
    for f in m['frames']:
        s = f['sheet']
        out.append((sh.crop((s['x'], s['y'], s['x'] + s['width'], s['y'] + s['height'])), f['duration']['numerator_ms'] / f['duration']['denominator']))
    return out


def build(pvfx, outdir, fid, spec):
    name, rng, k = spec[:3]
    gain = spec[4] if len(spec) > 4 else 1
    fr = frames(pvfx, name)
    if rng:
        fr = fr[rng[0]:rng[1]]
    W = max(a.width for a, _ in fr)
    H = max(a.height for a, _ in fr)
    cells = []
    for a, _ in fr:
        c = Image.new('RGBA', (W, H))
        c.paste(a, ((W - a.width) // 2, (H - a.height) // 2))
        cells.append(c)
    # 모든 칸이 그린 상자의 합
    x0 = y0 = 10 ** 9
    x1 = y1 = -1
    for c in cells:
        b = c.getbbox()
        if b:
            x0, y0, x1, y1 = min(x0, b[0]), min(y0, b[1]), max(x1, b[2]), max(y1, b[3])
    cells = [c.crop((x0, y0, x1, y1)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST) for c in cells]
    if gain != 1:
        lut = [min(255, round(v * gain)) for v in range(256)]
        cells = [Image.merge('RGBA', [ch.point(lut) for ch in c.split()[:3]] + [c.split()[3]]) for c in cells]
    w, h = cells[0].size
    n = len(cells)
    cols = min(COLS, n)
    rows = (n + cols - 1) // cols
    sheet = Image.new('RGBA', (w * cols, h * rows))
    for i, c in enumerate(cells):
        sheet.paste(c, ((i % cols) * w, (i // cols) * h))
    sheet.save(os.path.join(outdir, fid + '.png'), optimize=True)
    ms = round(sum(d for _, d in fr) / n)
    return {'w': w, 'h': h, 'n': n, 'ms': ms, 'cols': cols}


def main():
    pvfx, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    for fid, spec in SPECS.items():
        print(fid, json.dumps(build(pvfx, outdir, fid, spec)))


if __name__ == '__main__':
    main()
