#!/usr/bin/env python3
"""전장 각인 사신수 장비의 입은 모습 (2026-12-16, 사용자 "전장 각인 장비가 또 조잡해 보인다"): 투구 넷과 현무불괴갑을 원작 스타일룸의
사신수 아이템으로 (tools/route_gear_assets.py와 같은 길, 설정만 tools/perk_look.json, 나오는 곳 GEAR_DIR/yperk_look_add).
처음 그림은 연 치장 투구(파천·늑대·신장·파수꾼투구)라 14등급 곁에서 작고 평범했고, 현무불괴갑은 연 의복을 칠한 대역이었다.

    perk_look_assets.py fetch GEAR_DIR               원작 착용 렌더 → GEAR_DIR/sinsu_worn/raw (투구는 머리카락 없이 ha=0)
    perk_look_assets.py worn GEAR_DIR YHERO2_SRC     → GEAR_DIR/yperk_look_add/worn/ (레이어 s_mp_pk_<계열>_<부위>, 모든 직업, hd 장도)
    perk_look_assets.py icons GEAR_DIR [REF_DIR]     → GEAR_DIR/yperk_look_add/gicon/ (아이템 그림, 이름으로)

무기(백호무신의창, 현무무신의검, 청룡신검의 다른 열 직업)는 tools/seorabeol_weapon_assets.py --set=wp (GEAR_DIR/yperk_wpn_add).
주작무신의기운은 연 코디 검붉은 주작 날개(9988244)라 따로 만들 것 없음. tools/repack_from_apk.py ycape_add()가 둘을 ymp_add와 같은 꼴로
합친다. 그림은 저장소에 넣지 않는다.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import route_gear_assets as rg  # noqa: E402

rg.mp.CFG = os.path.join(HERE, 'perk_look.json')
rg.mp.OUT = 'yperk_look_add'

if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('fetch', 'worn', 'icons', 'sheet'):
        sys.exit(__doc__)
    {'worn': rg.worn, 'icons': rg.mp.icons, 'sheet': rg.mp.sheet, 'fetch': rg.fetch}[sys.argv[1]](*sys.argv[2:])
