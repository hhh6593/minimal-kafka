#!/usr/bin/env python3
"""마을 늘리기 (2026-12-04, docs/9cha_rules.md "마을 셋"): 국내성 말고 두 마을을 바람의나라 연의 맵 그대로 — 부여성 장터와 그 가게들,
북방 한지 마을과 그 대장간·주막. tools/yeon_town.py가 국내성을 만든 것과 같은 방식(연의 32픽셀 칸과 걷는 칸, 연의 NPC 그림).
국내성 다시 (2026-12-05, docs/9cha_rules.md "국내성 다시, 주막 이불, 부서지는 소품"): 국내성도 여기서, 연의 국내성 맵 가운데(왕궁부터 남문까지,
조각 그림)와 가게 일곱으로. 가게 방의 이불(연의 맵 물체 Baram_blanket, 빌드에 없는 묶음)은 침대 머리 칸으로 이어 그린다(furnish).

    yeon_towns.py DEC_DIR GEAR_DIR [PROP_DIR]       (PROP_DIR: 빌드의 assets/prop, 방의 작은 물체 그림)

DEC_DIR: 연 번들을 푼 곳(tools/yeon_dexor.py). 쓰는 곳: GEAR_DIR/ytown_add/ (repack_from_apk.py ytown_add가 assets/ytown에 넣고
매니페스트 ui.ytown의 areas·folk·towns에 합친다):
  <area>.png, mm_<area>.png      땅 그림(연의 칸)과 작은 지도
  <folk>.png                     마을 사람: 연 NPC 프리팹이 있으면 움직이는 시트(yeon_units.py), 없으면 연 NPC 한 장 그림;
                                 동네 짐승(삽사리·말·소)은 걷는 시트
  index.json                     {"areas": {area: {w, h, tile, cols, rows, walk, spawn, mm}}, "folk": {...},
                                  "towns": {town: {name, hub, spawn, spots, doors, exits, gates, lines}}}

보이는 것 = 맞는 것: 연의 맵은 나무·깃발·항아리 같은 물체를 따로 받는 묶음에 두는데 그 묶음이 없다. 그 물체가 섰던 칸은 연의 걷는 칸에서
막혀 있지만 그림에는 눈밭·흙바닥만 보인다(보이지 않는 벽). 그런 칸(둘레가 다 걷는 칸인 작은 막힌 덩이)은 연다. 장터의 깃발 자리는 대신
(장터의 깃발 자리도: 그 깃발 그림이 없으니 연다.)
"""
import json
import os
import subprocess
import sys

import UnityPy
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yeon_maps  # noqa: E402

T = 32
# area: (bundle, 연 map, crop in tiles (x0, y0, x1, y1) or None for what is drawn)
AREAS = {
    'buyeo': ('Maps.unity3d', 'kow_buyeo_01_00_market', (6, 6, 56, 62)),
    'buyeo_smithy': ('Maps_1201.unity3d', 'kow_buyeo_01_00_smithy', None),
    'buyeo_armor': ('Maps_1201.unity3d', 'kow_buyeo_01_00_armorshop', None),
    'buyeo_jumak': ('Maps_1201.unity3d', 'kow_buyeo_01_00_jumak1', None),
    'buyeo_dress': ('Maps_1201.unity3d', 'kow_buyeo_01_00_dressshop', None),
    'buyeo_shrine': ('Maps_1201.unity3d', 'kow_buyeo_01_00_sunghwangdang_left', None),
    'hanji': ('Maps_1010.unity3d', 'kow_map_coldland_town', (12, 6, 80, 60)),
    'hanji_smithy': ('Maps_1010.unity3d', 'kow_map_coldland_smithy', None),
    'hanji_jumak': ('Maps_1010.unity3d', 'kow_map_coldland_jumak', None),
    # 국내성 (2026-12-05, "국내성 다시"): 연의 국내성 맵 가운데(왕궁부터 남문까지). 연의 kow_map_kucknaesung은 집·나무를 따로 받는 묶음에
    # 두어 이 빌드엔 땅과 물길뿐이다. 같은 국내성을 집까지 칸으로 그린 연의 꿈 속의 국내성(kow_map_kucknaesung_event, 이벤트 맵)을 쓴다:
    # 길·물길·다리·왕궁·장터·남문이 kow_map_kucknaesung과 같은 자리(걷는 칸 92% 일치, x-6, y+5칸 어긋남).
    'gungnae': ('Maps.unity3d', 'kow_map_kucknaesung_event', (42, 96, 164, 240)),
    'gn_smithy': ('Maps_1001.unity3d', 'chip_kow_guknesung_smithy', None),
    'gn_armor': ('Maps_1001.unity3d', 'chip_kow_guknesung_armor', None),
    'gn_jumak': ('Maps_1001.unity3d', 'chip_kow_guknesung_jumakwalsuk', None),
    'gn_dress': ('Maps_1001.unity3d', 'chip_kow_guknesung_dreeshop', None),
    'gn_shrine': ('Maps_1001.unity3d', 'chip_kow_guknesung_sunghwangdang', None),
    'gn_butcher': ('Maps_1001.unity3d', 'chip_kow_guknesung_butcher_shop', None),
    'gn_palace': ('Maps_1001.unity3d', 'chip_kow_guknesung_palace', None),
    # 정파·사파의 본진 (2026-12-11, 사용자 "정파 사파 본진"): 정파의 무림맹은 연의 장안성 정전(kow_china_01_jangan_01_01_place1: 바둑판
    # 바닥, 붉은 융단, 용 병풍 앞 옥좌), 국내성 동쪽 해자 안의 담장 두른 푸른 기와 전각으로 들어간다. 사파의 사도련은 연의
    # 저승 오관대왕전(kow_hell_01_underworld_00_07_ogwandaewang: 검붉은 기둥, 검은 돌바닥, 핏빛 융단), 부여성 장터 남쪽 빈 가게의
    # 가운데 칸으로 들어간다. 둘 다 사냥터·다른 마을이 쓰지 않는 맵.
    'hall_jung': ('Maps_410001.unity3d', 'kow_china_01_jangan_01_01_place1', None),
    'hall_sa': ('Maps_414001.unity3d', 'kow_hell_01_underworld_00_07_ogwandaewang', None),
}
# Tiles (the 연 map's own) kept blocked though open_ghosts opens the lump they are in: a thing drawn in the tiles stands there
# (무림맹: the tall candle stands along the 융단, each in a lump with two tiles of an object not drawn).
SHUT = {'hall_jung': [(c, r) for c in (18, 28) for r in range(22, 43, 4)]}
# A big hub is cut into square pieces (the game draws and keeps only those near the screen): 국내성 is 3904x4608.
CHUNK = {'gungnae': 1024}
MINIMAP = {'buyeo': ('Minimaps.unity3d', 'kow_buyeo_01_00_market_m'), 'hanji': ('Minimaps_1010.unity3d', 'kow_map_coldland_town_m')}

