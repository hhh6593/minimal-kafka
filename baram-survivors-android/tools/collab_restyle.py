"""콜라보 무기 다시 칠하기 (2026-12-10, 사용자 "외부 리소스를 참고해서 기존 무기 베이스에 연이든 원본게임든 참고해서 콜라보무기 디자인은 맞춰야지").

원작 스타일룸 무기 하나(egg.js collab의 base: 모양이 가장 닮은 것)를 바탕으로, 그 콜라보 무기의 원작 색 배치대로 부분마다 다시 칠한다.
픽셀마다 색 갈래(무채색 / 색상 범위)를 보고, 그 갈래를 밝기 → 새 색의 그러데이션(ramp)으로 바꾼다 — 밝기 단계(명암, 외곽선, 반짝임)는
원작 그대로라 연의 픽셀 그림 결이 남고, 손에 든 모든 방향·동작 칸(tools/seorabeol_weapon_assets.py worn)과 아이콘에 똑같이 쓰인다.

STYLES[key] = [(갈래, ramp), ...] — 갈래: 'gray'(채도 0.18 아래), (h0, h1)(색상 도, 채도 0.18 이상; h0 > h1이면 0도를 넘어 감),
'all'; (h0, h1, l0, l1)은 밝기도 그 사이만. 앞의 갈래가 먼저 잡는다. ramp: [(밝기 0~1, (r, g, b)), ...]. 외곽선(가장 센 채널이 0.16 아래)은 그대로.
"""
import numpy as np

# 참고한 원작 디자인 (색·모양만, 그림은 원작 스타일룸 무기를 다시 칠한 것):
#  탄지로 일륜도 — 칠흑 칼날에 날 끝만 희게 빛남, 검은 바퀴 모양 둥근 날밑, 검은 손잡이 끈 (바탕: 흑월도 — 술 없는 일본도)
#  젠이츠 일륜도 — 칼날에 칼 길이를 따라 노란 번개 무늬(날 쪽 지그재그 띠), 금빛 날밑, 흰 끈 손잡이 (바탕: 흑월도, 탄지로와 같은 일본도)
#  이노스케 쌍일륜도 — 돌에 쳐서 일부러 이를 빠뜨린 톱날 일본도, 쪽빛 도는 잿빛(옅은 하늘빛) 칼날 (바탕: 혈마흑영패도 — 톱니 가는 칼)
#  철쇄아 (변신) — 짐승 송곳니 같은 넓고 흰 칼날, 날밑에 흰 털 뭉치, 낡은 검은 손잡이 (바탕: 천인절단도 — 휜 넓은 칼)
#  참월 (시해, 길이가 이치고 키만 함) — 날밑 없는 커다란 식칼 꼴, 검은 칼몸에 은빛 날, 흰 천 감은 자루 (바탕: 참마도)
#  유운 (주술회전) — 붉은 세 마디 곤, 마디 끝은 검은 쇠, 고리·사슬로 이음 (바탕: 반룡곤 — 마디 곤)
#  풍마수리검 (나루토) — 네 날 접는 큰 표창, 거무스름한 강철 (바탕: 청월표창)
BLACK_BLADE = [(0.1, (12, 12, 18)), (0.5, (28, 28, 38)), (0.75, (48, 50, 64)), (0.9, (86, 90, 110)), (1.0, (150, 156, 180))]
BLACK = [(0.1, (10, 10, 12)), (0.5, (28, 28, 32)), (0.8, (60, 60, 66)), (1.0, (110, 110, 118))]
TEAL_BLACK = [(0.1, (8, 16, 18)), (0.5, (22, 44, 48)), (0.8, (40, 80, 84)), (1.0, (90, 140, 140))]
SILVER_GOLD = [(0.1, (70, 50, 10)), (0.4, (200, 160, 30)), (0.65, (250, 214, 60)), (0.85, (255, 240, 140)), (1.0, (255, 255, 236))]
GOLD = [(0.1, (60, 36, 6)), (0.4, (180, 120, 20)), (0.65, (244, 196, 40)), (0.85, (255, 232, 100)), (1.0, (255, 252, 210))]
WHITE_WRAP = [(0.1, (60, 56, 50)), (0.45, (170, 164, 150)), (0.75, (232, 228, 216)), (1.0, (255, 255, 250))]
INDIGO_STEEL = [(0.1, (20, 24, 40)), (0.4, (70, 80, 108)), (0.65, (120, 132, 160)), (0.85, (176, 186, 206)), (1.0, (236, 240, 250))]
INDIGO = [(0.1, (12, 14, 30)), (0.45, (36, 40, 80)), (0.75, (64, 72, 128)), (1.0, (120, 130, 190))]
FANG = [(0.1, (70, 60, 50)), (0.4, (196, 188, 170)), (0.7, (238, 234, 222)), (1.0, (255, 255, 252))]
FUR = [(0.1, (90, 80, 66)), (0.45, (214, 204, 180)), (0.75, (246, 240, 226)), (1.0, (255, 255, 255))]
OLD_HILT = [(0.1, (16, 12, 10)), (0.5, (44, 34, 30)), (0.8, (84, 66, 54)), (1.0, (140, 116, 96))]
CLEAVER = [(0.1, (10, 10, 14)), (0.35, (26, 26, 32)), (0.6, (48, 48, 58)), (0.78, (140, 144, 158)), (1.0, (240, 244, 255))]
CRIMSON = [(0.1, (40, 4, 8)), (0.4, (140, 16, 24)), (0.7, (214, 40, 40)), (1.0, (255, 140, 120))]
STEEL = [(0.1, (12, 14, 18)), (0.4, (56, 60, 70)), (0.7, (118, 124, 136)), (0.88, (186, 192, 204)), (1.0, (240, 244, 250))]
BRIGHT_STEEL = [(0.1, (70, 74, 86)), (0.45, (160, 166, 180)), (0.75, (214, 218, 228)), (1.0, (252, 252, 255))]
HAKAI = [(0.1, (8, 14, 46)), (0.45, (26, 64, 160)), (0.75, (70, 160, 250)), (1.0, (220, 250, 255))]  # (아카자: 쪽빛 권갑에 푸른 불빛)
GREEN = [(0.1, (6, 30, 14)), (0.4, (20, 110, 50)), (0.7, (60, 190, 90)), (1.0, (190, 255, 200))]
FLAME = [(0.1, (60, 10, 4)), (0.4, (200, 60, 10)), (0.7, (250, 150, 30)), (1.0, (255, 240, 160))]
DARK_STEEL = [(0.1, (8, 8, 10)), (0.5, (34, 36, 42)), (0.8, (70, 74, 84)), (1.0, (130, 136, 148))]
WATER_TRAIL = [(0.1, (10, 40, 120)), (0.45, (30, 110, 230)), (0.75, (110, 190, 255)), (1.0, (230, 248, 255))]
YELLOW_TRAIL = [(0.1, (90, 60, 0)), (0.45, (230, 180, 20)), (0.75, (255, 226, 80)), (1.0, (255, 252, 210))]
BLACK_RED = [(0.1, (14, 8, 10)), (0.45, (40, 22, 26)), (0.7, (110, 26, 34)), (1.0, (190, 50, 60))]  # (탄지로: 검은 손잡이 끈 사이 검붉은 마름모)
ZEN_BLADE = [(0.1, (16, 14, 10)), (0.45, (40, 36, 30)), (0.7, (120, 100, 40)), (0.88, (240, 200, 50)), (1.0, (255, 246, 170))]  # (검은 날에 노란 번개빛 날)
FLAME_BLADE = [(0.1, (40, 6, 4)), (0.4, (150, 30, 14)), (0.65, (226, 80, 20)), (0.85, (255, 170, 50)), (1.0, (255, 240, 190))]
SHINOBU_BLADE = [(0.1, (20, 40, 40)), (0.45, (70, 130, 120)), (0.75, (150, 210, 196)), (1.0, (236, 255, 250))]
NANAMI_CLOTH = [(0.1, (120, 116, 112)), (0.35, (186, 182, 174)), (0.7, (226, 222, 212)), (1.0, (252, 250, 244))]  # (바탕 칼의 검은 등줄도 흰 천의 그늘로)
SUN_FLAME = [(0.1, (90, 10, 6)), (0.4, (220, 50, 16)), (0.7, (255, 150, 30)), (1.0, (255, 240, 170))]
RED_BLADE = [(0.1, (14, 6, 8)), (0.5, (40, 14, 16)), (0.8, (130, 26, 24)), (1.0, (230, 70, 44))]  # (요리이치: 검은 칼이 쥐는 힘에 붉게 — 혁도)
# (2026-12-14 사용자 "요리이치랑 렌고쿠 무기는 외형적 차이나 모션 색상에 대한 차이가 하나도 없어보임": 렌고쿠의 주황 불꽃(FLAME)과 거의 같던
#  SUN_FLAME 대신, 요리이치의 칼바람은 혁도의 진홍에 흰 금빛 속 — 붉은 해, 날밑은 화투 패의 붉은 해와 흰 바탕)
SUN_CRIMSON = [(0.1, (56, 0, 10)), (0.4, (168, 8, 26)), (0.68, (232, 30, 34)), (0.86, (255, 150, 70)), (1.0, (255, 246, 214))]
HANAFUDA = [(0.1, (30, 8, 10)), (0.45, (196, 24, 30)), (0.75, (246, 224, 200)), (1.0, (255, 255, 255))]
FLAME_TSUBA = [(0.1, (90, 20, 4)), (0.4, (236, 96, 14)), (0.7, (255, 190, 40)), (1.0, (255, 250, 200))]  # (렌고쿠: 불꽃 모양 날밑의 주황·노랑)
MOON_PURPLE = [(0.1, (40, 10, 70)), (0.45, (130, 60, 200)), (0.75, (200, 150, 250)), (1.0, (250, 235, 255))]
KOKU_BLADE = [(0.1, (30, 6, 24)), (0.45, (110, 20, 60)), (0.75, (180, 60, 110)), (1.0, (240, 170, 200))]  # (코쿠시보: 살로 된 검붉은 보랏빛 칼)
PURPLE_LAC = [(0.1, (14, 6, 20)), (0.5, (36, 16, 48)), (1.0, (80, 50, 100))]
BUTTERFLY = [(0.1, (40, 14, 60)), (0.45, (120, 60, 180)), (0.75, (190, 130, 230)), (1.0, (250, 220, 255))]
CHIDORI = [(0.1, (10, 40, 120)), (0.45, (50, 130, 250)), (0.75, (150, 210, 255)), (1.0, (245, 252, 255))]  # (사스케: 치도리의 푸른 번개빛 자국)
TOKIJIN = [(0.1, (14, 14, 22)), (0.45, (60, 62, 84)), (0.72, (128, 130, 156)), (0.9, (190, 192, 214)), (1.0, (240, 240, 255))]  # (투귀신: 푸르스름한 귀신 이빨 강철)
GRAY_WIND = [(0.1, (60, 64, 76)), (0.45, (130, 136, 150)), (0.75, (196, 200, 212)), (1.0, (250, 252, 255))]  # (미로쿠: 풍혈로 빨려드는 잿빛 바람)
PLUM = [(0.1, (110, 20, 50)), (0.45, (220, 80, 130)), (0.75, (255, 160, 196)), (1.0, (255, 236, 244))]  # (청명: 매화빛 자국)
AZURE = [(0.1, (16, 50, 120)), (0.45, (60, 140, 240)), (0.75, (150, 205, 255)), (1.0, (240, 250, 255))]  # (창룡파의 푸른 번개빛)
EDGE_BLUE = [(0.1, (60, 90, 130)), (0.45, (150, 190, 230)), (0.75, (210, 232, 250)), (1.0, (250, 254, 255))]  # (카사카의 독니: 희푸른 날)
BONE = [(0.1, (70, 62, 48)), (0.45, (170, 160, 136)), (0.75, (222, 214, 190)), (1.0, (250, 246, 232))]  # (뼈 손잡이)
SHADOW = [(0.1, (12, 6, 24)), (0.45, (50, 26, 100)), (0.75, (110, 70, 200)), (1.0, (200, 170, 255))]  # (성진우: 그림자 군주의 검보랏빛)
FAITH_SILVER = [(0.1, (60, 80, 104)), (0.45, (146, 176, 202)), (0.75, (204, 224, 240)), (1.0, (250, 252, 255))]  # (부러지지 않는 신념: 은청빛 칼날)
TEAL = [(0.1, (8, 40, 48)), (0.45, (24, 110, 128)), (0.75, (50, 170, 186)), (1.0, (150, 236, 240))]  # (청록 날밑·손잡이)
CYAN_EDGE = [(0.1, (20, 90, 90)), (0.45, (40, 180, 170)), (0.75, (110, 230, 215)), (1.0, (220, 255, 248))]  # (카사카의 독니: 청록빛 날)
RUST_WRAP = [(0.1, (40, 14, 10)), (0.45, (112, 40, 28)), (0.75, (172, 72, 46)), (1.0, (232, 132, 92))]  # (투귀신: 적갈색 끈 손잡이)
FAITH_BLADE = [(0.1, (8, 8, 12)), (0.45, (26, 26, 34)), (0.7, (60, 62, 74)), (0.88, (170, 174, 186)), (1.0, (250, 252, 255))]  # (김독자: 검은 칼몸에 흰 날)

