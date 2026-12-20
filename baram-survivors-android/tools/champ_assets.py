#!/usr/bin/env python3
"""패자의 황금 한 벌 (2026-12-13, 사용자 "보상체계도 수립해봐 장비를 더 추가해도 좋음 챔피언을 위한 무언가")의 그림:
원작 스타일룸의 패자황금투구·패자황금신복·황금빛망또를 11직업 연 영웅에 (tools/myeongpum_assets.py와 같은 길, 설정만 tools/champ_gear.json).

    champ_assets.py fetch GEAR_DIR                  원작 착용 렌더 → GEAR_DIR/sinsu_worn/raw
    champ_assets.py worn GEAR_DIR YHERO2_SRC        → GEAR_DIR/ychamp_add/worn/ (레이어 s_mp_pj_*, 모든 직업)
    champ_assets.py icons GEAR_DIR [REF_DIR]        → GEAR_DIR/ychamp_add/gicon/
    champ_assets.py sheet GEAR_DIR OUT.png          모아 보기

tools/repack_from_apk.py ycape_add()가 ychamp_add를 ymp_add와 같은 꼴로 합친다. 그림은 저장소에 넣지 않는다.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import myeongpum_assets as mp  # noqa: E402

mp.CFG = os.path.join(HERE, 'champ_gear.json')
mp.OUT = 'ychamp_add'


def fetch(gear):
    """mp.fetch, then the helmets again without ha=1: the avatar server's ha=1 (머리카락 보이기) draws the hair over a full helmet
    and leaves the 패자황금투구 out altogether (its render was the plain figure's)."""
    import urllib.parse
    import urllib.request
    import sinsu_worn as sw
    raw = mp.fetch(gear)
    for c in mp.pieces().values():
        if c['kind'] != 'helmet':
            continue
        for cd in range(4):
            for mt in (1, 2, 3, 4):
                with urllib.request.urlopen(f"{sw.COORDI}?cd={cd}&mt={mt}&ha=0&bt=0&pi={urllib.parse.quote(c['item'])}", timeout=40) as r:
                    data = r.read()
                if data.startswith(b'GIF'):
                    open(os.path.join(raw, f"{sw.rawkey(c['item'])}_{cd}_{mt}.gif"), 'wb').write(data)

if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('fetch', 'worn', 'icons', 'sheet'):
        sys.exit(__doc__)
    {'worn': mp.worn, 'icons': mp.icons, 'sheet': mp.sheet, 'fetch': fetch}[sys.argv[1]](*sys.argv[2:])