# The townsfolk: prefab (animated, yeon_units.py) or still (연's one NPC picture, Units/Characters/NPC/<still>.png).
FOLK = {
    'b_smith': {'prefab': 'Baram_Unit_305'}, 'b_armor': {'prefab': 'Baram_Unit_307'}, 'b_inn': {'prefab': 'Baram_Unit_302'},
    'b_dress': {'prefab': 'Baram_Unit_306'}, 'b_granny': {'prefab': 'Baram_Unit_308'}, 'b_butcher': {'prefab': 'Baram_Unit_310'},
    'b_peddler': {'still': 'baram_Unit_320'}, 'b_hair': {'still': 'baram_Unit_333'},
    'h_smith': {'still': 'baram_Unit_452'}, 'h_woman': {'still': 'baram_Unit_456'}, 'h_elder': {'still': 'baram_Unit_484'},
    'h_saba': {'still': 'baram_Unit_469'}, 'h_murji': {'still': 'baram_Unit_481'}, 'h_suraeon': {'still': 'baram_Unit_490'},
    'h_sahana': {'still': 'baram_Unit_463'}, 'h_spirit': {'still': 'baram_Unit_457'}, 'h_hairy': {'still': 'baram_Unit_458'},
    # 동네 짐승: 연의 삽사리(Monster_0005), 말(Monster_0007), 소(Monster_0009) — 걷는 시트
    'c_dog': {'prefab': 'Monster_0005'}, 'c_horse': {'prefab': 'Monster_0007'}, 'c_cow': {'prefab': 'Monster_0009'},
    # 국내성: 연의 국내성 사람들 (Units_Npc: 초보사냥터 도우미 346, 국내성 알림판 674, 국내성 궁인 331, 거지 224, 비밀세작의집 도우미 362,
    # 시약상점 백삼 318, 고구려 왕 343, 왕궁 경비병 340). 털보·떼보·왈숙 언니·이쁜이·할머니·순이는 위의 305·307·302·306·308·310 그대로.
    'g_guide': {'still': 'baram_Unit_346'}, 'g_board': {'still': 'Baram_Unit_674'}, 'g_lady': {'still': 'baram_Unit_331'},
    'g_beggar': {'still': 'baram_Unit_201'}, 'g_spy': {'still': 'baram_Unit_362'}, 'g_baeksam': {'still': 'baram_Unit_318'},
    'g_king': {'still': 'baram_Unit_343'}, 'g_pguard': {'still': 'baram_Unit_340'},
    # 본진 (Units_Npc): 무림맹주는 고원 장로(1109, 흰 수염에 지팡이), 맹의 호위는 중국경비대장(808), 제자는 혜천대사(826);
    # 사도련주는 평등대왕(1091, 붉은 얼굴로 옥좌에 앉은), 련의 보초는 암흑왕의방보초(754), 살수는 자객(741)
    'hj_master': {'still': 'Baram_Unit_1109'}, 'hj_guard': {'still': 'Baram_Unit_808'}, 'hj_monk': {'still': 'Baram_Unit_826'},
    'hs_master': {'still': 'Baram_Unit_1091'}, 'hs_guard': {'still': 'Baram_Unit_754'}, 'hs_blade': {'still': 'Baram_Unit_741'},
}