STYLES = {
    'tanjiro': [('gray', BLACK_BLADE), ('all', BLACK)],
    'zenitsu': [((250, 335), GOLD), ('gray', BRIGHT_STEEL), ('all', WHITE_WRAP)],
    'inosuke': [((300, 40), INDIGO_STEEL), ('gray', INDIGO_STEEL), ('all', INDIGO)],
    # (칼몸의 붉은 결은 흰 송곳니로, 손잡이의 짙은 붉은 끈(밝기 0.22 아래)은 낡은 검은 끈으로, 금빛 눈알 날밑은 털빛으로)
    'tessaiga': [('gray', FANG), ((330, 30, 0.0, 0.22), OLD_HILT), ((330, 30), FANG), ((30, 90), FUR), ('all', OLD_HILT)],
    'zangetsu': [((180, 270), CLEAVER), ('gray', CLEAVER), ('all', WHITE_WRAP)],
    'kokusen': [((0, 50), CRIMSON), ((330, 360), CRIMSON), ('all', BLACK)],
    'fuuma': [('gray', STEEL), ('all', DARK_STEEL)],
    # (2026-12-13 사용자 "콜라보템들도 더 추가")
    #  쿠사나기의 검 (사스케): 날밑 없는 곧은 은빛 칼, 검은 손잡이 — 이가닌자의 검의 흰 칼몸은 밝은 강철로, 휘두른 자국은 치도리의 푸른 번개빛
    'sasuke': [('gray', BRIGHT_STEEL), ((190, 300), BRIGHT_STEEL), ('trail', CHIDORI), ('all', BLACK)],
    #  투귀신 (셋쇼마루): 톱니진 귀신 이빨 칼에 보랏빛 사기 — 마검 아포피스의 보랏빛 칼몸은 푸르스름한 강철로, 붉은 결은 짙은 보랏빛, 자국은 보랏빛
    #  (2026-12-13 실측: 아포피스의 칼몸이 외곽선 밖이라 'trail'로 잡혀 보랏빛이 남았음 — 칼몸은 강철, 휘두른 빛은 창룡파의 푸른빛으로)
    'sesshomaru': [((90, 240), BRIGHT_STEEL), ('gray', BRIGHT_STEEL), ((40, 70), GOLD), ('all', RUST_WRAP)],
    #  미로쿠의 석장: 고리 단 금빛 법사 지팡이 — 진선역봉의 은빛 갈고리 머리와 자루를 금빛으로, 자국은 잿빛 바람
    'miroku': [('trail', GRAY_WIND), ('all', GOLD)],
    #  청명의 매화검 (화산귀환): 곧은 은빛 칼에 붉은 매화 술 — 백화검의 잿빛 칼몸은 밝은 강철로, 자국은 매화빛
    #  (실측: 백화검 칼몸이 'trail'로 잡혀 통째로 분홍 — 칼몸은 은빛, 붉은 술만 매화빛)
    #  (실측 2: 염인백화검 칼몸은 채도 0.2~0.3의 붉은 잿빛이라 색상으로 가르면 칼까지 분홍 — 칼 전체를 은빛으로, 매화빛은 오라와 기술로)
    'cheongmyeong': [('gray', BRIGHT_STEEL), ((190, 300), BRIGHT_STEEL), ((20, 70), GOLD), ('all', BLACK_RED)],
    #  카사카의 독니 (나 혼자만 레벨업): 검보랏빛 독사 송곳니 단검 — 별모래 단검의 푸른 날과 자국을 그림자빛으로
    #  (원작 조사 2026-12-13: 작고 검은 칼날에 희푸른 날, 뼈로 깎은 손잡이 — 별모래 단검의 푸른 날은 희푸른 날로, 잿빛 칼몸은 검게, 나머지(손잡이)는 뼛빛)
    'jinwoo': [('trail', AZURE), ((170, 270, 0.6, 1.01), CYAN_EDGE), ((170, 270), BLACK_BLADE), ('gray', BLACK_BLADE), ('all', BLACK)],
    #  부러지지 않는 신념 (전지적 독자 시점): 검은 곧은 칼에 흰 날 — 백의 무사의 장검을 검은 칼몸으로, 붉은 데는 짙은 쇠빛
    #  (원작 조사: 신념의 칼날의 에테르가 검은빛 — 휘두른 자국은 검은 에테르)
    'dokja': [((15, 75), FAITH_SILVER), ('gray', FAITH_SILVER), ((240, 330, 0.0, 0.28), TEAL), ((240, 330), FAITH_SILVER), ('trail', BLACK_BLADE), ('all', TEAL)],
    # (이타치 암부 닌자도, 2026-12-11 사용자 "여귀검사 무기 모션을 그대로 사용하되 뒤로 매는 모션이나 이런것도 동일하고 디자인만 바꾸길":
    #  연 스타일룸 「여귀검사의 도」(802532) 무사 그림을 칸 그대로(허리에 찬 칼집, 뽑아 베는 칸, 시전 칸) — 붉은 칼집·손잡이는 칠흑으로,
    #  보랏빛 칼바람은 검붉게(사용자 "이타치랑 보랏빛은 안어울려"), 칼날은 은빛)
    'itachi': [((235, 345), CRIMSON), ((15, 70), WHITE_WRAP), ((345, 15), DARK_STEEL), ('gray', BRIGHT_STEEL), ('all', DARK_STEEL)],
    'frieren': [((220, 320), CRIMSON), ('gray', WHITE_WRAP), ('all', GOLD)],
    'megumin': [((15, 75), CRIMSON), ((75, 200), CRIMSON)],
    # (귀칼·조로 일륜도, 2026-12-11 사용자 "귀칼 칼들 너무 장난감같아, 조로도" → "여귀검사 도는 귀칼이랑 하나도 안어울려" → 신월태도 고름:
    #  손으로 찍은 굵고 곧은 도트 대신 연 「신월태도」(곧고 가는 일본도, 둥근 날밑, 끈 감은 손잡이)의 모양·명암·모션 그대로, 부분 색만 원작대로.
    #  → 그림자 검객의 영검 칼집·먹물 소용돌이로 ('ink' = 먹물 덩이 안쪽, 'lacquer' = 옻칠 칼집 몸: 조로만 흰 칼집)
#  'trail' = 검은 외곽선에서 2px 넘게 떨어진 것(외곽선 없는 휘두른 흰 자국), 칼날 = 푸르스름한 무채, 손잡이 끈 = 검붉음, 날밑·손잡이 끝 = 금빛)
    'tanjiro': [('ink', WATER_TRAIL), ('lacquer', BLACK), ('trail', WATER_TRAIL), ((200, 260), BLACK_BLADE), ('gray', BLACK_BLADE), ((330, 20), BLACK_RED), ((20, 70), BLACK)],
    'zenitsu': [('ink', YELLOW_TRAIL), ('lacquer', BLACK), ('trail', YELLOW_TRAIL), ((200, 260), ZEN_BLADE), ('gray', ZEN_BLADE), ((330, 20), WHITE_WRAP), ((20, 70), GOLD)],
    'rengoku': [('ink', FLAME), ('lacquer', BLACK), ('trail', FLAME), ((200, 260), FLAME_BLADE), ('gray', FLAME_BLADE), ((330, 20), CRIMSON), ((20, 70), FLAME_TSUBA)],
    'shinobu': [('ink', BUTTERFLY), ('lacquer', BLACK), ('trail', BUTTERFLY), ((200, 260), SHINOBU_BLADE), ('gray', SHINOBU_BLADE), ((330, 20), INDIGO), ((20, 70), BUTTERFLY)],
    'yoriichi': [('ink', SUN_CRIMSON), ('lacquer', BLACK), ('trail', SUN_CRIMSON), ((200, 260), RED_BLADE), ('gray', RED_BLADE), ((330, 20), BLACK_RED), ((20, 70), HANAFUDA)],
    'kokushibo': [('ink', MOON_PURPLE), ('lacquer', PURPLE_LAC), ('trail', MOON_PURPLE), ((200, 260), KOKU_BLADE), ('gray', KOKU_BLADE), ((330, 20), PURPLE_LAC), ((20, 70), MOON_PURPLE)],
    'zoro': [('ink', GREEN), ('lacquer', WHITE_WRAP), ('trail', GREEN), ((200, 260), BRIGHT_STEEL), ('gray', BRIGHT_STEEL), ((330, 20), WHITE_WRAP), ((20, 70), GOLD)],
    'hakai': [((330, 40), INDIGO)],
    # (나나미 둔도, 2026-12-11 사용자 "나나미것도 같이": 도트 덧그림(짧고 뭉툭해 장난감 같던 것) 대신 환두대검의 곧고 넓은 칼 그대로,
    #  칼몸은 흰 천, 그 위에 성긴 땡땡이(DOTS), 손잡이는 검정, 휘두른 자국은 누런 금빛)
    'nanami': [('trail', GOLD), ((200, 260), NANAMI_CLOTH), ('gray', NANAMI_CLOTH), ('all', BLACK)],
    'levi': [('gray', BRIGHT_STEEL), ('all', DARK_STEEL)],
}
# 연 스타일룸 무기를 칸 그대로 바탕으로 쓰는 콜라보 (그 무기의 원작 모션·등에 멘 칼집까지 같고 색만 다름): {키: 연 장비 id}
# (2026-12-11 사용자 "지팡이류는 너무 큼", "아카자 권갑 좀 이상", "유운도 드는게 이상", "나나미 무기도 단도느낌", "참월도 끝이 날카롭고 등에 매는":
#  고전 바탕 그림에 도트를 덧대던 것을, 닮은 연 스타일룸 무기를 칸 그대로 바탕으로 — 크기·쥐는 자리·등에 메는 모션이 원작대로)
#  {키: (연 장비 id, 그 그림이 있는 직업)}
YEON_BASE = {
    'itachi': (802532, 'warrior'),    # 여귀검사의 도: 허리에 찬 칼집, 뽑아 베기
    'zangetsu': (309171, 'warrior'),  # 영웅의칼'령: 끝이 날카로운 큰 칼을 등에 비스듬히 메고, 벨 때 뽑아 듦 (남귀검사의 대검은 등 칸이 없어 바꿈)
    'frieren': (340011, 'warrior'),   # 월암단봉: 흰 초승달 머리에 구슬 박힌 가는 지팡이 (구슬 → 붉게, 자루 금빛; 고귀한 서약 지팡이는 너무 컸음)
    'megumin': (340004, 'warrior'),   # 호박별단봉: 짙은 고리 머리의 구슬을 붉게 (업화가 깃든 지팡이·용랑제일봉은 머리 위로 너무 솟음; 등의 책 칸은 뺌)
    'hakai': (7100132, 'monk'),       # 용비제일권갑: 주먹에 감는 가는 권갑 (붉은 데 → 쪽빛; 푸른 맹독 권갑은 너무 부풀어 보였음)
    'kokusen': (70033, 'warrior'),    # 반룡곤: 사슬로 이은 마디 곤 (붉은 마디, 검은 쇠)
    'nanami': (802500, 'warrior'),    # 만두 치파오 중식도: 짧고 네모난 끝이 무딘 칼 (원작 둔도: 칼날 26cm 남짓, 끝이 평평한 직사각형, 흰 천에 검은 점)
    # (2026-12-11 사용자 "나나미 무기 아직도 너무길고 사각형 느낌이어야 하는데 너무 날카로워": 307123 안시도는 끝이 뾰족함;
    #  "짧고 가벼운 단검같은 포지션": 307128 현랑작두는 너무 넓고 무거움: 넓고 곧은 무딘 칼 (2026-12-11 사용자 "나나미것도": 환두대검은 끝이 뾰족하고 가늚; 흰 천에 땡땡이, 검은 손잡이)
    # 쌍칼 (입체기동·이노스케): 오른손은 연의 짝 칼 현철백검, 왼손(방패 칸, YEON_OFF)은 현철흑도 — 연이 두 손에 따로 그린 그림이라
    # 칸마다 두 칼이 제 손을 따라감 (2026-12-16 사용자 "외형이 여전히 쌍칼을 쓰는 이노스케 칼등은 모션이 이상하다": 오른손 칼을
    # 왼손 그림을 발 x로 뒤집어 만들어서, 옆을 보면 칼 하나가 등 뒤로, 뒤를 보면 칼이 하나만, 치는 칸은 오른손과 따로 놀았음)
    'levi': (307186, 'warrior'),      # 현철백검
    # 일본도 콜라보: 여귀검사의 도처럼 허리에 칼집을 차고 벨 때 뽑음 (2026-12-11 사용자 "착용모션이 이상한게 많아": 칼을 머리 위로 세워 듦)
    # (2026-12-11 사용자 "여귀검사 도는 귀칼이랑 하나도 안어울려": 신월태도 — 곧고 가는 일본도, 서기·걷기는 허리 칼집(wback))
    # (2026-12-11 사용자 "신월태도 검집이 싱크로율이 너무 낮는데": 그림자 검객의 영검 — 가는 검은 옻칠 칼집을 모든 방향에서 허리에 차고,
    #  벨 때 뽑아 먹물 소용돌이를 그림; 소용돌이는 'ink' 갈래로 캐릭터 색 (탄지로 물, 젠이츠 번개 등))
    'tanjiro': (802501, 'warrior'), 'zenitsu': (802501, 'warrior'), 'rengoku': (802501, 'warrior'),
    'shinobu': (802501, 'warrior'), 'zoro': (802501, 'warrior'),
    'yoriichi': (802501, 'warrior'), 'kokushibo': (802501, 'warrior'),  # (요리이치·코쿠시보도 같은 칼집과 먹물 소용돌이: 해의 불꽃 / 보랏빛 달)
    'inosuke': (307186, 'warrior'),   # 쌍칼: 입체기동처럼 현철백검·현철흑도 짝
    'tessaiga': (309171, 'warrior'),  # 큰 송곳니 칼: 참월처럼 등에 비스듬히
    'sasuke': (7100061, 'warrior'),  # 이가닌자의 진검: 길고 곧은 닌자 칼 (쿠사나기; 손으로 찍은 도트는 게임 크기에서 막대처럼 뭉개져 연 그림에 원작 색으로, 2026-12-13 사용자 "이건 좀 너무하지")
    'sesshomaru': (309001, 'warrior'),  # 운의제일검: 가늘고 곧은 양날검에 십자 날밑 (투귀신: 희뿌연 칼날, 적갈색 손잡이; 원작 45화 장면 대조)
    'miroku': (307110, 'warrior'),    # 진선역봉: 갈고리 머리의 긴 지팡이 (석장)
    'cheongmyeong': (307120, 'warrior'),  # 월아검: 곧은 검에 금빛 날밑 (매화검: 은빛 칼날, 휘두른 자국은 매화빛)
    'jinwoo': (307267, 'warrior'),  # 별모래 단검: 송곳니처럼 휜 단검 (카사카의 독니: 검은 칼날에 청록빛 날, 검은 손잡이; 원작 아이템 창 대조)
    'dokja': (309002, 'warrior'),  # 풍의제일검: 곧은 장검에 십자 날밑 (부러지지 않는 신념: 은청빛 칼날, 청록 날밑과 손잡이; 원작 아이템 창 대조)
}
# 손에 든 칼을 손잡이 쪽 끝을 축으로 줄이는 것 (2026-12-11 사용자 "나나미껀 무기가 짧고 가벼운 단검같은 포지션": 안시도도 연 크기로는 머리만큼 김)
YEON_SCALE = {}  # (나나미 안시도 0.7배 → 중식도로 바꿔 원래 크기)


