#!/usr/bin/env python3
"""이름난 장비 (투구·갑옷·방패, web/js/helms.js)의 아이콘: 원작 아이템 렌더를 연 아이콘 틀에 (fetch_icons.normalise).

    helm_assets.py icons GEAR_DIR [REF_DIR]

GEAR_DIR/yhelm_add/gicon/<이름 hex>.png + index.json {이름: 파일} (tools/repack_from_apk.py yhelm_add가 assets/gicon과 매니페스트 gicon에 넣음).
입은 모습은 연의 비슷한 코디(helms.js base)라 레이어는 만들지 않는다.
"""
import json
import os
import subprocess
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def icons(gear, refdir=None):
    sys.path.insert(0, HERE)
    import fetch_gear
    import fetch_icons
    js = "import('./web/js/items.js').then(m => console.log(JSON.stringify(m.helmPictures())))"
    names = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, 'yhelm_add', 'gicon')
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


if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] != 'icons':
        sys.exit(__doc__)
    icons(*sys.argv[2:])
