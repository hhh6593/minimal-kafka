#!/usr/bin/env python3
"""끝판 갈래 무기 (2026-12-15, 사용자 "무기류는 넣은게 없나보네"; web/js/routes.js ROUTE_WEAPONS)의 그림:
원작 스타일룸의 무기 33점(갈래 셋 × 11직업)을 그 직업 연 영웅의 무기 자리에 (tools/myeongpum_assets.py와 같은 길, 설정만 tools/route_weapons.json).

    route_weapon_assets.py fetch GEAR_DIR                  원작 착용 렌더 → GEAR_DIR/sinsu_worn/raw
    route_weapon_assets.py worn GEAR_DIR YHERO2_SRC        → GEAR_DIR/yroute_add/worn/ (레이어 s_mp_rt_*, 그 직업의 몸틀 한 무리에만)
    route_weapon_assets.py icons GEAR_DIR [REF_DIR]        → GEAR_DIR/yroute_add/gicon/
    route_weapon_assets.py sheet GEAR_DIR OUT.png          모아 보기
    ... --set=yw                                           영웅의 무기 줄 (web/js/heroline.js; tools/hero_weapons.json → GEAR_DIR/yhero_wpn_add,
                                                           레이어 s_mp_yw_*): 위 명령 어디에나 붙임

명품의 무기와 달리 코디가 아니라 그 직업만 드는 장비라, 몸틀 무리(GROUPS_LOOSE: 아홉 직업, 격투가, 궁사)마다 그 무리 직업의 무기만 만든다.
무기는 테두리 빛(rim·aura)이 1배 장에 맞춰 있어 두 배 장(--hd=2)은 만들지 않는다(myeongpum_assets.py worn과 같음).
tools/repack_from_apk.py ycape_add()가 yroute_add·yhero_wpn_add를 ymp_add와 같은 꼴로 합친다. 그림은 저장소에 넣지 않는다.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import myeongpum_assets as mp  # noqa: E402

# 무기 묶음: --set=<키> (없으면 rt). 설정 파일과 GEAR_DIR 아래 나오는 곳
SETS = {'rt': ('route_weapons.json', 'yroute_add'), 'yw': ('hero_weapons.json', 'yhero_wpn_add')}


def worn(gear, src, *argv):
    """mp.worn once per body-frame group, with only the pieces of that group's classes (the index is merged: --pieces)."""
    groups = dict(mp.GROUPS_LOOSE)
    only = next((set(a.split('=', 1)[1].split(',')) for a in argv if a.startswith('--pieces=')), None)
    rest = [a for a in argv if not a.startswith('--pieces=')]
    for g, members in groups.items():
        keys = [k for k, c in mp.pieces().items() if c['cls'] in members and (not only or k in only)]
        if not keys:
            continue
        mp.GROUPS_LOOSE = {g: members}
        mp.worn(gear, src, *rest, '--pieces=' + ','.join(keys))
    mp.GROUPS_LOOSE = groups


if __name__ == '__main__':
    pick = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--set=')), 'rt')
    args = [a for a in sys.argv if not a.startswith('--set=')]
    if len(args) < 3 or args[1] not in ('fetch', 'worn', 'icons', 'sheet') or pick not in SETS:
        sys.exit(__doc__)
    mp.CFG, mp.OUT = os.path.join(HERE, SETS[pick][0]), SETS[pick][1]
    {'worn': worn, 'icons': mp.icons, 'sheet': mp.sheet, 'fetch': mp.fetch}[args[1]](*args[2:])