# 손잡이를 주축 방향으로 n px 늘이는 것 (원작 둔도: 손잡이가 칼날만큼 긺; 연 중식도는 손 밑 끝이 한 점뿐)
HILT_EXT = {'nanami': 6}  # (원작 사진: 손잡이가 칼날의 6할, 날밑 없이 검정)


def _hilt_axis(t):
    """칸 하나의 주축 단위벡터(손잡이 쪽으로)와 손잡이 끝 픽셀 마스크. 휘두른 자국(채도 높은 픽셀)은 빼고 잼."""
    rgb = t[..., :3].astype(float) / 255
    sat = rgb.max(-1) - rgb.min(-1)
    ys, xs = np.nonzero((t[..., 3] > 0) & (sat < 0.25))
    if len(xs) < 6:
        return None
    P = np.stack([xs, ys], 1).astype(float)
    c = P.mean(0)
    v = np.linalg.svd(P - c, full_matrices=False)[2][0]
    d = (P - c) @ v
    lum = t[ys, xs, :3].astype(float).mean(1)
    lo, hi = d <= np.percentile(d, 12), d >= np.percentile(d, 88)
    if lum[lo].mean() < lum[hi].mean():
        v, d = -v, -d
    end = d >= d.max() - 2.5
    return v, xs[end], ys[end]


def extend_hilt(a, cell, n):
    """칸마다 손잡이 끝(주축의 어두운 쪽 끝 2.5px) 픽셀을 축 방향으로 1..n px 밀어 빈 자리만 채움 (원래 픽셀 그대로 늘임)."""
    cw, ch = cell
    a = a.copy()
    for y0 in range(0, a.shape[0], ch):
        for x0 in range(0, a.shape[1], cw):
            t = a[y0:y0 + ch, x0:x0 + cw]
            got = _hilt_axis(t)
            if got is None:
                continue
            v, ex, ey = got
            src = t[ey, ex].copy()
            for k in range(1, n + 1):
                nx, ny = np.rint(ex + v[0] * k).astype(int), np.rint(ey + v[1] * k).astype(int)
                ok = (nx >= 0) & (ny >= 0) & (nx < cw) & (ny < ch)
                nx, ny, sk = nx[ok], ny[ok], src[ok]
                empty = t[ny, nx, 3] == 0
                t[ny[empty], nx[empty]] = sk[empty]
    return a


def shrink_at_hilt(a, cell, k):
    """칸마다 칼 픽셀의 주축 양 끝 중 어두운 쪽(검은 손잡이)을 축으로 k배 줄임 (축 자리는 그대로라 쥔 손에 붙어 있음)."""
    from PIL import Image
    cw, ch = cell
    out = np.zeros_like(a)
    for y0 in range(0, a.shape[0], ch):
        for x0 in range(0, a.shape[1], cw):
            t = a[y0:y0 + ch, x0:x0 + cw]
            ys, xs = np.nonzero(t[..., 3] > 0)
            if len(xs) < 4:
                out[y0:y0 + ch, x0:x0 + cw] = t
                continue
            P = np.stack([xs, ys], 1).astype(float)
            c = P.mean(0)
            v = np.linalg.svd(P - c, full_matrices=False)[2][0]
            d = (P - c) @ v
            lum = t[ys, xs, :3].astype(float).mean(1)
            lo, hi = d <= np.percentile(d, 12), d >= np.percentile(d, 88)
            end = lo if lum[lo].mean() < lum[hi].mean() else hi
            hx, hy = P[end].mean(0)
            im = Image.fromarray(t).resize((max(1, round(cw * k)), max(1, round(ch * k))), Image.NEAREST)
            px, py = round(hx - hx * k), round(hy - hy * k)
            tile = Image.new('RGBA', (cw, ch))
            tile.paste(im, (px, py))
            out[y0:y0 + ch, x0:x0 + cw] = np.array(tile)
    return out


# '.'(안 그림) 칸을 비우는 바탕 무기
HIDE_DOT = {802501}
# 바탕 무기의 몸 뒤 칸을 쓰지 않는 것 (호박별단봉의 등에 멘 책)
NO_WBACK = {'megumin', 'levi', 'inosuke'}  # (쌍칼: 현철백검의 몸 뒤 칸은 휘두른 자국뿐 — HAND_ATK)
# 왼손에 쥐는 짝 (방패 칸): 입체기동 쌍칼 ← 연의 짝 칼 현철백검·현철흑도 (2026-12-11 사용자 "쌍칼을 들려면 방패도 필요", "옆으로 들기")
YEON_OFF = {
    'levi': (307188, 'warrior'),      # 현철흑도: 왼손에 옆으로 쥔 칼
    'inosuke': (307188, 'warrior'),
}
# 오른손 칼의 치는 줄(6~8)을 연 무사 몸틀의 제 검 그림(yhero2/warrior/weapon_<id>.png, 용마제일검)에서 (쌍칼):
# 현철백검의 치는 칸은 칼이 영웅 키의 세 배 되는 휘두른 자국 속에 묻혀(칼 모양은 원본 곡도) 콜라보 칼을 그릴 자리가 없다 —
# 무사의 검 칸에서 검은 테두리 안(칼과 손잡이, 자국은 빼고)만 떼어 발 자리를 맞춰 넣으면, 그 칸의 오른손 자리와 칼 방향이 연 그대로
HAND_ATK = {'levi': '1110', 'inosuke': '1110'}
HAND_ATK_ROWS = (6, 7, 8)


def _outlined(t):
    """연 칸 하나에서 검은 테두리로 둘린 덩이 (칼·손잡이; 테두리 없는 휘두른 자국은 빠짐) 중 가장 큰 것."""
    from scipy import ndimage
    al = t[..., 3] > 100
    dark = al & (t[..., :3].astype(float).mean(-1) < 50)
    reg = ndimage.binary_fill_holes(ndimage.binary_closing(dark, np.ones((2, 2)))) & al
    lab, n = ndimage.label(reg, np.ones((3, 3)))
    if not n:
        return reg
    return lab == 1 + int(np.argmax(ndimage.sum(reg, lab, range(1, n + 1))))


def hand_atk(assets, key, a, cell, foot, side):
    """a(현철백검 칸 묶음)의 HAND_ATK_ROWS 칸을 무사 검 그림의 같은 칸(테두리 안만, 발 자리 맞춤)으로 바꾸고, 그 줄의 side도
    무사 몸틀의 칸 순서대로(몸보다 먼저 그리면 'b', 아니면 'f')."""
    import json, os
    from PIL import Image
    H = json.load(open(os.path.join(assets, 'manifest.json'), encoding='utf-8'))['yhero2']['warrior']
    src = np.array(Image.open(os.path.join(assets, 'yhero2', H['layers']['weapon'][HAND_ATK[key]]['file'])).convert('RGBA'))
    (scw, sch), (sfx, sfy) = H['cell'], H['foot']
    cw, ch = cell
    dx, dy = foot[0] - sfx, foot[1] - sfy
    a = a.copy()
    side = [list(r) for r in side]
    for an in H['anims'].values():
        r = an['row']
        if r not in HAND_ATK_ROWS:
            continue
        for c in range(an['n']):
            t = src[r * sch:(r + 1) * sch, c * scw:(c + 1) * scw]
            m = _outlined(t)
            cellv = np.zeros((ch, cw, 4), np.uint8)
            ys, xs = np.nonzero(m)
            ny, nx = ys + dy, xs + dx
            ok = (nx >= 0) & (ny >= 0) & (nx < cw) & (ny < ch)
            cellv[ny[ok], nx[ok]] = t[ys[ok], xs[ok]]
            a[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw] = cellv
            z = an['z'][c]
            if c < len(side[r]):
                side[r][c] = 'b' if 'weapon' in z and 'body' in z and z.index('weapon') < z.index('body') else 'f'
    return a, side


def yeon_sheets(assets, key):
    """연 스타일룸 무사 무기(YEON_BASE[key])의 손에 든 칸(weapon)과 몸 뒤 칼집 칸(wback)을 STYLES[key]로 다시 칠해
    [(kind, RGBA 배열, meta)]로. meta: cols, cell, foot, side (연 코디 목록 ycostume/index.json의 것 그대로).
    무사 아닌 직업도 같은 그림(모든 직업이 같은 칸 배치), 다만 시전 칸은 서기 칸으로 (두 손을 펴는 직업: game.js borrowRemap처럼)."""
    import json, os
    from PIL import Image
    iid, src_cls = YEON_BASE[key]
    ix = json.load(open(os.path.join(assets, 'ycostume', 'index.json'), encoding='utf-8'))
    out = []
    for kind in ('weapon', 'wback', 'shield'):
        if kind == 'shield':
            if key not in YEON_OFF or key in OFFHAND_FIT:
                continue  # (OFFHAND_FIT: 직업마다 offhand_sheet로)
            iid, src_cls = YEON_OFF[key]
        ent = next((e for e in ix['files'] if e[0] == f'c/{kind}_{iid}_{src_cls}.webp'), None)
        if not ent or (kind == 'wback' and key in NO_WBACK):
            continue
        _, cols, cw, ch, fx, fy, side = ent
        a = np.array(Image.open(os.path.join(assets, 'yhero2', ent[0])).convert('RGBA'))
        meta = {'cols': cols, 'cell': [cw, ch], 'foot': [fx, fy], 'side': [list(r) for r in side]}
        if kind == 'weapon' and key in HAND_ATK:
            a, meta['side'] = hand_atk(assets, key, a, (cw, ch), (fx, fy), side)
        if iid in HIDE_DOT:
            # (연에서 '.' 칸은 그 층을 그리지 않음: 그림자 검객의 영검은 손 칸에도 칼집 그림이 남아 있어 칼집이 둘로 보였음)
            a = a.copy()
            for r, row in enumerate(side):
                for c, code in enumerate(row):
                    if code == '.':
                        a[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw] = 0
        if kind in YEON_DECO.get(key, {}):
            # 모양까지 원작으로: 연 칸(동작)마다 칼몸 축 위에 collab_px의 원작 도트 (2026-12-11 사용자 "디자인이 하나도 안바뀜")
            meta['grips'] = {}
            a, (cw, ch), (fx, fy) = deco_yeon(a, key, (cw, ch), (fx, fy), YEON_DECO[key][kind], grips=meta['grips'])
            meta.update(cell=[cw, ch], foot=[fx, fy])
        else:
            a = restyle(a, key)
        if key in HILT_EXT and kind == 'weapon':
            a = extend_hilt(a, (cw, ch), HILT_EXT[key])
        if key in YEON_SCALE and kind == 'weapon':
            a = shrink_at_hilt(a, (cw, ch), YEON_SCALE[key])
        out.append((kind, a, meta))
    return out


# 연 칸에서 원작 도트로 바꿔 그릴 칸 (kind → 줄 묶음, None = 모든 줄). 이타치는 뽑아 든 칼(공격 줄)만: 허리에 찬 칸은 칼집이라 색만.
YEON_DECO = {
    'itachi': {'weapon': None, 'wback': None},
    'zangetsu': {'weapon': None, 'wback': None},
    'levi': {'weapon': None, 'shield': None},  # (쌍칼: 오른손 현철백검(치는 줄은 HAND_ATK), 왼손 현철흑도 — 모든 칸에 원작 도트)
    'inosuke': {'weapon': None, 'shield': None},
    'tessaiga': {'weapon': None, 'wback': None},
    'miroku': {'weapon': None, 'wback': None},  # (연에 고리 머리 석장이 없어 석장만 도트)
}
# 칼을 옆으로 눕혀 드는 콜라보: 칼끝 방향의 아래 기울기 (x 1에 y)
# 짧은 칼집 조각(등 뒤로 보이는 손잡이 끝 등)도 버리지 않고 남기는 것: 이타치는 여귀검사의 도가 매인 모습을 칸마다 그대로
# (2026-12-11 사용자 "이타치 무기는 여귀검사 무기처럼 뒤로 매는 모션이길", "귀칼이랑 왜 자꾸 하나로 묶어서" — 귀칼은 손대지 않음)
KEEP_SHORT = {'itachi'}
# 기준 길이를 그 줄에서 가장 긴 칸으로 (서기 칸의 칼이 휘두르는 칸보다 짧아 원작 도트로 안 바뀌던 것: 2026-12-13 사스케 등)
REST_DROP_HUE = {'miroku': (15, 75)}
ROW_REF = {'sasuke', 'sesshomaru', 'miroku', 'cheongmyeong', 'jinwoo', 'dokja'}
SIDEWAYS = {'levi': 0.25, 'inosuke': 0.3}
# 옆으로 든 칼의 길이 (SIDE_REF px의 몇 배; 칸의 바탕 칼이 그 줄에서 가장 긴 것보다 짧으면(손목을 돌려 짧아 보이는 칸) 0.7배까지 같이 줄임)
SIDE_LEN = {'levi': 0.7, 'inosuke': 0.66}
SIDE_REF = 35.0
# 바탕 칼의 방향(연 칸마다의 손목 각도)과 바깥 옆 방향을 섞는 비: 0이면 연 그대로, 클수록 옆으로 눕힘.
# (2026-12-16: 예전엔 칸마다 옆으로 고정해 두 칼이 허리에 일자로 굳고, 치는 칸만 따로 쓸어내려 손과 따로 놀았음)
SIDE_BLEND = 0.8
# 옆으로 든 칼의 굵기 (도트 세로 배율: 입체기동 칼날은 길고 얇은 날, 이노스케는 톱니가 보일 만큼)
SIDE_THIN = {'levi': 0.5, 'inosuke': 1.0}
# 옆으로 든 칼에 쓰는 도트 (collab_px: 이노스케는 게임 크기에서 이 빠진 날이 보이게 따로 찍은 것)
SIDE_SPRITE = {'inosuke': 'inosuke_thin'}
# 칼을 뽑아 드는 줄(공격)만 칼, 나머지 줄은 칼집에 꽂은 모습(key + '_sheath')으로; 칼집 줄에서 짧은 조각(손잡이 끝 등)은 뺌
SHEATHED = {k: (6, 7, 8) for k in ('itachi', 'tanjiro', 'zenitsu', 'rengoku', 'shinobu', 'zoro')}
# 칼몸이 아닌 연 픽셀(빛 번짐·휘두른 자국)의 색상 범위 (채도 0.3 이상)
NOT_CORE = {'zangetsu': [(160, 240)], 'itachi': [(250, 335)], 'nanami': [(160, 240)], 'tessaiga': [(160, 240)],
            **{k: [(250, 335)] for k in ('tanjiro', 'zenitsu', 'rengoku', 'shinobu', 'zoro')}}


