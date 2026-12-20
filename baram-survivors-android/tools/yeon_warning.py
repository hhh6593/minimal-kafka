#!/usr/bin/env python3
"""보스 장판을 연의 그림으로 (2026-12-06, 사용자 "해당 장판들은 직접 만든거 같은데 좀 짜치기도"): 연의 Warning 번들(보스 경고 장판:
Warning_<몹 번호>, Warrning_DragonPalaceOfWar*, Warrning_TraitorsCitadel* …)이 칸마다 쓰는 재료 그림을 꺼내 game이 칠해 쓰게 한다.

    yeon_warning.py WARNING_BUNDLE GEAR_DIR      (WARNING_BUNDLE: 복호화한 Warning.unity3d; out: GEAR_DIR/ywarn_add/<name>.png + index.json)

연의 장판 한 칸(프리팹을 읽은 그대로): 어두운 붉은 바탕(Gage_Back, SpriteRenderer 색 0.18·0.04·0.03, 알파 0.5) 위에 Mob_Gage(가장자리가 밝은
흰 네모, 알파 179~253)를 붉게(Base 0.71·0.12·0.0 / 어두운 판 0.2·0.03·0.0) 칠하고, 테두리는 Mob_Gage_Emblem의 아홉 조각
(ul·u·ur·l·r·dl·d·dr, 주황 1.0·0.52·0.16)으로 두르며, 차오름은 Mob_Gage_Wave(밝은 띠, 더하기 섞기, 0.96·0.21·0.0)가 쓸고 지나간다.
둥근 장판(DragonPalaceOfWar1·3)은 DragonPalace_circle 고리를 _RingColor(1.0·0.52·0.16)로. 빛기둥은 Aurora_Mix의 세로 빛 띠.

여기서는 색을 입히지 않는다: 흰 그림(더하기 섞기로 그리던 검은 바탕 그림은 알파 = 가장 밝은 채널로 바꿔 흰 빛만)만 두고, 색은 게임이
한 번 칠해 캐시에 둔다(web/js/telegraph.js). 원본 픽셀 크기 그대로(128·256 px). Assets stay out of git (GEAR_DIR);
tools/repack_from_apk.py ywarn_add() puts them in the build (assets/ywarn/, manifest ui.ywarn).
"""
import json
import os
import sys

import numpy as np
from PIL import Image

# ours: (연 texture, kind) — 'alpha': its own alpha kept (white); 'add': drawn added on black, alpha = its brightest channel
PICK = {
    'frame': ('Mob_Gage_Emblem', 'alpha'),    # the nine-piece edge of a warning area (cut by the game into strips)
    'wave': ('Mob_Gage_Wave', 'add'),         # the filling wave's bright front
    'ring': ('DragonPalace_circle', 'add'),   # a round warning's ring
    'beam': ('Aurora_Mix', 'add'),            # a vertical streak of light (a tower's pillar)
}


def unblack(a):
    """An added-light picture (on black) as white light with alpha: alpha = the brightest channel."""
    rgb = a[..., :3].astype(np.float32)
    al = rgb.max(axis=2)
    out = np.zeros(a.shape[:2] + (4,), np.uint8)
    out[..., :3] = 255
    out[..., 3] = np.clip(al, 0, 255).astype(np.uint8)
    return out


def ring_profile(a):
    """The ring's radius and half width as shares of the picture's width (its brightest band, from the middle)."""
    h, w = a.shape[:2]
    al = a[..., 3].astype(np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.hypot(xx - (w - 1) / 2, yy - (h - 1) / 2)
    bins = np.bincount(r.astype(int).ravel(), al.ravel()) / np.maximum(1, np.bincount(r.astype(int).ravel()))
    peak = int(np.argmax(bins))
    half = bins[peak] / 2
    lo = peak
    while lo > 0 and bins[lo] > half:
        lo -= 1
    hi = peak
    while hi < len(bins) - 1 and bins[hi] > half:
        hi += 1
    return round(peak / w, 4), round((hi - lo) / 2 / w, 4)


def main():
    import UnityPy
    bundle, gear = sys.argv[1], sys.argv[2]
    out = os.path.join(gear, 'ywarn_add')
    os.makedirs(out, exist_ok=True)
    env = UnityPy.load(bundle)
    tex = {}
    for o in env.objects:
        if o.type.name == 'Texture2D':
            d = o.read()
            tex[d.m_Name] = d
    index = {}
    for key, (name, kind) in PICK.items():
        d = tex.get(name)
        if d is None:
            print('missing', name)
            continue
        a = np.asarray(d.image.convert('RGBA'))
        if kind == 'add':
            a = unblack(a)
        else:
            a = a.copy()
            a[..., :3] = 255
        f = f'{key}.png'
        Image.fromarray(a).save(os.path.join(out, f), optimize=True)
        e = {'file': f, 'w': int(a.shape[1]), 'h': int(a.shape[0]), 'src': name}
        if key == 'ring':
            e['r'], e['hw'] = ring_profile(a)
        index[key] = e
        print(key, name, a.shape[1], a.shape[0], e.get('r', ''), e.get('hw', ''))
    json.dump(index, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
