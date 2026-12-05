#!/usr/bin/env python3
"""Shrinks the build's effect sheets: each large fx/<id>.png becomes fx/<id>.webp (lossy, quality 90; the original
바람의나라 captures "o_<id>" lossless).

    webp_fx.py ASSETS_DIR

Effects are soft glows and flashes, where WebP's loss does not show, and they were a third of the
APK. Sprites (heroes, monsters, maps) keep their lossless PNGs: their single pixels would smear.
The ids converted are listed in manifest.json as "fxWebp"; the game loads those as .webp under
the same image key (fx/<id>.png).

The 9차 effects cut from the original's captures ("o_…", tools/s9_fx.py) are pixel art: lossy WebP broke them into
8×8 blocks and smeared their single dots (사용자: 추출한 도트들에 깨지는 부분) — they go lossless.
기술 이펙트 손질 (2026-12-05, 사용자 "화질이 깨지는, 특히나 독 같은 애들"; 조정자: APK 크기 한도 없어짐): 이 빌드가 넣는 효과 시트는 모두 무손실 WebP.
(이전 APK에서 이미 webp로 온 시트는 원본 PNG가 없어 그대로.)
"""
import json
import os
import sys

from PIL import Image

MIN_BYTES = 30_000  # smaller sheets gain little


def main():
    assets = sys.argv[1]
    fxdir = os.path.join(assets, 'fx')
    man_path = os.path.join(assets, 'manifest.json')
    man = json.load(open(man_path))
    done, before, after = [], 0, 0
    for name in sorted(os.listdir(fxdir)):
        if not name.endswith('.png'):
            continue
        src = os.path.join(fxdir, name)
        size = os.path.getsize(src)
        if size < MIN_BYTES:
            continue
        dst = src[:-4] + '.webp'
        with Image.open(src) as im:
            im = im.convert('RGBA')
            if max(im.size) > 16383:  # WebP's limit: keep the PNG
                continue
            # (2026-12-05 기술 이펙트 손질, 크기 한도가 없어짐 — 사용자가 빌드를 나눈 7z로 받음: 화질 그대로가 먼저)
            # 모든 효과 시트를 무손실로: 원작 캡처(o_, 9차 필살기 o_*_ult9 포함)는 도트, 가공한 효과(xe_)는 또렷한 테두리, 빛·연기·독안개는
            # 고른 면과 그러데이션이라 손실(75~92)에서 덩어리·띠가 보였다. 무손실이 PNG보다 크면 PNG 그대로(아래).
            # 디코딩된 크기(메모리)는 압축과 상관없이 같다: 큰 시트는 그대로 fxBudget·fxRelease가 맡는다.
            im.save(dst, 'WEBP', lossless=True, method=6, quality=100)
        if os.path.getsize(dst) >= size:
            os.remove(dst)
            continue
        before += size
        after += os.path.getsize(dst)
        os.remove(src)
        done.append(name[:-4])
    # (with those already shrunk: run over a www that had some, it must not forget them — 2026-11-28 404s)
    man['fxWebp'] = sorted(set(man.get('fxWebp', [])) | set(done))
    json.dump(man, open(man_path, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'fx webp {len(done)}: {before / 1e6:.1f} MB -> {after / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