# Each town, in its 연 maps' own pixels (before the crop): where its people stand (role → area, x, y, folk, name), the doors
# from the hub into the houses, the ways out (gates: x, y, tab — the hunting-ground map it opens, or 'town:<id>' for the road
# to another town), the hero's start.
TOWNS = {
    'buyeo': {
        'name': '부여성', 'hub': 'buyeo', 'spawn': ('buyeo', 960, 1730),
        'spots': {
            'smith': ('buyeo_smithy', 400, 288, 'b_smith', '떡쇠'),
            'merchant': ('buyeo_armor', 384, 252, 'b_armor', '뭉치'),
            'inn': ('buyeo_jumak', 416, 424, 'b_inn', '연실이'),
            'coordi': ('buyeo_dress', 384, 320, 'b_dress', '예쁜이'),
            'codex': ('buyeo_shrine', 288, 300, 'b_granny', '성황당 할머니'),
            'clerk': ('buyeo', 1136, 1736, 'clerk', '알림판'),
            'guide': ('buyeo', 848, 1736, 'b_peddler', '장돌뱅이'),
            'hair': ('buyeo_jumak', 416, 276, 'b_hair', '소소'),
            # 사도련주: 오관대왕의 옥좌 자리(연의 NPC_212822)
            'side_sa': ('hall_sa', 832, 600, 'hs_master', '사도련주'),
        },
        # (the market's stalls: each door on the floor in front of a stall's middle)
        'doors': [('buyeo', 560, 448, 'buyeo_smithy', '대장간'), ('buyeo', 1472, 448, 'buyeo_armor', '갑옷점'),
                  ('buyeo', 704, 1024, 'buyeo_dress', '포목상'), ('buyeo', 1312, 1024, 'buyeo_shrine', '성황당'),
                  ('buyeo', 704, 1568, 'buyeo_jumak', '주막'),
                  # (사도련: 주막 옆 빈 가게, 가운데 칸 바닥. 겉보기엔 문 닫은 가게)
                  ('buyeo', 1264, 1620, 'hall_sa', '사도련')],
        # 사도련의 졸개들 (a word only)
        'stalls': [('hall_sa', 704, 1100, 'hs_guard', '사도련 보초', ['볼일 없으면 썩 꺼져라.', '련주님 앞에선 고개를 숙여라.', '여기서 본 건 밖에 나가서 입도 뻥끗하지 마.']),
                   ('hall_sa', 960, 1100, 'hs_guard', '사도련 보초', ['칼 맞기 싫으면 조용히 다녀.', '힘 있는 놈이 곧 법이다.']),
                   ('hall_sa', 1040, 1500, 'hs_blade', '사도련 살수', ['오늘 밤 누군가는 눈을 못 뜨겠지.', '돈만 맞으면 누구든 베어 주지.', '정파 놈들 위선은 보기만 해도 속이 뒤집혀.'])],
        # (마을 길 점검 2026-12-05: 장터는 남문 하나로만 트여 있다. 다른 마을 가는 길도 장터 한가운데가 아니라 남문 안 길 양쪽에)
        'gates': [{'x': 960, 'y': 1850, 'tab': 'world_1', 'label': '남문', 'sub': '대륙 사냥터'},
                  {'x': 1200, 'y': 1776, 'tab': 'town:gungnae', 'label': '국내성 가는 길', 'sub': '마을'},
                  {'x': 784, 'y': 1776, 'tab': 'town:hanji', 'label': '북방 한지 마을', 'sub': '마을'}],
    },
    'hanji': {
        'name': '한지 마을', 'hub': 'hanji', 'spawn': ('hanji', 1554, 1790),
        'spots': {
            'smith': ('hanji_smithy', 400, 384, 'h_smith', '천금장인'),
            'inn': ('hanji_jumak', 768, 352, 'b_inn', '연실이'),
            'merchant': ('hanji', 1152, 1120, 'h_murji', '무르지야'),
            'war': ('hanji', 1728, 448, 'h_elder', '장로 바야스'),
            'clerk': ('hanji', 1664, 1792, 'clerk', '극지방 알림판'),
            'guide': ('hanji', 800, 1088, 'h_woman', '마을여인'),
            'codex': ('hanji', 2112, 1184, 'h_suraeon', '수라언'),
        },
        'doors': [('hanji', 1024, 784, 'hanji_jumak', '주막'), ('hanji', 1440, 576, 'hanji_smithy', '대장간')],
        # (마을 길 점검: 셋이 남쪽 눈밭에 한 줄로 서 있던 것을 제자리로: 눈길은 남동쪽 다리, 얼음 굴은 마을 가운데의 얼음 굴 입구,
        # 부여성 가는 길은 서쪽 끝 돌다리)
        'gates': [{'x': 2192, 'y': 1872, 'tab': 'skybelow', 'label': '눈길', 'sub': '하늘 아래 사냥터'},
                  {'x': 2096, 'y': 816, 'tab': 'hell', 'label': '얼음 굴', 'sub': '지옥 사냥터'},
                  {'x': 720, 'y': 880, 'tab': 'town:buyeo', 'label': '부여성 가는 길', 'sub': '마을'}],
    },
    # 국내성: 연의 자리 그대로. 문은 kow_map_kucknaesung의 @WARP(가게 맵의 나가는 길이 가리키는 OUT 번호: 대장간 2017, 갑옷점 2018,
    # 포목상 2019, 푸줏간 2023, 왈숙 언니네 주막 2009, 좌 성황당 2010, 왕궁 2020)를 꿈 속의 국내성 칸으로 옮긴 곳(x-6칸, y+5칸).
    # 바깥 사람도 연의 NPC 자리(NPC_674 알림판, NPC_346 초보사냥터 도우미, NPC_224 거지, NPC_331 궁인, NPC_362 비밀세작의집 도우미).
    # 나가는 길: 남문(국내성 사냥터), 남문 안 광장의 석상(레이드)·수련장·대륙·환상의 섬, 남문 곁 부여성·한지 마을 가는 길.
    'gungnae': {
        'name': '국내성', 'hub': 'gungnae', 'spawn': ('gungnae', 3712, 7280),
        'spots': {
            'smith': ('gn_smithy', 400, 300, 'b_smith', '털보'),
            'merchant': ('gn_armor', 384, 262, 'b_armor', '떼보'),
            'inn': ('gn_jumak', 416, 424, 'b_inn', '왈숙 언니'),
            'coordi': ('gn_dress', 384, 332, 'b_dress', '이쁜이'),
            'codex': ('gn_shrine', 288, 300, 'b_granny', '성황당 할머니'),
            'war': ('gn_palace', 688, 364, 'g_king', '고구려 왕'),
            'clerk': ('gungnae', 1936, 5628, 'g_board', '국내성 알림판'),
            'guide': ('gungnae', 1968, 6460, 'g_guide', '초보사냥터 도우미'),
            # 무림맹주: 옥좌로 오르는 계단 아래(연의 SAFENPC_210011 조금 위)
            'side_jung': ('hall_jung', 736, 628, 'hj_master', '무림맹주'),
        },
        'doors': [('gungnae', 2112, 4657, 'gn_smithy', '대장간'), ('gungnae', 2784, 6135, 'gn_armor', '갑옷점'),
                  ('gungnae', 2848, 5906, 'gn_dress', '포목상'), ('gungnae', 1504, 4947, 'gn_butcher', '푸줏간'),
                  ('gungnae', 2016, 5587, 'gn_jumak', '주막'), ('gungnae', 1552, 3691, 'gn_shrine', '성황당'),
                  ('gungnae', 3712, 3723, 'gn_palace', '왕궁'),
                  # (무림맹: 동쪽 해자 안, 담장을 두른 푸른 기와 전각의 문. 남문 안 수로 남쪽 전각은 관원과 의뢰 알림판이 선 관아라 피했다)
                  ('gungnae', 4992, 5620, 'hall_jung', '무림맹')],
        # (마을 길 점검 2026-12-05: 길은 길 끝에, 다만 화면 가장자리의 메뉴·작은 지도·이름줄에 가리지 않게 가장자리에서 몇 칸 안쪽. 남문은 성문 아치를 나선 자리, 대륙은 동쪽 큰길 끝, 환상의 섬·부여성은 서쪽 두 길 끝,
        # 한지 마을은 왕궁 서쪽 북쪽 길 끝, 수련장은 광장 서쪽 담장 안 무도장 마당, 석상은 광장 한가운데)
        'gates': [{'x': 3712, 'y': 7600, 'tab': 'gungnae', 'label': '남문', 'sub': '국내성 사냥터'},
                  {'x': 3696, 'y': 6944, 'tab': 'raid', 'label': '영웅의 석상', 'sub': '레이드', 'art': 'statue'},
                  {'x': 2644, 'y': 6784, 'tab': 'training', 'label': '수련장', 'sub': '기술 시험'},
                  {'x': 4944, 'y': 6864, 'tab': 'world_1', 'label': '대륙', 'sub': '동쪽 길, 사냥터'},
                  {'x': 1648, 'y': 5040, 'tab': 'world_4', 'label': '환상의 섬', 'sub': '서쪽 포구 길, 사냥터'},
                  {'x': 1648, 'y': 5264, 'tab': 'town:buyeo', 'label': '부여성 가는 길', 'sub': '서쪽 길, 마을'},
                  {'x': 2320, 'y': 3312, 'tab': 'town:hanji', 'label': '북방 한지 마을', 'sub': '북쪽 길, 마을'}],
        # the stall folk and the town's own (a word only): area, x, y, look, name, lines
        'stalls': [('gungnae', 2640, 5660, 'g_beggar', '거지', ['배가... 고파요...', '이렇게 반짝반짝 빛나는 돌은 어디에 쓰는걸까...', '우리 강아지 진동이는 잘 있을까?']),
                   ('gungnae', 3792, 3804, 'g_lady', '국내성 궁인', ['국내성 왕궁에 오신 걸 환영합니다!', '위로 올라가면 왕궁이랍니다.']),
                   ('gungnae', 4560, 7324, 'g_spy', '비밀세작의집 도우미', ['여기는 비밀세작의집 가는 길이오.', '높은 수행자라야 버틸 수 있는 곳이지.']),
                   ('gungnae', 2384, 6172, 'g_baeksam', '백삼', ['우리 백씨 형제 상점이 고구려에서 제일 잘나가는 시약상점이지!']),
                   ('gn_butcher', 400, 356, 'b_butcher', '순이', ['오늘은 왠지 화채가 먹고 싶은걸요?', '제가 옥이보다 더 예쁘죠?']),
                   ('gn_palace', 480, 524, 'g_pguard', '왕궁 경비병', ['국내성 왕궁에 오신 걸 환영합니다.', '왕궁 안에선 소란을 삼가 주시기 바랍니다.']),
                   ('gn_palace', 896, 524, 'g_pguard', '왕궁 경비병', ['왕궁 안에선 소란을 삼가 주시기 바랍니다.']),
                   ('gn_palace', 480, 812, 'g_pguard', '왕궁 경비병', ['국내성 왕궁에 오신 걸 환영합니다.']),
                   ('gn_palace', 896, 812, 'g_pguard', '왕궁 경비병', ['왕궁 안에선 소란을 삼가 주시기 바랍니다.']),
                   # 무림맹: 계단 양옆의 호위(연의 중국경비대장 자리 NPC_210009·210010), 융단 곁의 제자
                   ('hall_jung', 576, 652, 'hj_guard', '무림맹 호위무사', ['맹주님을 뵈러 왔소? 예를 갖추시오.', '맹 안에서는 칼을 뽑지 마시오.']),
                   ('hall_jung', 896, 652, 'hj_guard', '무림맹 호위무사', ['요즘 사도련 무리가 부쩍 설친다더군.', '협의를 지키는 자라면 언제든 환영이오.']),
                   ('hall_jung', 448, 1180, 'hj_monk', '무림맹 제자', ['아미타불. 먼 길 오셨습니다.', '수련은 하루도 거르면 안 된다고 배웠지요.', '맹주님께선 공을 세운 이를 잊지 않으십니다.'])],
        # the gate guards (연's 고구려 병사·경비대장 figures, war_g1·war_g2·war_cap1 of the build's units), standing
        'guards': [('gungnae', 3648, 7328, 'war_g1', '고구려 병사'), ('gungnae', 3808, 7328, 'war_g2', '고구려 병사'),
                   ('gungnae', 3888, 7280, 'war_cap1', '경비대장'),
                   ('gungnae', 3600, 4816, 'war_g2', '고구려 병사'), ('gungnae', 3824, 4816, 'war_g1', '고구려 병사')],
        # where the passers-by walk: the main streets (event-map tiles x0, y0, x1, y1), south of the palace
        # (꿈 속의 국내성은 이벤트 동안 안뜰 계단(왕궁 정전 앞) 한 줄을 막아 두었다: kow_map_kucknaesung처럼 연다)
        'fix': [('open', 113, 123, 119, 123)],
        'roads': [(80, 196, 150, 231), (44, 158, 100, 200), (95, 148, 140, 160), (100, 200, 150, 215), (78, 150, 100, 196)],
    },
}
# 연's own idle words of each, kept for the folk's chatter (Units_Npc IdleText); the 장돌뱅이's etc.
LINES = {
    'b_smith': ['이런 장비는 처음 보는군!', '좋은 장비는 날 더 기쁘게 하지!'],
    'b_armor': ['무기도 중요하지만 갑옷도 매우 중요하죠!', '갑옷 바꿀 때가 되신 것 같은데요?'],
    'b_inn': ['바쁜데 왜 자꾸 귀찮게 하고 그래.', '따끈한 국밥 한 그릇 말아 드시겠어요?'],
    'b_dress': ['강력한 갑옷이 준비되어있답니다', '저는 고급 비단으로만 갑옷을 만들고 있답니다'],
    'b_granny': ['다들 정직하고 올바르게 살아야 한다.', '착하고 착한 영혼은 깨끗하고 투명하지.'],
    'b_peddler': ['날마다 서는 장이 아니라네.'],
    'b_hair': ['오늘은 머리하기 딱 좋은 날이야!'],
    'g_guide': ['여기는 초보사냥터입니다.', '초보자에게 적합한 던전으로 6레벨부터 7레벨까지 사냥하기에 좋습니다.'],
    'g_king': ['고구려의 앞날이 그대들 손에 달렸노라.'],
}
GUARD_LINES = ['성 밖엔 요괴가 들끓으니 조심하시오.', '수상한 자는 들이지 않소.', '남문은 해가 지면 닫히오.', '왕궁 쪽으론 함부로 가지 마시오.']