def _core(t, key):
    """연 칸 하나에서 칼몸 픽셀 (빛·자국 색을 빼고 가장 큰 덩이)."""
    from scipy import ndimage
    rgb = t[..., :3].astype(float) / 255
    h, s, l = _hsl(rgb)
    m = t[..., 3] > 120
    for h0, h1 in NOT_CORE.get(key, []):
        m &= ~((s >= 0.3) & (h >= h0) & (h < h1))
    lab, n = ndimage.label(m, np.ones((3, 3)))
    if n == 0:
        return m
    sz = ndimage.sum(m, lab, range(1, n + 1))
    return lab == (1 + int(np.argmax(sz)))


def _reddish(t, m):
    """칼몸 픽셀 m 중 붉은 것(색상 330~20도, 채도 0.3 이상)이 35% 넘는지."""
    if not m.any():
        return False
    h, s_, _ = _hsl(t[..., :3].astype(float) / 255)
    red = (s_ >= 0.3) & ((h >= 330) | (h < 20))
    return red[m].mean() > 0.35


def _length(m):
    ys, xs = np.nonzero(m)
    if len(xs) < 12:
        return 0.0
    mx, my = xs.mean(), ys.mean()
    u = np.linalg.eigh(np.cov(np.vstack([xs - mx, ys - my])))[1][:, 1]
    pr = (xs - mx) * u[0] + (ys - my) * u[1]
    return float(pr.max() - pr.min())


def flat_sheath(t, col=(36, 34, 42)):
    """남긴 칼집 조각을 무늬 없이 민 칼집 색으로: 윗가장자리 옅게, 아랫가장자리 그늘, 나머지 한 색
    (여귀검사의 도의 손잡이·칼집 사이 마름모 고리 무늬를 지움 — 2026-12-11 사용자 "칼집과 손잡이 사이 문양은 못없애?")."""
    out = t.copy()
    a = t[..., 3] > 0
    up = np.zeros_like(a); up[1:] = a[:-1]
    dn = np.zeros_like(a); dn[:-1] = a[1:]
    base = np.array(col, float)
    out[..., :3][a] = base.astype(np.uint8)
    out[..., :3][a & ~up] = np.clip(base * 1.7 + 10, 0, 255).astype(np.uint8)
    out[..., :3][a & ~dn & up] = (base * 0.6).astype(np.uint8)
    return out


