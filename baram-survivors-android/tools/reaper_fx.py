#!/usr/bin/env python3
"""차사 개편 (2026-12-19, 사용자 "차사는 전사랑 스킬 겹치는게 많고 ... 날카로운 느낌은 하나도 없네"): 차사만의 칼 그림.

PVFX Foundry 1.3.0 (nerijs, CC0 1.0, docs/ext_assets.md '차사 칼 그림')의 lit/grid 시트를 잘라 게임 fx 시트 꼴(collab_fx.write)로.
도트 그림이라 가장 가까운 이웃으로 두 배, 박자는 빠르게.

  rpx_iai   발도 일섬 (melee/quickdraw-slash): 가는 흰 칼선이 그어지고 번쩍, 검붉은 잔광으로 흩어짐.
            차사가 벤 몬스터 위의 칼자국, 납도 순간 늦게 터지는 베기.
  rpx_reap  저승 낫질 (melee/scythe-reap): 검보랏빛 초승달. 차사 근접 휘두름의 칼바람 (전사의 h_ml_slash 대신).
  rpx_soul  넋 거두기 (shadow/soul-harvest): 흩어진 푸른 넋이 한 점으로 빨려 듦. 차사가 쓰러뜨린 몬스터 자리.

    reaper_fx.py PVFX_EFFECTS_DIR GEAR_DIR   → GEAR_DIR/yfx_ext/<id>.png (+ index.json)
"""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from collab_fx import gmap, nearest, write  # noqa: E402

# 저승의 칼빛: 흰 심, 연분홍 테, 검붉은 끝 (전사의 푸른·금빛과 갈리게)
IAI = [(0, (96, 0, 26)), (0.45, (196, 30, 62)), (0.8, (240, 100, 124)), (1, (255, 255, 255))]
# 저승 낫: 검보라 → 자주 → 흰 날
REAP = [(0, (52, 0, 40)), (0.4, (130, 20, 90)), (0.75, (226, 120, 190)), (1, (255, 240, 250))]
# 넋: 잿빛 푸른 흰
SOUL = [(0, (40, 70, 120)), (0.5, (120, 190, 230)), (1, (240, 252, 255))]


def frames(eff_dir, effect):
    d = os.path.join(eff_dir, effect, 'lit', 'grid')
    man = json.load(open(os.path.join(d, 'manifest.json')))
    sheet = np.asarray(Image.open(os.path.join(d, 'sprite-sheet.png')).convert('RGBA')).astype(np.float32)
    out = []
    for f in man['frames']:
        s = f['sheet']
        out.append(sheet[s['y']:s['y'] + s['height'], s['x']:s['x'] + s['width']].copy())
    return out, man


def tint(cells, stops, keep_white=0.0):
    """밝기 띠로 다시 칠함; keep_white: 그만큼 밝은(흰) 픽셀은 흰 그대로 (가는 칼선)."""
    out = []
    for c in cells:
        t = gmap(c, stops)
        if keep_white:
            m = c[..., :3].min(-1) >= 255 * keep_white
            t[m, :3] = 255
        out.append(np.clip(t, 0, 255))
    return out


def build(eff_dir):
    built = {}
    c, _ = frames(eff_dir, 'melee/quickdraw-slash')
    built['rpx_iai'] = [x.astype(np.uint8) for x in nearest(tint(c, IAI, 0.92), 2)], 40, True, {}
    c, _ = frames(eff_dir, 'melee/scythe-reap')
    c = c[1:9]  # (첫 칸은 빈 점, 끝 일곱 칸은 거의 보이지 않는 부스러기)
    built['rpx_reap'] = [x.astype(np.uint8) for x in nearest(tint(c, REAP, 0.95), 2)], 45, True, {}
    c, _ = frames(eff_dir, 'shadow/soul-harvest')
    built['rpx_soul'] = [x.astype(np.uint8) for x in nearest(tint(c, SOUL), 2)], 50, True, {}
    return built


if __name__ == '__main__':
    write(sys.argv[2], build(sys.argv[1]))