def crop_area(dec, bundle, name, crop):
    data, _ = yeon_maps.load_map(os.path.join(dec, bundle), name)
    W, H = data['width'], data['height']
    full = yeon_maps.render(os.path.join(dec, bundle), name)
    if crop is None:
        b = full.getchannel('A').getbbox()
        crop = (b[0] // T, b[1] // T, -(-b[2] // T), -(-b[3] // T))
    x0, y0, x1, y1 = crop
    img = full.crop((x0 * T, y0 * T, x1 * T, y1 * T))
    bg = Image.new('RGBA', img.size, (0, 0, 0, 255))
    img = Image.alpha_composite(bg, img).convert('RGB')
    mv = data['movables']
    walk = [[bool(mv[y * W + x]) for x in range(x0, x1)] for y in range(y0, y1)]
    objs = [(m['name'], m['x'] - x0 * T, m['y'] - y0 * T) for m in data['mapObjects']]
    return img, walk, (x0 * T, y0 * T), objs


def open_ghosts(walk, keep):
    """The blocked tiles of an object 연 draws from a pack we do not have: small blocked lumps (at most 3 tiles) every side
    of which is open ground. (keep: tiles to leave blocked — a prop is drawn on them here.)"""
    R, C = len(walk), len(walk[0])
    seen = [[False] * C for _ in range(R)]
    opened = 0
    for y in range(R):
        for x in range(C):
            if walk[y][x] or seen[y][x]:
                continue
            comp, q, ok = [], [(x, y)], True
            seen[y][x] = True
            while q:
                cx, cy = q.pop()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if not (0 <= nx < C and 0 <= ny < R):
                        ok = False
                        continue
                    if not walk[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        q.append((nx, ny))
                if len(comp) > 3:
                    ok = False
            if ok and len(comp) <= 3 and not any(c in keep for c in comp):
                for cx, cy in comp:
                    walk[cy][cx] = True
                    opened += 1
    return opened


def reach(walk, start):
    R, C = len(walk), len(walk[0])
    sx, sy = start
    seen = [[False] * C for _ in range(R)]
    seen[sy][sx] = True
    q = [(sx, sy)]
    while q:
        x, y = q.pop()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < C and 0 <= ny < R and walk[ny][nx] and not seen[ny][nx]:
                seen[ny][nx] = True
                q.append((nx, ny))
    return seen


def bed_bottom(top):
    """The lower half of a bed (31 rows) made from its upper tile pair (64x32, the headboard, pillows and the blanket's top):
    the blanket carried on (its rows 22~31 twice), its hem (rows 19~21 turned over), the mattress rim (rows 13~18 turned
    over) and the frame (rows 0~1). 연 draws the blanket as a map object (Baram_blanket1/2) from a pack the build lacks, so its
    beds stood cut in half at the tile's edge (사용자 2026-12-05 "이불은 반쯤 잘려 있고")."""
    t = top.convert('RGBA')
    rows = [t.crop((0, r, 64, r + 1)) for r in range(32)]
    order = list(range(22, 32)) * 2 + [21, 20, 19] + list(range(18, 12, -1)) + [1, 0]
    out = Image.new('RGBA', (64, len(order)), (0, 0, 0, 0))
    for i, r in enumerate(order):
        out.paste(rows[r], (0, i))
    # a soft crease across the blanket's middle (its own colours, a shade darker), so it reads as cloth
    px = out.load()
    for x in range(7, 57):
        r, g, b, a = px[x, 9]
        px[x, 9] = (int(r * 0.82), int(g * 0.82), int(b * 0.82), a)
    return out


_BEDS = {}


def bed_tops(dec):
    """연's two bed heads (teal 이불 1, many-coloured 이불 2) off 국내성's 왈숙 언니네 주막, for a room that has no bed tiles."""
    if not _BEDS:
        full = yeon_maps.render(os.path.join(dec, 'Maps_1001.unity3d'), 'chip_kow_guknesung_jumakwalsuk')
        _BEDS['Baram_blanket1'] = full.crop((320, 288, 384, 320))
        _BEDS['Baram_blanket2'] = full.crop((896, 288, 960, 320))
    return _BEDS


# 연's other room objects from the pack the build lacks, drawn with the build's own small props (assets/prop/), standing on the
# tile 연 blocks for them: a crock for the jar, a stone for the stones. (The smithies' kow_smifire is the fire over the forge's
# coals, which the tiles already draw; the 상 tables and the flag have no picture here: their tile is opened, open_ghosts.)
ROOM_PROPS = {'kow_obj_jar7': 'jar1', 'kow_obj_stone45': 'field2_stone', 'kow_obj_stone26': 'field2_stone'}


def furnish(dec, img, walk, objs, prop_dir):
    """The room's beds whole, and the small objects 연 draws apart. Returns the tiles drawn on (kept blocked)."""
    keep = set()
    for name, x, y in objs:
        name = name.replace('.txt', '')
        if name.startswith('Baram_blanket'):
            tx, ty = x // T, y // T - 1
            top = img.crop((tx * T, ty * T, tx * T + 64, ty * T + 32)).convert('RGBA')
            # a room with 연's bed heads in its tiles keeps them; one without (한지 마을's) takes 국내성's
            ref = bed_tops(dec)[name].convert('RGB')
            if _diff(top.convert('RGB'), ref) > 40:
                img.paste(ref, (tx * T, ty * T))
                top = ref
            low = bed_bottom(top)
            base = img.crop((tx * T, ty * T + 32, tx * T + 64, ty * T + 32 + low.height)).convert('RGBA')
            base.alpha_composite(low)
            img.paste(base.convert('RGB'), (tx * T, ty * T + 32))
        elif name in ROOM_PROPS and prop_dir:
            pp = os.path.join(prop_dir, ROOM_PROPS[name] + '.png')
            if not os.path.isfile(pp):
                continue
            pr = Image.open(pp).convert('RGBA')
            tx, ty = x // T, y // T
            cx, by = tx * T + T // 2, ty * T + T - 4
            base = img.convert('RGBA')
            base.alpha_composite(pr, (cx - pr.width // 2, by - pr.height))
            img.paste(base.convert('RGB'))
            keep.add((tx, ty))
    return keep


def _diff(a, b):
    import numpy as np
    return float(np.abs(np.asarray(a, dtype=np.int16) - np.asarray(b, dtype=np.int16)).mean())


def main():
    dec, gear = sys.argv[1:3]
    prop_dir = sys.argv[3] if len(sys.argv) > 3 else None  # the build's assets/prop (a room's small objects)
    out = os.path.join(gear, 'ytown_add')
    os.makedirs(out, exist_ok=True)
    areas, shift, walks, objs_of = {}, {}, {}, {}
    hubs = {t['hub'] for t in TOWNS.values()}
    full_of = {}
    for key, (bundle, name, crop) in AREAS.items():
        img, walk, off, objs = crop_area(dec, bundle, name, crop)
        if key not in hubs:
            keep = furnish(dec, img, walk, objs, prop_dir)
            n = open_ghosts(walk, keep)
            if n:
                print(f'{key}: opened {n} tiles under objects not drawn')
            for c, r in SHUT.get(key, []):
                walk[r - off[1] // T][c - off[0] // T] = False
        areas[key] = {'w': img.width, 'h': img.height, 'tile': T, 'cols': len(walk[0]), 'rows': len(walk)}
        if key in CHUNK:
            c = CHUNK[key]
            for f in os.listdir(out):
                if f.startswith(key + '_') and f[len(key) + 1:len(key) + 2].isdigit():
                    os.remove(os.path.join(out, f))
            for cy in range(0, img.height, c):
                for cx in range(0, img.width, c):
                    img.crop((cx, cy, min(img.width, cx + c), min(img.height, cy + c))).save(
                        os.path.join(out, f'{key}_{cx // c}_{cy // c}.png'), optimize=True)
            areas[key]['chunk'] = c
            full_of[key] = img
            if os.path.isfile(os.path.join(out, key + '.png')):
                os.remove(os.path.join(out, key + '.png'))
        else:
            img.save(os.path.join(out, key + '.png'), optimize=True)
        shift[key], walks[key], objs_of[key] = off, walk, objs
    at = lambda a, x, y: [x - shift[a][0], y - shift[a][1]]

    towns = {}
    for tid, t in TOWNS.items():
        hub = t['hub']
        ox, oy = shift[hub][0] // T, shift[hub][1] // T
        for kind, x0, y0, x1, y1 in t.get('fix', []):
            for yy in range(y0, y1 + 1):
                for xx in range(x0, x1 + 1):
                    walks[hub][yy - oy][xx - ox] = kind == 'open'
        n = open_ghosts(walks[hub], set())
        print(f'{tid}: opened {n} tiles under objects not drawn')
        exits = {}
        for d in t['doors']:
            room = d[3]
            warps = [(x, y) for nm, x, y in objs_of[room] if nm.startswith('@WARP')]
            x, y = max(warps, key=lambda w: w[1])
            exits[room] = {'x': x + 16, 'y': y + 8}
        sp = t['spawn']
        towns[tid] = {
            'name': t['name'], 'hub': hub, 'spawn': at(*sp),
            'spots': {r: {'area': a, 'x': at(a, x, y)[0], 'y': at(a, x, y)[1], 'look': lk, 'name': nm}
                      for r, (a, x, y, lk, nm) in t['spots'].items()},
            'doors': [{'area': a, 'x': at(a, x, y)[0], 'y': at(a, x, y)[1], 'to': to, 'label': lb} for a, x, y, to, lb in t['doors']],
            'exits': exits,
            'gates': [{**g, 'x': at(hub, g['x'], g['y'])[0], 'y': at(hub, g['x'], g['y'])[1]} for g in t['gates']],
        }
        # (마을 길 점검: a door's warp lies on the house's front wall in 연; its swirl and plate go on the step in front of it, the
        # first open tile below, so it stands on ground the hero walks and is seen whole)
        for d in towns[tid]['doors']:
            w = walks[d['area']]
            tx, ty = int(d['x'] // T), int((d['y'] - 2) // T)
            for k in range(4):
                if 0 <= ty + k < len(w) and w[ty + k][tx]:
                    break
            else:
                k = 0
            if k:
                d['y'] = (ty + k) * T + T // 2 + 4
        if t.get('stalls'):
            towns[tid]['stalls'] = [{'area': a, 'x': at(a, x, y)[0], 'y': at(a, x, y)[1], 'look': lk, 'name': nm, 'lines': ls}
                                    for a, x, y, lk, nm, ls in t['stalls']]
        if t.get('guards'):
            towns[tid]['guards'] = [{'area': a, 'x': at(a, x, y)[0], 'y': at(a, x, y)[1], 'unit': u, 'name': nm, 'lines': GUARD_LINES}
                                    for a, x, y, u, nm in t['guards']]
        if t.get('roads'):
            ox, oy = shift[hub][0] // T, shift[hub][1] // T
            towns[tid]['roads'] = [[x0 - ox, y0 - oy, x1 - ox, y1 - oy] for x0, y0, x1, y1 in t['roads']]
        # every spot, door and gate reachable from the start (보이는 것 = 맞는 것: nothing stands in a wall)
        for a in sorted({hub} | {d[3] for d in t['doors']}):
            if a == hub:
                st = towns[tid]['spawn']
            else:
                st = [towns[tid]['exits'][a]['x'], towns[tid]['exits'][a]['y'] - 40]
            sx, sy = int(st[0] // T), int(st[1] // T)
            if not walks[a][sy][sx]:
                raise SystemExit(f'{tid}/{a}: start {st} is a wall')
            R = reach(walks[a], (sx, sy))
            pts = [(s['x'], s['y'] + 30, 'spot ' + r) for r, s in towns[tid]['spots'].items() if s['area'] == a]
            pts += [(d['x'], d['y'], 'door ' + d['to']) for d in towns[tid]['doors'] if d['area'] == a]
            pts += [(g['x'], g['y'], 'gate ' + g['label']) for g in towns[tid]['gates']] if a == hub else []
            pts += [(s['x'], s['y'] + 30, 'stall ' + s['name']) for s in towns[tid].get('stalls', []) if s['area'] == a]
            pts += [(s['x'], s['y'] + 30, 'guard ' + s['name']) for s in towns[tid].get('guards', []) if s['area'] == a]
            for px, py, what in pts:
                tx, ty = int(px // T), int(py // T)
                ok = any(R[yy][xx] for yy in range(max(0, ty - 1), min(len(R), ty + 2)) for xx in range(max(0, tx - 1), min(len(R[0]), tx + 2)))
                if not ok:
                    print(f'  WARN {tid}/{a}: {what} at {px},{py} not reachable')
        areas[hub]['spawn'] = towns[tid]['spawn']
    for key in areas:
        areas[key]['walk'] = [''.join('.' if c else '#' for c in row) for row in walks[key]]
        areas[key].setdefault('spawn', [areas[key]['w'] // 2, areas[key]['h'] // 2])

    # folk
    units = os.path.join(dec, 'Units.unity3d')
    anim = {k: {'prefab': v['prefab'], 'name': k} for k, v in FOLK.items() if 'prefab' in v}
    match = os.path.join(out, 'folk_match.json')
    json.dump(anim, open(match, 'w', encoding='utf-8'), ensure_ascii=False)
    subprocess.run([sys.executable, '-I', os.path.join(HERE, 'yeon_units.py'), units, match, out], check=True, stdout=subprocess.DEVNULL)
    sheets = json.load(open(os.path.join(out, 'index.json'), encoding='utf-8'))
    os.remove(match)
    os.remove(os.path.join(out, 'index.json'))
    folk = {}
    for role, s in sheets.items():
        cw, ch = s['cell']
        if role.startswith('c_'):
            # 동네 짐승: every row, as yunit sheets are (walk/idle by facing)
            folk[role] = {'cell': s['cell'], 'foot': s['foot'], 'anims': s['anims']}
            continue
        a = s['anims'].get('idle_down') or next(iter(s['anims'].values()))
        sheet = Image.open(os.path.join(out, role + '.png'))
        box = sheet.crop((0, a['row'] * ch, cw, (a['row'] + 1) * ch)).getchannel('A').getbbox()
        foot = [cw // 2, box[3] - 1] if box else s['foot']
        # only the idle row is kept (the rest of the sheet is never drawn in town)
        sheet.crop((0, a['row'] * ch, sheet.width, (a['row'] + 1) * ch)).save(os.path.join(out, role + '.png'), optimize=True)
        folk[role] = {'cell': s['cell'], 'foot': foot, 'row': 0, 'n': a['n'], 'ms': a['ms']}
    want = {v['still'].lower(): k for k, v in FOLK.items() if 'still' in v}
    for o in UnityPy.load(units).objects:
        if o.type.name != 'Texture2D':
            continue
        n = o.peek_name().lower()
        if n in want and want[n] not in folk:
            im = o.read().image.convert('RGBA')
            im = im.crop(im.getbbox())
            im.save(os.path.join(out, want[n] + '.png'))
            folk[want[n]] = {'cell': list(im.size), 'foot': [im.width // 2, im.height - 2], 'row': 0, 'n': 1, 'ms': 1000}
    missing = set(FOLK) - set(folk)
    if missing:
        print('WARN folk missing', sorted(missing))

    # minimaps: 연's own where there is one, else the area drawn small; at most 180 px across
    for key in areas:
        mm = None
        if key in MINIMAP:
            b, nm = MINIMAP[key]
            p = os.path.join(dec, b)
            if os.path.isfile(p):
                for o in UnityPy.load(p).objects:
                    if o.type.name == 'Texture2D' and o.peek_name() == nm:
                        full = o.read().image.convert('RGB')
                        data, _ = yeon_maps.load_map(os.path.join(dec, AREAS[key][0]), AREAS[key][1])
                        k = full.width / (data['width'] * T)
                        ox, oy = shift[key]
                        mm = full.crop((round(ox * k), round(oy * k), round((ox + areas[key]['w']) * k), round((oy + areas[key]['h']) * k)))
        if mm is None:
            mm = full_of[key] if key in full_of else Image.open(os.path.join(out, key + '.png'))
        z = 180 / max(mm.size)
        mm = mm.resize((round(mm.width * z), round(mm.height * z)), Image.LANCZOS)
        mm.save(os.path.join(out, 'mm_' + key + '.png'))
        areas[key]['mm'] = [mm.width, mm.height]

    for tid in towns:
        towns[tid]['lines'] = {k: v for k, v in LINES.items()}
    index = {'areas': areas, 'folk': folk, 'towns': towns}
    json.dump(index, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('areas', {k: (v['w'], v['h']) for k, v in areas.items()}, 'folk', sorted(folk))


if __name__ == '__main__':
    main()