def deco_yeon(raw, key, cell, foot, rows_on=None, pad=10, hero_h=56, grips=None):
    """연 무기 칸 묶음의 칸마다: 칼몸이 그 묶음에서 가장 긴 것의 55% 이상이면 그 축 위에 key의 원작 도트를 새로 그리고
    (빛·휘두른 자국 중 큰 덩이는 다시 칠해 밑에 남기고, 칼 둘레 작은 빛 조각은 뺌), 아니면 색만 다시 칠함.
    칸 둘레에 pad px 여백 (원작 도트가 바탕보다 길 때). 돌려줌: (배열, (칸 너비, 높이), (발 x, y))."""
    from scipy import ndimage
    cw, ch = cell
    rows, cols = raw.shape[0] // ch, raw.shape[1] // cw
    W2, H2 = cw + 2 * pad, ch + 2 * pad
    out = np.zeros((rows * H2, cols * W2, 4), np.uint8)
    rs = restyle(raw, key)
    cores = {(r, c): _core(raw[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw], key) for r in range(rows) for c in range(cols)}
    lens = {k: _length(m) for k, m in cores.items()}
    Lmax = max(lens.values()) or 1.0
    for (r, c), m in cores.items():
        sub = out[r * H2:(r + 1) * H2, c * W2:(c + 1) * W2]
        rst = rs[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
        # 칼집인지: 여귀검사의 도는 칼집이 붉고 칼날은 잿빛 — 공격 칸에서도 칼을 뽑은 손 반대쪽에 칼집을 쥠
        # (줄로만 가르면 공격 칸의 칼집까지 칼로 그려 쌍검처럼, 하나는 떨어지는 것처럼 보였음, 2026-12-11 사용자)
        sheath = key in SHEATHED and (r not in SHEATHED[key] or _reddish(raw[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw], m))
        # (걷기·서기 줄은 예전대로 모두 칼집 — 색으로 가르니 귀칼 칼집이 칼로 바뀌어 짧아짐, 2026-12-11 사용자)
        # (기준 길이: 칼집 줄은 묶음 전체에서 가장 긴 것 — 손잡이 끝 조각은 뺌; 칼 줄은 그 줄에서 가장 긴 것 — 휘두르는 동안 짧아 보이는 칸도 칼로)
        ref = Lmax if sheath or (key not in SHEATHED and key not in ROW_REF) else max(lens[r, cc] for cc in range(cols)) or 1.0
        if (rows_on is not None and r not in rows_on) or lens[r, c] < (0.3 if key in ROW_REF or key in SIDEWAYS else 0.55) * ref:
            if key in KEEP_SHORT and sheath:
                sub[pad:pad + ch, pad:pad + cw] = flat_sheath(rst)
            elif not sheath:
                sub[pad:pad + ch, pad:pad + cw] = rst
            continue
        blade = np.zeros_like(sub)
        blade[pad:pad + ch, pad:pad + cw][m] = raw[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw][m]
        anchor = np.array([foot[0] + pad, foot[1] + pad - hero_h * 0.5])
        ax = axis(blade[..., 3] > 40, anchor) if key in SIDEWAYS else None
        if ax:
            # 칼끝을 바깥 옆으로 조금 아래 (입체기동: 위로 세워 들지 않고 옆으로, 2026-12-11 사용자)
            hilt, tip, d, L = ax
            # (2026-12-14 사용자 "입체기동칼 이노스케 칼은 여전히 이상": axis가 고른 손잡이 끝이 칸마다 달라(머리 위 칼끝을 손잡이로 본 칸은
            #  칼이 얼굴을 가로지르고, 손 아래 자루 끝에서 옆으로 뻗으니 칼이 발치에 깔림). 현철흑도는 어느 칸이든 손 위로 칼을 세우니
            #  화면 아래쪽 끝이 자루 끝 — 쥔 손은 거기서 칼 쪽으로 조금, 새 칼은 그 손이 손잡이 가운데를 쥐게)
            if tip[1] > hilt[1]:
                hilt, tip, d = tip, hilt, -d
            # (눕힌 칼(치는 칸에서 앞으로 뻗은 칼 등)은 아래·위로 못 가름: 몸 가운데(발 x)에 가까운 끝이 쥔 손)
            if abs(d[1]) < 0.6 and abs(tip[0] - anchor[0]) < abs(hilt[0] - anchor[0]):
                hilt, tip, d = tip, hilt, -d
            grip = hilt + d * min(4.0, 0.2 * L)
            # (2026-12-16 쌍칼 모션: 칼끝 방향은 연 칸의 칼 방향을 바깥 옆으로 SIDE_BLEND만큼 눕힌 것 — 손목이 도는 대로 칼도 돎.
            #  칼이 거의 곧게 서 있으면 몸 가운데에서 쥔 손 쪽이 바깥)
            sx = np.sign(d[0]) if abs(d[0]) > 0.25 else (np.sign(grip[0] - anchor[0]) or 1.0)
            nd = d + SIDE_BLEND * np.array([sx, SIDEWAYS[key]])
            nd = nd / np.hypot(*nd)
            Ln = SIDE_REF * SIDE_LEN.get(key, 0.8) * min(1.0, max(0.7, L / max(lens[r, cc] for cc in range(cols))))
            import collab_px
            sk = SIDE_SPRITE.get(key, key)
            hl = Ln * collab_px.GUARD[sk] / collab_px.sprite(sk).shape[1]
            draw_weapon(blade, sk, grip - nd * hl * 0.6, nd, Ln, sy=SIDE_THIN.get(key))
            if grips is not None:
                grips[(r, c)] = (float(grip[0]), float(grip[1]))  # (쥔 손 자리, 이 칸 안 px: follow_hands)
        else:
            decorate(blade, key + '_sheath' if sheath else key, anchor, 0.55)
        rest = rst.copy()
        rest[m] = 0
        if key in REST_DROP_HUE:
            # (바탕 무기 몸의 남은 조각: 진선역봉의 금빛 갈고리 머리가 따로 떨어진 덩이라 새 고리 옆에 그대로 남았음)
            h0, h1 = REST_DROP_HUE[key]
            hh, ss, _ = _hsl(raw[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw, :3].astype(float) / 255)
            rest[(ss >= 0.25) & (hh >= h0) & (hh < h1)] = 0
        lab, n = ndimage.label(rest[..., 3] > 0, np.ones((3, 3)))
        if n:
            sz = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
            for i, z in enumerate(sz):
                if z < max(40, m.sum() * 1.5):
                    # (이타치: 칼을 뽑은 칸에도 허리에 남는 칼집은 원본대로 둠 — 붉은 칼집 조각)
                    if key in KEEP_SHORT and z >= 12 and _reddish(raw[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw], lab == i + 1):
                        rest[lab == i + 1] = flat_sheath(rest)[lab == i + 1]
                        continue
                    rest[lab == i + 1] = 0
        sub[pad:pad + ch, pad:pad + cw] = rest
        on = blade[..., 3] > 0
        sub[on] = blade[on]
    return out, (W2, H2), (foot[0] + pad, foot[1] + pad)


def rig_layout(a, cell, side, src_anims, dst_anims, cast_idle=True, back_rest=False):
    """연 스타일룸 그림(YEON_BASE: 한 직업 몸틀의 줄 배치)을 입을 직업의 줄 배치로 다시 깐다 (2026-12-13 무기 모션 검수).
    격투가는 시전 줄(6~8)과 공격 줄(9~11)이 전사와 뒤바뀌고 공격·시전이 네 칸, 궁사는 공격이 네 칸이라, 전사 그림을 그대로 주면
    격투가의 공격 칸에 전사의 시전 칸이(칼집 찬 칼), 시전 칸에 전사의 휘두르기가, 넷째 칸에는 빈 칸이 나왔다(이타치·참월 …);
    격투가 그림(아카자 권갑)을 받은 다른 직업은 그 반대. 같은 이름의 동작 줄로(시전은 서기 줄: cast_idle), 칸은 그 줄의 칸 수로 돌려
    (f % n) 옮긴다. side도 같이. back_rest: 서기·걷기(와 서기로 둔 시전) 칸에서 몸 앞('f')에 그리던 손 칸을 몸 뒤('b')로 — BACK_CARRY.
    → (배열, side)"""
    cw, ch = cell
    cols = a.shape[1] // cw
    nrow = max(x['row'] for x in dst_anims.values()) + 1
    out = np.zeros((nrow * ch, cols * cw, a.shape[2]), a.dtype)
    nside = [[] for _ in range(nrow)]
    for name, d in dst_anims.items():
        sname = name.replace('cast_', 'idle_') if cast_idle and name.startswith('cast_') else name
        s = src_anims.get(sname) or src_anims.get(name)
        if not s:
            continue
        srow = side[s['row']] if s['row'] < len(side) else []
        for f in range(d['n']):
            sf = f % s['n']
            if sf >= cols or f >= cols:
                continue
            out[d['row'] * ch:(d['row'] + 1) * ch, f * cw:(f + 1) * cw] = a[s['row'] * ch:(s['row'] + 1) * ch, sf * cw:(sf + 1) * cw]
            code = srow[sf] if sf < len(srow) else ''
            if back_rest and code == 'f' and name.startswith(('idle_', 'walk_', 'cast_')):
                code = 'b'
            nside[d['row']].append(code)
    return out, nside


def class_hands(h2, H):
    """{(row, f): [(x, y) 발에서]} 직업 몸틀의 칸마다 손이 될 만한 곳: 연 맨팔 끝 양쪽(yeon_look_transplant.arm_ends: 몸 그림의 살빛)과
    그 직업 제 무기 그림들(yhero2/<직업>/weapon_*: 격투가의 권갑은 두 주먹에 감겨 있음)이 몸 둘레에서 이루는 덩이마다의 가운데."""
    import os
    import yeon_look_transplant as T
    from PIL import Image
    from scipy import ndimage
    out = {}
    for sd in (-1, 1):
        ends = T.arm_ends(h2, H, {(n, f): sd for n, a in H['anims'].items() for f in range(a['n'])})
        for k, v in ends.items():
            out.setdefault(k, []).append(v)
    cw, ch = H['cell']
    fx, fy = H['foot']
    own = [m for v, m in H['layers'].get('weapon', {}).items() if not v.startswith(('c', 's_')) and 'cell' not in m]
    acc = None
    for m in own:
        im = np.asarray(Image.open(os.path.join(h2, m['file'])).convert('RGBA'))[..., 3] > 100
        if im.shape[0] < ch or im.shape[1] < cw:
            continue
        acc = im.astype(int) if acc is None else acc[:im.shape[0], :im.shape[1]] + im[:acc.shape[0], :acc.shape[1]]
    body = np.asarray(Image.open(os.path.join(h2, H['layers']['body']['base']['file'])).convert('RGBA'))[..., 3] > 100
    if acc is not None:
        for n, a in H['anims'].items():
            for f in range(a['n']):
                r0, c0 = a['row'] * ch, f * cw
                if r0 + ch > acc.shape[0] or c0 + cw > acc.shape[1]:
                    continue
                t = acc[r0:r0 + ch, c0:c0 + cw] >= max(2, len(own) // 3)  # (여러 무기가 함께 그리는 곳: 손)
                near = ndimage.binary_dilation(body[r0:r0 + ch, c0:c0 + cw], iterations=3)
                lab, k = ndimage.label(t & near)
                for i in range(1, k + 1):
                    ys, xs = np.nonzero(lab == i)
                    if len(xs) >= 4:
                        out.setdefault((a['row'], f), []).append((float(xs.mean()) - fx, float(ys.mean()) - fy))
    return out


def follow_hands(h2, Y, cls, src_cls, layers, cast_idle=True, reach=10):
    """연 스타일룸 그림(src_cls 몸틀, yeon_sheets의 [(kind, 배열, meta)])을 제 몸틀이 다른 직업(궁사·무사·격투가:
    yeon_look_transplant.same_rig가 아닌 것)의 줄 배치로 깔면서, 칸마다 레이어마다 칼을 그 직업의 손으로 옮긴다 (2026-12-16 쌍칼 모션:
    전사 칸을 그대로 옮기면 격투가는 주먹 자리가 달라 칼이 손에서 떨어져 떠 있었다). 바탕 칸에서 칼을 쥔 자리(meta['grips']:
    deco_yeon이 칼을 그린 손 자리)를 키 비례로 옮긴 곳에서 가장 가까운 이 직업의 손(class_hands, reach px 안)으로 칸째 옮김 —
    오른손 칼(무기 칸)과 왼손 칼(방패 칸)이 따로 제 손을 따라감. 손을 못 찾은 칸은 같은 동작의 가까운 칸의 옮김.
    칸 수가 다른 동작은 길이의 같은 몫의 칸(격투가·궁사의 네 칸 치기 ← 전사의 세 칸), 시전은 서기 칸 그림(cast_idle).
    → [(kind, 배열, meta(cell, foot, cols, side 새로))]"""
    import yeon_look_transplant as T
    R, H = Y[src_cls], Y[cls]
    k = T.figure_height(h2, H) / T.figure_height(h2, R)
    hands = class_hands(h2, H)
    nrow = max(x['row'] for x in H['anims'].values()) + 1
    ncol = max(x['n'] for x in H['anims'].values())
    pick = {}
    for name, d in H['anims'].items():
        sname = name.replace('cast_', 'idle_') if cast_idle and name.startswith('cast_') else name
        sa = R['anims'].get(sname) or R['anims'].get(name)
        if sa:
            for f in range(d['n']):
                pick[(name, f)] = (sa, min(sa['n'] - 1, f * sa['n'] // d['n']))
    out = []
    for kind, a, meta in layers:
        cw, ch = meta['cell']
        fx, fy = meta['foot']
        gr = meta.get('grips', {})
        moves = {}
        for (name, f), (sa, g) in pick.items():
            p = gr.get((sa['row'], g))
            if p is None:
                continue
            px, py = (p[0] - fx) * k, (p[1] - fy) * k
            cand = hands.get((H['anims'][name]['row'], f), [])
            q = min(cand, key=lambda c: np.hypot(c[0] - px, c[1] - py), default=None)
            if q is not None and np.hypot(q[0] - px, q[1] - py) <= reach:
                px, py = q
            moves[(name, f)] = (round(px - (p[0] - fx)), round(py - (p[1] - fy)))
        for (name, f) in pick:
            if (name, f) not in moves:
                near = sorted((abs(g - f), g) for g in range(H['anims'][name]['n']) if (name, g) in moves)
                moves[(name, f)] = moves[(name, near[0][1])] if near else (0, 0)
        M = max([1] + [max(abs(dx), abs(dy)) for dx, dy in moves.values()])
        W2, H2 = cw + 2 * M, ch + 2 * M
        b = np.zeros((nrow * H2, ncol * W2, 4), np.uint8)
        side = [[] for _ in range(nrow)]
        for name, d in H['anims'].items():
            for f in range(d['n']):
                if (name, f) not in pick:
                    side[d['row']].append('.')
                    continue
                sa, g = pick[(name, f)]
                dx, dy = moves[(name, f)]
                y0, x0 = d['row'] * H2 + M + dy, f * W2 + M + dx
                b[y0:y0 + ch, x0:x0 + cw] = a[sa['row'] * ch:(sa['row'] + 1) * ch, g * cw:(g + 1) * cw]
                sr = meta['side'][sa['row']] if sa['row'] < len(meta['side']) else []
                side[d['row']].append(sr[g] if g < len(sr) else '')
        out.append((kind, b, {**meta, 'cols': ncol, 'cell': [W2, H2], 'foot': [fx + M, fy + M], 'side': side}))
    return out


# 쌍칼의 왼손 칼(방패 칸, 현철흑도)을 직업마다 칸마다 그 직업 몸 그림의 왼손에 (2026-12-16 사용자 "여전히 쌍칼은 무기 반대편 손은 위치가 안맞는데"):
# deco_yeon처럼 연 칼의 아래 끝(현철흑도는 손 밑으로 술 달린 자루가 길게 늘어짐)에서 손잡이를 잡으니 쥔 자리가 손보다 5~6 px 아래였고,
# 손에 맞춘 뒤에도 손잡이 가운데를 손에 두어 자루 머리가 배 쪽으로 파고들었다 ("여전히 손 위치가 안 맞는다": 칼이 배꼽에 꽂혀 뜬 꼴).
# 옆모습은 허리 앞을 가로질러 쥔 손이 안 보였다. 이제 오른손 칼을 좌우로 뒤집은 자세 (offhand_sheet): 자루 머리는 왼손 안, 날은 몸 바깥,
# 옆모습은 몸 뒤.
OFFHAND_FIT = {'levi', 'inosuke'}
OFF_POMMEL = 1.5


def blade_line(mask):
    """칼 덩이의 가운데 축: (아래 끝, 위로 가는 단위 벡터, 길이) 또는 None."""
    ys, xs = np.nonzero(mask)
    if len(xs) < 12:
        return None
    c = np.array([xs.mean(), ys.mean()])
    d = np.linalg.eigh(np.cov(np.vstack([xs - c[0], ys - c[1]])))[1][:, 1]
    if d[1] > 0 or (d[1] == 0 and d[0] < 0):
        d = -d
    pr = (xs - c[0]) * d[0] + (ys - c[1]) * d[1]
    return c + d * pr.min(), d, float(pr.max() - pr.min())


def arm_hands(body, height, foot):
    """연 몸 그림 한 칸(RGBA)의 손 자리들 [(x, y)]: 살빛 덩이 중 머리(위 3/4보다 위에서 시작)와 다리(아래 1/3 안에서 시작)를 뺀 팔마다
    가슴(발에서 키의 0.55 위)에서 가장 먼 끝 3 px의 가운데."""
    import sinsu_worn as SW
    from scipy import ndimage
    fx, fy = foot
    lab, n = ndimage.label(SW.skin_yeon(body) & (body[..., 3] > 100))
    cx, cy = fx, fy - 0.55 * height
    out = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 6 or ys.min() > fy - 0.33 * height or ys.min() < fy - 0.75 * height:
            continue
        dd = np.hypot(xs - cx, ys - cy)
        if dd.max() < 0.18 * height:  # (가슴 한가운데 살빛: 목 아래 트인 옷깃)
            continue
        far = dd >= dd.max() - 3
        out.append((float(xs[far].mean()), float(ys[far].mean())))
    return out


def hand_on_line(cands, line, reach=4.0):
    """cands 중 칼 축(line)에서 reach px 안, 축의 아래 끝에서 칼 길이 3/4 안에 있는 것 중 축에 가장 가까운 것 (없으면 None)."""
    hilt, d, L = line
    best = None
    for p in cands:
        q = np.asarray(p) - hilt
        t, v = q @ d, abs(q @ np.array([-d[1], d[0]]))
        if -3 < t < 0.75 * L and v <= reach and (best is None or v < best[0]):
            best = (v, np.asarray(p, float))
    return None if best is None else best[1]


def offhand_sheet(assets, key, cls, main, reach=6.0):
    """쌍칼 key의 왼손 칼 칸 묶음을 직업 cls의 줄 배치로 새로: ('shield', 배열, meta(cols, cell, foot, side, hands)).
    main: 같은 직업 줄 배치로 깐 오른손 칼 ('weapon', 배열, meta). 칸마다 오른손 칼을 좌우로 뒤집은 자세: 그 칸의 오른손 칼 축에서
    자루 머리→칼끝 방향을 재어 좌우로 뒤집고, 자루 머리는 왼손 가운데에서 몸 쪽으로 OFF_POMMEL px (날은 몸 바깥). 왼손은 오른손(몸 그림의
    손 중 오른손 칼 축에 가까운 것)을 그 높이의 몸 가운데에 대해 뒤집은 자리에서 reach px 안의 몸 그림 손, 없으면 몸 가운데 건너편의
    다른 손, 그것도 없으면 그 자리. 옆모습은 왼손이 몸 뒤라 늘 몸 뒤('b')에, 뒤집은 자리에서.
    meta['hands'] = {(row, f): (손 x, 손 y, 몸 그림에서 찾았나)} 발에서."""
    import json, os
    import sinsu_worn as SW
    import yeon_look_transplant as T
    Y = json.load(open(os.path.join(assets, 'manifest.json'), encoding='utf-8'))['yhero2']
    h2 = os.path.join(assets, 'yhero2')
    H = Y[cls]
    P = np.array([SW.POX, SW.POY], float)
    hc = T.figure_height(h2, H)
    own = {} if T.same_rig(h2, H, Y[YEON_OFF[key][1]]) else class_hands(h2, H)
    _, ma, mm = main
    mcw, mch = mm['cell']
    mfx, mfy = mm['foot']
    sk = SIDE_SPRITE.get(key, key)
    Ln = SIDE_REF * SIDE_LEN.get(key, 0.8)
    nrow = max(x['row'] for x in H['anims'].values()) + 1
    ncol = max(x['n'] for x in H['anims'].values())
    frames, side, hands = {}, [[] for _ in range(nrow)], {}
    for name, d in sorted(H['anims'].items(), key=lambda x: x[1]['row']):
        r = d['row']
        for f in range(d['n']):
            cell = ma[r * mch:(r + 1) * mch, f * mcw:(f + 1) * mcw]
            ln = blade_line(cell[..., 3] > 0) if name != 'dead' and cell.shape[:2] == (mch, mcw) else None
            if ln is None:
                side[r].append('.')
                continue
            hilt, dv, L = ln
            hilt = hilt + P - (mfx, mfy)  # (칸 → 바탕: 발이 P)
            body = SW.layer_cell(h2, H, H['layers']['body']['base'], r, f)
            cands = arm_hands(body, hc, P) + [(P[0] + x, P[1] + y) for x, y in own.get((r, f), [])]
            ends = (hilt, hilt + dv * L)
            nrm = np.array([-dv[1], dv[0]])
            # (오른손: 칼 축에서 7 px 안의 몸 그림 손 중 가장 가까운 것 — 연은 칼을 주먹 위쪽에 걸쳐 쥐니 손 가운데는 축에서 몇 px 떨어짐)
            mc = None
            for c in cands:
                qv = np.asarray(c, float) - hilt
                t, v = qv @ dv, abs(qv @ nrm)
                if -4 < t < L + 4 and v <= 7 and (mc is None or v < mc[0]):
                    mc = (v, np.asarray(c, float))
            if mc is not None:
                mhc = mc[1]
                g = hilt + dv * float(np.clip((mhc - hilt) @ dv, 0, L))  # (칼 위에서 쥔 자리)
            else:  # (오른손이 안 보이는 칸: 몸 가운데에 가까운 끝에서 2 px 안쪽)
                ch_ = P - (0, 0.5 * hc)
                e = min(ends, key=lambda p: np.hypot(*(p - ch_)))
                g = e + (ends[1] - ends[0]) / L * (2 if e is ends[0] else -2)
                mhc = g
            pom, dd = (ends[0], dv) if np.hypot(*(g - ends[0])) <= np.hypot(*(g - ends[1])) else (ends[1], -dv)
            nd = np.array([-dd[0], dd[1]])
            bm = body[..., 3] > 100
            y0 = int(round(mhc[1]))
            band = np.nonzero(bm[max(0, y0 - 2):y0 + 3].any(0))[0]
            cx = (band.min() + band.max()) / 2 if len(band) else P[0]
            q = np.array([2 * cx - mhc[0], mhc[1]])
            hand, seen = q, False
            if not name.endswith('_side'):
                near = min(cands, key=lambda c: np.hypot(c[0] - q[0], c[1] - q[1]), default=None)
                if near is not None and np.hypot(near[0] - q[0], near[1] - q[1]) <= reach:
                    hand, seen = np.asarray(near, float), True
                else:
                    # (두 손이 짝이 아닌 칸(치기: 오른손은 들고 왼손은 허리): 몸 가운데 건너편의 다른 손)
                    other = [np.asarray(c, float) for c in cands
                             if np.hypot(*(np.asarray(c) - mhc)) > 3 and np.sign(c[0] - cx) == np.sign(q[0] - cx)]
                    if other:
                        hand, seen = min(other, key=lambda c: np.hypot(*(c - q))), True
            mside = mm['side'][r] if r < len(mm['side']) else []
            code = 'b' if name.endswith('_side') else (mside[f] if f < len(mside) and mside[f] in ('f', 'b') else 'f')
            cv = np.zeros((SW.PH, SW.PW, 4), np.uint8)
            # (자루 머리는 손 가운데에서 몸 쪽으로 OFF_POMMEL px: 주먹 안. 오른손 칼의 쥔 자리는 손 가운데에서 몇 px 떨어진 칸이 있어(연 칼은
            #  주먹 위쪽에 걸침) 그만큼 뒤집어 옮기니 왼손 칼 자루가 가슴께로 떠서, 왼손은 몸 그림의 손 그 자리에)
            draw_weapon(cv, sk, hand - nd * OFF_POMMEL, nd, Ln, sy=SIDE_THIN.get(key))
            frames[(r, f)] = cv
            side[r].append(code)
            hands[(r, f)] = (float(hand[0] - P[0]), float(hand[1] - P[1]), bool(seen))
    on = np.zeros((SW.PH, SW.PW), bool)
    for cv in frames.values():
        on |= cv[..., 3] > 0
    ys, xs = np.nonzero(on)
    x0, y0, x1, y1 = xs.min() - 1, ys.min() - 1, xs.max() + 2, ys.max() + 2
    cw, ch = int(x1 - x0), int(y1 - y0)
    out = np.zeros((nrow * ch, ncol * cw, 4), np.uint8)
    for (r, f), cv in frames.items():
        out[r * ch:(r + 1) * ch, f * cw:(f + 1) * cw] = cv[y0:y1, x0:x1]
    return 'shield', out, {'cols': ncol, 'cell': [cw, ch], 'foot': [int(SW.POX - x0), int(SW.POY - y0)], 'side': side, 'hands': hands}


# 등에 비스듬히 멘 큰 칼 (2026-12-13 사용자 "철쇄아는 뒤로 드는데 왜 손에 무기가 있는 것처럼"): 바탕 「영웅의칼'령」은 옆을 볼 때 손 칸(weapon)에
# 등의 칼을 몸 앞으로 그리는데('f'), 그 자리에 원작 도트로 넓은 송곳니 칼·참월을 그리니 칼이 몸을 덮어 손에 쥔 것처럼 보였다 — 서기·걷기 칸은 몸 뒤로
BACK_CARRY = {'tessaiga', 'zangetsu'}


def cast_as_idle(a, cell, idle_rows=(3, 4, 5), cast_rows=(9, 10, 11)):
    """시전 칸 줄을 서기 칸 줄로 (무사가 아닌 직업: 시전에 무기를 뽑아 휘두르는 무사 그림 대신 차고 선 그림)."""
    a = a.copy()
    ch = cell[1]
    for i, c in zip(idle_rows, cast_rows):
        if (c + 1) * ch <= a.shape[0]:
            a[c * ch:(c + 1) * ch] = a[i * ch:(i + 1) * ch]
    return a


def _hsl(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1)
    l = 0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, s, l


def restyle(a, key):
    """RGBA uint8 배열을 STYLES[key]대로 다시 칠한 새 배열 (key가 없으면 그대로)."""
    rules = STYLES.get(key)
    if not rules:
        return a
    a = a.copy()
    rgb = a[..., :3].astype(float) / 255
    h, s, l = _hsl(rgb)
    on = a[..., 3] > 0
    free = on & (rgb.max(-1) >= 0.16)  # (외곽선: 가장 센 채널도 짙은 것만 — 짙은 빨강 칼몸은 칠함)
    out = a[..., :3].astype(float)
    # (밝기를 그 갈래 안에서 조금 펴서: 바탕 무기마다 밝기 폭이 달라도 ramp 전체를 씀)
    dot_m = None
    for sel, ramp in rules:
        if sel == 'ink':
            # (외곽선보다 두꺼운 검은 덩이의 안쪽 = 먹물 자국: 가장자리에서 멀수록 밝게)
            from scipy.ndimage import distance_transform_cdt
            dark = on & (rgb.max(-1) < 0.06)
            d = distance_transform_cdt(dark, metric='chessboard')
            m = dark & (d >= 2)
            if not m.any():
                continue
            l2 = np.clip(0.35 + d * 0.15, 0.1, 1.0)
            xs = [p for p, _ in ramp]
            tgt = np.stack([np.interp(l2, xs, [c[i] for _, c in ramp]) for i in range(3)], -1)
            out[m] = tgt[m]
            continue
        if sel == 'lacquer':
            # (외곽선만큼 짙지만 순흑은 아닌 무채색 = 옻칠 칼집 몸)
            m = on & (rgb.max(-1) >= 0.04) & (rgb.max(-1) < 0.3) & (s < 0.18)
        elif sel == 'trail':
            # (외곽선(아주 검은 픽셀)이 둘러싼 안쪽 = 칼몸; 그 밖에서 외곽선과 2px 넘게 떨어진 것 = 외곽선 없는 휘두른 자국)
            # (외곽선은 대각으로 이어진 곳이 많아 한 겹 불려 닫은 뒤 안을 채움)
            from scipy.ndimage import distance_transform_cdt, binary_fill_holes, binary_dilation
            dark = on & (rgb.max(-1) < 0.06)
            m = free & ~binary_fill_holes(binary_dilation(dark)) & (distance_transform_cdt(~dark, metric='chessboard') > 2)
        elif sel == 'all':
            m = free
        elif sel == 'gray':
            m = free & (s < 0.18)
        else:
            h0, h1 = sel[:2]
            hm = (h >= h0) & (h < h1) if h0 <= h1 else (h >= h0) | (h < h1)
            m = free & (s >= 0.18) & hm
            if len(sel) == 4:
                m &= (l >= sel[2]) & (l < sel[3])
        if not m.any():
            continue
        lo, hi = np.percentile(l[m], 2), np.percentile(l[m], 99.5)
        l2 = np.clip(0.1 + (l - lo) / max(hi - lo, 1e-3) * 0.9, 0.1, 1.0)
        xs = [p for p, _ in ramp]
        tgt = np.stack([np.interp(l2, xs, [c[i] for _, c in ramp]) for i in range(3)], -1)
        out[m] = tgt[m]
        if sel == 'gray' or ramp is NANAMI_CLOTH:
            dot_m = m if dot_m is None else (dot_m | m)
        free = free & ~m
    if key in DOTS and dot_m is not None:
        # (원작 둔도: 흰 천 전체에 넥타이 같은 고르지 않은 검은 얼룩 — 2px 덩이를 엇갈린 격자에 해시로 흩뿌림, 칼 외곽선 바로 안쪽은 흰 채로)
        from scipy.ndimage import binary_erosion
        ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]]
        bx, by = (xs + (ys // 2 % 2)) // 2, ys // 2
        hsh = (bx * 73856093 ^ by * 19349663) & 0xffff
        # (2026-12-11 사용자가 보낸 원작 사진: 젖소 무늬처럼 크고 촘촘한 짙은 남색 얼룩이 칼몸의 4할쯤 — 2x2 덩이를 통째로)
        pat = hsh % 5 < 2
        inner = binary_erosion(dot_m) if binary_erosion(dot_m).sum() > 6 else dot_m
        out[inner & pat] = DOTS[key]
    a[..., :3] = np.clip(out, 0, 255).astype(np.uint8)
    return a


# 칼몸('gray' 갈래)에 성긴 점 무늬를 찍는 것: {키: 점 색}
DOTS = {'nanami': (28, 32, 52)}


# ---- 모양 덧그리기 (2026-12-10 사용자 "컬러만 재조정하는거임..?"): 색만으로는 원작 특징이 안 남는 것 ----
# 칸(손에 든 한 방향·한 동작) 또는 아이콘마다 무기 픽셀의 주축(PCA)으로 손잡이 끝(hilt)·칼끝(tip)을 잡고, 그 축 위 비율 자리에 그린다:
#  탄지로: 검은 둥근 날밑 (손잡이에서 22%, 축에 수직인 납작한 원판)
#  젠이츠: 칼날을 따라 번개 무늬 (날 쪽으로 치우친 지그재그, 칼 픽셀 안에서만)
#  철쇄아: 날밑의 흰 털 뭉치 (손잡이에서 25%, 보송한 덩이)
#  참월: 자루 끝에서 뒤로 흩날리는 흰 천 (축을 이어 물결)
OUTLINE = (20, 18, 22)


def axis(mask, anchor=None):
    """무기 픽셀의 주축: (손잡이 끝, 칼끝, 단위 벡터 손잡이→칼끝, 길이) 또는 None. anchor(손·몸 자리)에 가까운 끝이 손잡이;
    없으면 아래(오른쪽 아래) 끝."""
    ys, xs = np.nonzero(mask)
    if len(xs) < 12:
        return None
    mx, my = xs.mean(), ys.mean()
    u = np.linalg.eigh(np.cov(np.vstack([xs - mx, ys - my])))[1][:, 1]
    pr = (xs - mx) * u[0] + (ys - my) * u[1]
    e1 = np.array([xs[pr.argmin()], ys[pr.argmin()]], float)
    e2 = np.array([xs[pr.argmax()], ys[pr.argmax()]], float)
    if anchor is not None:
        first = np.hypot(*(e1 - anchor)) <= np.hypot(*(e2 - anchor))
    else:
        first = (e1[1] + 0.3 * e1[0]) >= (e2[1] + 0.3 * e2[0])
    # (2026-12-10 사용자 "검들은 손잡이 위치가 안맞는다": 몸에 가까운 끝이 늘 손잡이는 아님 — 칼을 머리 뒤로 든 칸은 칼끝이 몸 쪽.
    # 바탕 무기의 날밑(손잡이 쪽 1/10~4/10 사이에서 가장 넓은 곳)이 뚜렷하면 그 가까운 끝이 손잡이)
    L0 = pr.max() - pr.min()
    if L0 >= 10:
        v = (xs - mx) * -u[1] + (ys - my) * u[0]
        b = np.round(pr - pr.min()).astype(int)
        lo = np.full(b.max() + 1, np.inf); hi = np.full(b.max() + 1, -np.inf)
        np.minimum.at(lo, b, v); np.maximum.at(hi, b, v)
        w = np.where(np.isfinite(lo), hi - lo + 1, 0)
        med = max(1.0, float(np.median(w[w > 0])))
        n = len(w)
        a0, a1 = max(1, int(n * 0.06)), max(2, int(n * 0.42))
        g1, g2 = w[a0:a1].max(), w[::-1][a0:a1].max()
        if max(g1, g2) >= med * 1.5 and abs(g1 - g2) >= 1:
            near_min = g1 > g2  # (날밑이 pr 작은 쪽 = e1 쪽)
            first = near_min
    hilt, tip = (e1, e2) if first else (e2, e1)
    L = float(np.hypot(*(tip - hilt)))
    if L < 6:
        return None
    return hilt, tip, (tip - hilt) / L, L


def _put(a, x, y, c, alpha=255):
    x, y = int(round(x)), int(round(y))
    if 0 <= y < a.shape[0] and 0 <= x < a.shape[1]:
        a[y, x, :3] = c
        a[y, x, 3] = max(a[y, x, 3], alpha)


def _disc(a, cx, cy, rx, ry, d, fill, edge=OUTLINE):
    """축 d 방향 반지름 rx, 수직 ry인 납작한 원판 (외곽선 한 겹)."""
    n = np.array([-d[1], d[0]])
    R = int(max(rx, ry)) + 2
    for yy in range(int(cy) - R, int(cy) + R + 1):
        for xx in range(int(cx) - R, int(cx) + R + 1):
            v = np.array([xx - cx, yy - cy])
            q = (v @ d / max(rx, 0.6)) ** 2 + (v @ n / max(ry, 0.6)) ** 2
            if q <= 1.0:
                _put(a, xx, yy, fill if q < 0.45 else edge)


def guard_at(mask, hilt, d, L, lo=0.08, hi=0.45):
    """손잡이에서 lo~hi 사이, 축에 수직인 폭이 가장 넓은 곳(날밑)의 축 위 비율."""
    ys, xs = np.nonzero(mask)
    t = ((xs - hilt[0]) * d[0] + (ys - hilt[1]) * d[1]) / L
    w = np.abs((xs - hilt[0]) * -d[1] + (ys - hilt[1]) * d[0])
    best, bf = -1, (lo + hi) / 2
    for f in np.linspace(lo, hi, 16):
        m = np.abs(t - f) < 0.04
        if m.any() and w[m].max() > best:
            best, bf = w[m].max(), f
    return bf


def decorate(a, key, anchor=None, scale=1.0):
    """RGBA 배열 한 칸(또는 아이콘)에 key의 모양을 덧그림 (제자리). scale: 그 칸의 픽셀 크기(아이콘 1, 손에 든 것 ~0.5)."""
    mask = a[..., 3] > 40
    if key == 'fuuma':
        ys, xs = np.nonzero(mask)
        if len(xs) >= 12:
            draw_shuriken(a, (xs.mean(), ys.mean()), 0.5 * max(xs.max() - xs.min(), ys.max() - ys.min()) + 0.5)
        return a
    if key in DRAWN:
        ax = axis(mask, anchor)
        if ax:
            import collab_px
            hilt, _, d, L = ax
            sp = collab_px.sprite(key)
            if sp is not None and key in collab_px.GUARD:
                # 도트의 날밑을 바탕 무기의 날밑 자리(손이 쥔 곳 바로 앞)에 맞추고, 날밑→칼끝 길이를 바탕 칼날 길이에 맞춤
                # 손잡이는 바탕 무기의 손잡이 길이(손이 쥔 자리)만큼, 날밑부터는 바탕 칼날 길이만큼 따로 늘임
                # (바탕 무기는 손이 날밑 바로 밑을 쥐고 자루가 손 아래로 길게 늘어짐 → '손잡이 위를 잡은' 꼴. 손잡이를 짧게 줄여
                #  그 가운데가 손 자리(바탕 날밑)에 오게: 날밑은 손 위로, 손 아래로는 자루 끝만 조금)
                gb = guard_at(mask, hilt, d, L) * L
                Lh = max(3.0, gb * 0.62 * HANDLE.get(key, 1.0))
                g = gb + Lh * 0.5  # (새 날밑 자리)
                Lb = max(4.0, (L - g) * LONGER.get(key, 1.0))
                sm = collab_px.scaled2(key, Lh, Lb)
                draw_ref(a, sm, hilt + d * (g - (sm.shape[1] - int(round(Lb)))), d, _edge_n(d))
            else:
                if key in STAFF:
                    # (지팡이: 머리가 넓어 날밑 찾기가 머리를 손잡이로 봄 — 지팡이는 늘 세워 드니 화면 아래쪽 끝이 밑동)
                    tip = hilt + d * L
                    if tip[1] > hilt[1]:
                        hilt, d = tip, -d
                draw_weapon(a, key, hilt, d, L * LONGER.get(key, 1.0))
        return a
    return a
    hilt, tip, d, L = axis(mask, anchor)
    n = np.array([-d[1], d[0]])
    if key in ('tanjiro', 'zenitsu'):
        g = hilt + d * L * guard_at(mask, hilt, d, L)
        r = max(1.8, L * 0.1)
        _disc(a, g[0], g[1], max(0.9, r * 0.38), r, d, (34, 34, 40) if key == 'tanjiro' else (236, 190, 40),
              OUTLINE if key == 'tanjiro' else (90, 60, 8))
        # (날밑의 바퀴 구멍: 가운데 옅은 점 둘)
        if r >= 3 and key == 'tanjiro':
            for s_ in (-0.5, 0.5):
                _put(a, *(g + n * r * s_), (70, 72, 84))
        if key == 'tanjiro':
            return a
    if key == 'tessaiga':
        g = hilt + d * L * guard_at(mask, hilt, d, L)
        r = max(2.0, L * 0.11)
        # 보송한 덩이: 꽉 찬 원에 가장자리가 털처럼 들쭉날쭉(각도마다 반지름이 출렁), 위는 밝고 아래로 그늘, 둘레 외곽선
        R = int(r) + 3
        for yy in range(int(g[1]) - R, int(g[1]) + R + 1):
            for xx in range(int(g[0]) - R, int(g[0]) + R + 1):
                v = np.array([xx - g[0], yy - g[1]])
                rad = r * (1 + 0.22 * np.sin(7 * np.arctan2(v[1], v[0])))
                q = np.hypot(*v)
                if q <= rad:
                    shade = (255, 254, 248) if v[1] < 0.25 * rad else (222, 214, 196)
                    _put(a, xx, yy, shade if q < rad - 0.9 else (150, 138, 120))
    if key == 'zenitsu':
        # 날밑 너머 칼날, 날 쪽(축의 한쪽)으로 지그재그 — 칼 픽셀 안에서만
        steps = max(6, int(L * 1.2))
        w = max(0.8, L * 0.04)
        g0 = guard_at(mask, hilt, d, L)
        for i in range(steps + 1):
            f = g0 + 0.04 + (0.97 - g0 - 0.04) * i / steps
            z = 4 * abs((i * 5 / steps) % 1 - 0.5) - 1  # (세모 물결: 칼 길이에 번개 다섯 꺾임)
            for s_ in ((0,) if scale < 0.8 else (0, 0.7)):
                p = hilt + d * L * f + n * (w * z + s_)
                x, y = int(round(p[0])), int(round(p[1]))
                if 0 <= y < a.shape[0] and 0 <= x < a.shape[1] and mask[y, x]:
                    a[y, x, :3] = (255, 214, 40)
    elif key == 'zangetsu':
        # 자루 끝에서 칼끝 반대로 길이 40%의 흰 천, 물결
        steps = max(8, int(L * 0.5))
        for i in range(steps):
            f = i / steps
            p = hilt - d * L * 0.4 * f + n * np.sin(f * 7.0) * max(1.0, L * 0.05) * f
            wv = 1 if scale < 0.8 else 2
            for s in range(-wv, wv + 1):
                q = p + n * s * 0.7
                _put(a, *q, (246, 244, 236) if abs(s) < wv else (150, 146, 138))
    return a


def icon(key, size):
    """콜라보 무기 아이콘 (size×size): 오른쪽 아래 손잡이에서 왼쪽 위 칼끝으로 대각선 (풍마수리검은 가운데)."""
    a = np.zeros((size, size, 4), np.uint8)
    if key == 'fuuma':
        return draw_shuriken(a, (size / 2, size / 2), size / 2 - 2)
    m = 3 + (size * 0.18 if key == 'zangetsu' else 0)  # (참월: 자루 끝 사슬 자리)
    hilt = np.array([size - m, size - m], float)
    d = np.array([-1.0, -1.0]) / np.sqrt(2)
    L = (size - m - 3) * np.sqrt(2) * (0.92 if key in ('tessaiga', 'zangetsu') else 1.0)
    n = np.array([-d[1], d[0]]) * (-1 if key == 'tessaiga' else 1)
    return draw_weapon(a, key, hilt, d, L, n)


def back_shuriken(sheet, H, cols, cell, foot, hero_h, pad=0):
    """풍마수리검을 등에 짊어진 칸 묶음: 바탕 그림은 버리고 칸마다 (H의 동작 줄: _down·_up·_side) 등 위쪽 가운데에 펼친 수리검.
    옆 줄은 등 쪽(연의 옆 칸은 왼쪽을 봄 → 오른쪽)으로 비켜 가로로 납작하게."""
    from PIL import Image
    cw, ch = cell
    rows = sheet.shape[0] // ch
    W2, H2 = cw + 2 * pad, ch + 2 * pad
    out = np.zeros((rows * H2, cols * W2, 4), np.uint8)
    r = hero_h * 0.42
    fx, fy = foot[0] + pad, foot[1] + pad
    for an, a in H['anims'].items():
        if a['row'] >= rows:
            continue
        side = an.endswith('_side')
        big = np.zeros((int(2 * r) + 8, int(2 * r) + 8, 4), np.uint8)
        draw_shuriken(big, (big.shape[1] / 2, big.shape[0] / 2), r)
        if side:
            big = np.asarray(Image.fromarray(big).resize((max(3, int(big.shape[1] * 0.4)), big.shape[0]), Image.NEAREST))
        cx = fx + (hero_h * 0.14 if side else 0)
        cy = fy - hero_h * (0.66 if an != 'dead' else 0.2)
        for f in range(min(a['n'], cols)):
            sub = out[a['row'] * H2:(a['row'] + 1) * H2, f * W2:(f + 1) * W2]
            x0, y0 = int(round(cx - big.shape[1] / 2)), int(round(cy - big.shape[0] / 2))
            xs0, ys0 = max(0, -x0), max(0, -y0)
            xs1, ys1 = min(big.shape[1], W2 - x0), min(big.shape[0], H2 - y0)
            if xs1 > xs0 and ys1 > ys0:
                sub[y0 + ys0:y0 + ys1, x0 + xs0:x0 + xs1] = big[ys0:ys1, xs0:xs1]
    return out, (W2, H2), (fx, fy)


def decorate_sheet(sheet, key, cols, cell, foot, hero_h=46, scale=0.55, pad=0):
    """손에 든 무기 칸 묶음(cols × 칸)의 칸마다 decorate. anchor = 발자리에서 키의 반쯤 위(손·몸 자리)."""
    cw, ch = cell
    rows = sheet.shape[0] // ch
    # (칸마다 둘레 pad px 여백: 바탕보다 긴 칼·사슬이 칸 밖으로 잘리지 않게. 발자리도 그만큼 옮김)
    W2, H2 = cw + 2 * pad, ch + 2 * pad
    out = np.zeros((rows * H2, cols * W2, 4), np.uint8)
    for r in range(rows):
        for c in range(cols):
            sub = out[r * H2:(r + 1) * H2, c * W2:(c + 1) * W2]
            sub[pad:pad + ch, pad:pad + cw] = sheet[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
            if (sub[..., 3] > 40).sum() < 12:
                continue
            anchor = np.array([foot[0] + pad, foot[1] + pad - hero_h * 0.5], float)
            decorate(sub, key, anchor, scale)
    return out, (W2, H2), (foot[0] + pad, foot[1] + pad)


# ---- 원작 설계대로 새로 그리기 (2026-12-10 사용자가 보낸 참고 사진: 귀멸의 칼날 일륜도 여럿, 블리치 참월들, 철쇄아) ----
# 색만으로는 원작 모양(곧고 긴 일본도와 손잡이 끈 무늬, 칼끝이 휜 식칼 꼴 참월과 사슬, 털 달린 송곳니 철쇄아)이 안 나와서:
# 바탕 무기 렌더는 칸마다 손잡이 끝·칼끝(축)과 길이만 주고, 칼은 그 축 위에 원작 설계(손잡이에서 칼끝까지 비율 u, 축에 수직 폭 v)로
# 픽셀마다 새로 칠한 뒤 연처럼 짙은 외곽선 한 겹. 아주 작은 칸에서도 보이게 폭은 최소 픽셀을 지킴.
#  탄지로: 칠흑 칼날(날 끝만 가늘게 잿빛), 검은 둥근 날밑, 검은 끈에 짙은 붉은 마름모, 손잡이 26%
#  젠이츠: 은빛 칼날에 날 쪽 노란·주황 번개 불꽃 무늬, 금빛 날밑, 흰 끈에 노란 세모, 금빛 손잡이 끝
#  이노스케: 쪽빛 도는 잿빛 칼날, 날 쪽은 일부러 깨뜨린 톱니, 쪽빛 끈에 옅은 마름모, 잿빛 날밑
#  참월(시해): 날밑 없음, 검은 끈 감은 가는 자루, 넓은 검은 칼몸(등은 곧고 날 쪽이 불룩, 칼끝은 휘어 올라 뾰족)에 은빛 날, 자루 끝 사슬
#  철쇄아(변신): 가는 잿빛 손잡이, 날밑 자리의 흰 털 뭉치, 은회색 넓게 휜 송곳니 칼날(날 쪽 밝게, 등 쪽 그늘)
DRAWN = ('tanjiro', 'zenitsu', 'inosuke', 'zangetsu', 'tessaiga', 'kokusen', 'frieren', 'megumin', 'nanami', 'zoro', 'rengoku', 'shinobu', 'levi', 'itachi', 'itachi_sheath', 'hakai',
         'tanjiro_sheath', 'zenitsu_sheath', 'rengoku_sheath', 'shinobu_sheath', 'zoro_sheath',
         'sasuke', 'sesshomaru', 'miroku', 'cheongmyeong', 'jinwoo', 'dokja')
STAFF = ('frieren', 'megumin', 'miroku')  # (마법 지팡이: 손잡이 맞춤 없이 바탕 지팡이 길이 그대로, 2026-12-10)  # (풍마수리검: 원작 청월표창 그림 그대로 손에, 색만 짙은 강철, 2026-12-10 사용자 "수리검은 몸에 꽂힌 느낌")
#  유운(주술회전): 곧은 붉은 세 마디, 마디 끝마다 검은 쇠 고리와 그 옆 검은 불꽃 무늬, 마디 사이 짧은 사슬
#  풍마수리검(나루토): 가운데 고리 구멍, 길쭉한 날 넷이 바람개비처럼 한쪽으로 휨, 짙은 강철에 날 끝 밝게


def _katana(u, v, L, P, key):
    """일본도 한 자루: (색 또는 None). u: 손잡이 끝 0 → 칼끝 1, v: 축에 수직(+는 날 쪽), 둘 다 길이 L 비율."""
    px = 1.0 / L  # 한 픽셀
    hu, gu = 0.26, 0.29  # 손잡이 끝, 날밑 끝
    if u < 0 or u > 1:
        return None
    if u < hu:  # 손잡이
        w = max(0.022, 1.2 * px)
        if abs(v) > w:
            return None
        if u < 0.025:
            return P['kashira']
        # 끈 무늬: 손잡이를 따라 마름모(세모) — 칸 하나 길이 c
        c = max(0.05, 3.2 * px)
        ph = (u / c) % 1
        if key == 'zenitsu':  # 세모: 한 칸의 앞 절반에서 폭이 줄어드는 세모
            tri = abs(v) / w < (1 - ph * 2) if ph < 0.5 else False
            return P['dia'] if tri else P['wrap']
        dia = abs(v) / w + abs(ph - 0.5) * 2 < 0.75
        return P['dia'] if dia else P['wrap']
    if u < gu:  # 날밑 (둥근 판, 축에 수직으로 넓음: 옆에서 본 원판이라 축 방향으로 얇은 타원)
        w = max(0.06, 2.6 * px)
        f = (u - (hu + gu) / 2) / ((gu - hu) / 2 + 0.6 * px)
        return P['tsuba'] if (v / w) ** 2 + f * f * 0.3 <= 1 else None
    # 칼날: 아주 조금 휨(날 반대쪽으로), 칼끝 쪽 뾰족
    t = (u - gu) / (1 - gu)
    bend = -0.035 * t * t
    w = max(0.026 * (1 - t ** 6), 0.9 * px) if t < 0.985 else 0
    vv = v - bend
    if not (-w <= vv <= w):
        if key == 'inosuke' and 0 < vv <= w + max(0.012, 1.0 * px) and int(t * 22) % 2 == 0:
            return None
        return None
    if key == 'inosuke':
        # 톱니: 날 쪽 가장자리를 마디마다 파냄
        seg = (t * 18) % 1
        if vv > w * (0.1 + 0.9 * abs(seg - 0.5) * 2):
            return None
    edge = vv > w * 0.35
    if key == 'zenitsu':
        # 번개 불꽃 무늬: 날 쪽 절반에서 지그재그 경계 아래는 노랑·주황
        z = abs((t * 6) % 1 - 0.5) * 2  # 0..1 (세모 물결)
        if vv > w * (0.9 - 2.0 * z):
            return P['bolt'] if vv > w * (0.4 - 1.2 * z) else P['bolt2']
    return P['edge'] if edge else P['blade']


def _zangetsu(u, v, L, P):
    px = 1.0 / L
    if u < -0.32 or u > 1:
        return None
    if u < 0:  # 자루 끝 사슬 (고리마다 속이 빈 고리)
        c = max(0.045, 3 * px)
        k = int(-u / c)
        sway = 0.04 * np.sin(-u * 9)
        ph = (-u / c) % 1
        r = max(0.018, 1.2 * px)
        d_ = abs(v - sway)
        if k % 2 == 0:
            return P['chain'] if d_ <= r and (ph < 0.25 or ph > 0.75 or d_ > r * 0.4) else None
        return P['chain'] if d_ <= r * 0.6 else None
    if u < 0.2:  # 가는 자루, 검은 끈에 붉은 무늬
        w = max(0.02, 1.2 * px)
        if abs(v) > w:
            return None
        return P['dia'] if (u / max(0.045, 3 * px)) % 1 < 0.3 else P['wrap']
    t = (u - 0.2) / 0.8
    spine = -max(0.03, 1.4 * px)  # 등: 곧음 (날 반대쪽)
    # 날 쪽: 밑동 0.09 → 가운데 0.15로 불룩 → 끝에서 등 쪽으로 휘어 올라 뾰족
    edge = 0.09 + 0.07 * np.sin(np.pi * min(t / 0.8, 1) * 0.6)
    if t > 0.8:
        k = (t - 0.8) / 0.2
        edge = edge * (1 - k) ** 0.6 + spine * k
        spine = spine - 0.05 * k * k  # (끝이 등 쪽으로 살짝 들림)
    if not (spine <= v <= edge):
        return None
    return P['edge'] if v > edge - max(0.035, 1.4 * px) else P['blade']


def _tessaiga(u, v, L, P):
    px = 1.0 / L
    if u < 0 or u > 1:
        return None
    if u < 0.15:  # 가는 손잡이
        w = max(0.018, 1.1 * px)
        if abs(v) > w:
            return None
        return P['wrap2'] if (u / max(0.035, 2.6 * px)) % 1 < 0.35 else P['wrap']
    if u < 0.25:  # 털 뭉치: 날밑을 둥글게 감싼 들쭉날쭉한 덩이 (참고 사진: 칼날 밑동보다 넓음)
        f = (u - 0.2) / 0.05
        r = max(0.11, 4.2 * px)
        rad = r * (1 + 0.18 * np.sin(23 * v / r + 3 * f))
        if f * f * 0.9 + (v / rad) ** 2 <= 1:
            return P['fur'] if v < rad * 0.3 else P['fur2']
        return None
    t = (u - 0.25) / 0.75
    # 송곳니 (참고 사진의 휜 칼): 칼 전체가 날 쪽으로 활처럼 휨 — 등은 오목, 날은 볼록, 끝으로 갈수록 좁아져 뾰족
    spine = -max(0.03, 1.4 * px) + 0.13 * t * t
    width = (0.075 + 0.03 * np.sin(np.pi * min(1.0, t * 2.2))) * (1 - t ** 2.2) + max(0.0, 1.2 * px) * (1 - t)
    edge = spine + width
    if not (spine <= v <= edge):
        return None
    span = max(edge - spine, 1e-3)
    q = (v - spine) / span
    return P['edge'] if q > 0.72 else (P['blade'] if q > 0.25 else P['back'])


def _playful(u, v, L, P):
    """유운: 곧은 세 마디 (u 0~1 = 세 마디 + 사이 사슬 둘)."""
    px = 1.0 / L
    w = max(0.03, 1.6 * px)
    gap = max(0.03, 2.0 * px)
    seg = (1 - 2 * gap) / 3
    for i in range(3):
        a0 = i * (seg + gap)
        if a0 <= u <= a0 + seg:
            q = (u - a0) / seg
            if abs(v) > w:
                return None
            cap = max(0.06, 2.0 * px / seg / L * L) if False else max(0.07, 1.6 * px / seg)
            if q < cap or q > 1 - cap:
                return P['cap'] if abs(v) < w * 0.85 or (q % 0.05) > 0.02 else P['hi2']
            # 사진의 무늬: 마디마다 비스듬한 검은 띠 둘 (띠는 축에 기운 평행사변형)
            sk = q + 0.08 * (v / w)
            band = any(abs(sk - c0) < 0.075 for c0 in ((0.33, 0.7) if i % 2 == 0 else (0.25, 0.62)))
            if band:
                return P['flame']
            return P['hi'] if v < -w * 0.35 else P['red']
        if a0 + seg < u < a0 + seg + gap and i < 2:  # 사슬
            return P['chain'] if abs(v) <= max(0.008, 0.6 * px) else None
    return None


def _fuuma(x, y, r, P):
    """풍마수리검: 가운데 (0,0), 반지름 r 안의 점 (x, y) 색. (원작: 펼친 날 넷이 X 자로, 모두 같은 쪽으로 휜 낫 모양 넓은 날,
    가운데 작은 고리와 구멍. 날 가운데 줄에 얕은 날 세움 줄, 바깥으로 휜 쪽이 날.)"""
    q = np.hypot(x, y) / r
    if q > 1:
        return None
    if q < 0.075:
        return None  # 고리 구멍
    if q < 0.165:
        return P['hub'] if q > 0.12 else P['hubhi']
    for k in range(4):
        th = k * np.pi / 2 + np.pi / 4
        u = (x * np.cos(th) + y * np.sin(th)) / r  # 날 축을 따라
        v = (-x * np.sin(th) + y * np.cos(th)) / r  # 날 축에 수직
        if not 0.1 <= u <= 1.0:
            continue
        c = 0.5 * u ** 2.6  # (끝으로 갈수록 한쪽으로 크게 휨: 낫)
        w = 0.13 * np.sin(np.pi * (u - 0.1) / 0.9) ** 1.1 + 0.012
        d = v - c
        if -0.55 * w <= d <= w:
            if d > 0.6 * w:
                return P['edge']
            if abs(d - 0.2 * w) < 0.09 * w + 0.02:
                return P['bevel']
            return P['blade'] if d > 0.2 * w else P['back']
    return None


PAL = {
    'tanjiro': {'blade': (24, 24, 30), 'edge': (92, 96, 110), 'tsuba': (30, 30, 34), 'wrap': (26, 24, 28), 'dia': (150, 32, 40),
                'kashira': (40, 40, 44)},
    'zenitsu': {'blade': (196, 200, 210), 'edge': (236, 238, 244), 'bolt': (255, 206, 40), 'bolt2': (246, 140, 30),
                'tsuba': (232, 180, 40), 'wrap': (246, 244, 236), 'dia': (250, 200, 40), 'kashira': (220, 170, 40)},
    'inosuke': {'blade': (112, 124, 150), 'edge': (172, 184, 206), 'tsuba': (90, 96, 108), 'wrap': (40, 48, 92),
                'dia': (170, 186, 220), 'kashira': (70, 74, 86)},
    'zangetsu': {'blade': (24, 24, 30), 'edge': (214, 220, 232), 'wrap': (28, 26, 30), 'dia': (150, 30, 36), 'chain': (170, 176, 188)},
    'kokusen': {'red': (204, 30, 30), 'hi': (240, 84, 70), 'cap': (24, 22, 26), 'hi2': (70, 70, 78), 'flame': (28, 22, 24), 'chain': (150, 150, 160)},
    'fuuma': {'blade': (196, 202, 214), 'edge': (246, 248, 252), 'back': (138, 144, 158), 'bevel': (110, 116, 130),
              'hub': (84, 88, 98), 'hubhi': (200, 204, 214)},
    'tessaiga': {'blade': (190, 196, 204), 'edge': (240, 242, 246), 'back': (128, 134, 146), 'wrap': (110, 104, 96),
                 'wrap2': (60, 56, 52), 'fur': (252, 250, 244), 'fur2': (214, 206, 190)},
}


def draw_shuriken(a, c, r, P=None):
    """a(제자리)를 비우고 가운데 c, 반지름 r의 풍마수리검 (+ 외곽선)."""
    P = P or PAL['fuuma']
    H, W = a.shape[:2]
    out = np.zeros_like(a)
    for y in range(max(0, int(c[1] - r - 1)), min(H, int(c[1] + r + 2))):
        for x in range(max(0, int(c[0] - r - 1)), min(W, int(c[0] + r + 2))):
            col = _fuuma(x + 0.5 - c[0], y + 0.5 - c[1], r, P)
            if col is not None:
                out[y, x, :3] = col
                out[y, x, 3] = 255
    from scipy.ndimage import binary_dilation
    solid = out[..., 3] > 0
    out[binary_dilation(solid) & ~solid] = (*OUTLINE, 255)
    a[...] = out
    return a


# 바탕 무기보다 길게 (참고 사진의 비율: 철쇄아는 큰 칼)
LONGER = {'miroku': 1.25, 'sasuke': 1.3, 'sesshomaru': 1.15, 'jinwoo': 1.3, 'tessaiga': 1.3, 'nanami': 0.6, 'itachi': 0.9, 'itachi_sheath': 0.9, 'hakai': 0.3}  # (나나미: 원작은 팔뚝 남짓한 짧은 칼, 2026-12-10 사용자 "저렇게 길지 않을텐데")
# (손잡이를 바탕 손잡이보다 조금 길게: 손 아래로 끝이 살짝 보이게. 참월은 천 감은 긴 자루)
HANDLE = {'zangetsu': 1.4}


def _edge_n(d):
    n = np.array([-d[1], d[0]])
    return -n if n[1] < 0 else n


# 원작 사진에서 곧게 편 그림 (tools/collab_refs.py build의 OUT_DIR; seorabeol_weapon_assets.py가 GEAR_DIR/collab_ref로 정함). 있으면
# draw_weapon은 그것을 게임 크기로 줄여(면적 평균, 알파는 딱 끊음) 색 수를 줄이고(16색) 조금 또렷하게 한 뒤 축에 붙인다 — 사용자
# "원작 이미지를 게임 크기 비율로 맞추고 거기에 덧대서 도트를 수정". 아주 작은 칸에서는 칼날이 1px 아래로 사라지지 않게 두께만 늘림.
REF_DIR = None
# (유운: 사진은 세 마디가 꺾여 겹쳐 곧게 펴면 들쭉날쭉 — 사진의 무늬(붉은 바탕에 비스듬한 검은 띠 둘, 검은 쇠끝)를 그대로 그림으로)
NO_REF = {'kokusen'}
_REF = {}


def ref_small(key, L):
    """key의 원작 그림을 길이 L px로 줄인 도트 (RGBA 배열) 또는 None."""
    import os
    from PIL import Image, ImageEnhance
    if not REF_DIR or key in NO_REF or not os.path.exists(os.path.join(REF_DIR, key + '.png')):
        return None
    ck = (key, int(round(L)))
    if ck in _REF:
        return _REF[ck]
    src = Image.open(os.path.join(REF_DIR, key + '.png')).convert('RGBA')
    W, H = src.size
    s = L / W
    al = np.asarray(src)[..., 3] > 0
    col = al[:, int(W * 0.7)]
    bh = max(1, col.sum())  # (칼날 70% 자리의 두께, 원작 px)
    thick = float(np.clip(1.5 / (bh * s), 1.0, 2.0))
    h = max(1, int(round(H * s * thick)))
    pm = src.convert('RGBa').resize((max(1, int(round(L))), h), Image.BOX).convert('RGBA')
    arr = np.asarray(pm).copy()
    arr[..., 3] = np.where(arr[..., 3] >= 110, 255, 0)
    rgb = Image.fromarray(arr[..., :3])
    rgb = ImageEnhance.Color(ImageEnhance.Contrast(rgb).enhance(1.15)).enhance(1.2)
    q = rgb.quantize(16, method=Image.Quantize.MEDIANCUT).convert('RGB')
    arr[..., :3] = np.asarray(q)
    _REF[ck] = arr
    return arr


def draw_ref(a, sm, hilt, d, n):
    """줄인 도트 sm(가로 = 손잡이 끝 → 칼끝, 세로 가운데 = 중심선)을 a에 hilt에서 d 방향으로 (가장 가까운 픽셀) + 외곽선."""
    H, W = a.shape[:2]
    out = np.zeros_like(a)
    ys, xs = np.mgrid[0:H, 0:W]
    rx, ry = xs + 0.5 - hilt[0], ys + 0.5 - hilt[1]
    U = rx * d[0] + ry * d[1]
    V = rx * n[0] + ry * n[1]
    sx = np.floor(U).astype(int)
    sy = np.floor(V + sm.shape[0] / 2).astype(int)
    ok = (sx >= 0) & (sx < sm.shape[1]) & (sy >= 0) & (sy < sm.shape[0])
    px = sm[np.clip(sy, 0, sm.shape[0] - 1), np.clip(sx, 0, sm.shape[1] - 1)]
    m = ok & (px[..., 3] > 0)
    out[m] = px[m]
    from scipy.ndimage import binary_dilation
    solid = out[..., 3] > 0
    out[binary_dilation(solid) & ~solid] = (*OUTLINE, 255)
    a[...] = out
    return a


def draw_weapon(a, key, hilt, d, L, n=None, sy=None):
    """a(RGBA, 제자리)를 비우고 key의 칼을 손잡이 끝 hilt에서 d 방향 길이 L로 새로 그림 (+ 짙은 외곽선 한 겹)."""
    if n is None:
        n = np.array([-d[1], d[0]])
        if n[1] < 0:  # (날 쪽은 아래로)
            n = -n
    import collab_px
    sm = collab_px.scaled(key, L, sy)
    if sm is None:
        sm = ref_small(key, L)
    if sm is not None:
        return draw_ref(a, sm, hilt, d, n)
    P = PAL[key]
    H, W = a.shape[:2]
    out = np.zeros_like(a)
    ys, xs = np.mgrid[0:H, 0:W]
    rx, ry = xs + 0.5 - hilt[0], ys + 0.5 - hilt[1]
    U = (rx * d[0] + ry * d[1]) / L
    V = (rx * n[0] + ry * n[1]) / L
    near = (U > -0.4) & (U < 1.02) & (np.abs(V) < 0.3)
    for y, x in zip(*np.nonzero(near)):
        u, v = U[y, x], V[y, x]
        if key in ('tanjiro', 'zenitsu', 'inosuke'):
            c = _katana(u, v, L, P, key)
        elif key == 'zangetsu':
            c = _zangetsu(u, v, L, P)
        elif key == 'kokusen':
            c = _playful(u, v, L, P)
        else:
            c = _tessaiga(u, v, L, P)
        if c is not None:
            out[y, x, :3] = c
            out[y, x, 3] = 255
    solid = out[..., 3] > 0
    from scipy.ndimage import binary_dilation
    ring = binary_dilation(solid) & ~solid
    out[ring] = (*OUTLINE, 255)
    a[...] = out
    return a


def yeon_icon(assets, key):
    """연 스타일룸 바탕 무기의 아이콘(ycostume/i/<id>.png)을 STYLES[key]로 다시 칠한 PIL 그림 (없으면 None)."""
    import os
    from PIL import Image
    p = os.path.join(assets, 'ycostume', 'i', f'{YEON_BASE[key][0]}.png')
    if not os.path.isfile(p):
        return None
    return Image.fromarray(restyle(np.asarray(Image.open(p).convert('RGBA')), key))
