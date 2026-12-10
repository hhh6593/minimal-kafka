"""콜라보 무기 도트 (손으로 찍은 점).

원작 사진(collab_refs.py로 곧게 편 것)을 게임 크기(길이 44 px 남짓)로 줄여 놓고, 그 위에서
윤곽과 무늬를 한 점씩 다시 찍은 그림. 가로 = 손잡이 끝(왼쪽) → 칼끝(오른쪽), 가운데 줄 = 손에 쥐는 중심선,
아래쪽 = 날 쪽. collab_restyle.draw_weapon이 이것을 길이 L에 맞춰 (가장 가까운 픽셀로) 늘여 붙임.
"""
import numpy as np

# 글자 → 색. 글자마다 무기별 팔레트에서 찾고, 없으면 공통에서 찾음.
COMMON = {
    'K': (28, 26, 32), 'k': (58, 58, 70), 'S': (196, 202, 214), 's': (242, 244, 250),
    'W': (240, 238, 228), 'w': (176, 176, 186), 'G': (78, 80, 92), 'g': (130, 134, 148),
}
PALS = {
    'tanjiro': {'R': (196, 32, 44), 'r': (120, 22, 32), 'k': (50, 52, 64)},
    'zenitsu': {'Y': (240, 196, 40), 'y': (176, 128, 20), 'L': (255, 222, 60), 'W': (246, 244, 236)},
    'inosuke': {'B': (58, 66, 96), 'b': (100, 110, 140), 'c': (196, 202, 216), 'W': (226, 226, 232)},
    'zangetsu': {'C': (150, 150, 160), 'c': (104, 104, 114)},
    'frieren': {'M': (128, 40, 44), 'm': (84, 24, 30), 'O': (232, 184, 64), 'W': (240, 242, 248), 'w': (176, 182, 198),
                'R': (220, 28, 40), 'r': (140, 10, 22), 'h': (255, 190, 190), 'B': (206, 30, 44)},
    'megumin': {'N': (120, 76, 42), 'n': (76, 46, 26), 'O': (232, 184, 64), 'R': (230, 40, 30), 'r': (150, 16, 12), 'h': (255, 200, 170)},
    'tessaiga': {'F': (255, 254, 248), 'f': (222, 214, 196), 'h': (170, 158, 136),
                 'B': (30, 32, 52), 'b': (226, 224, 216)},
}

# 탄지로: 검은 칼날에 은빛 날선, 검은 손잡이 끈 사이로 검붉은 마름모, 검은 바퀴 날밑.
TANJIRO = [
    "............GG..............................",
    "...........GKKG.............................",
    "KKrKKrKKrKKGKkGKkkkkkkkkkkkkkkkkkkkkkkkkkk..",
    "KRKRRKRRKRRGKKGgKKKKKKKKKKKKKKKKKKKKKKKKKKKk",
    "KKrKKrKKrKKGKkGSSSSSSSSSSSSSSSSSSSSSSSSSSs..",
    "...........GKKG.............................",
    "............GG..............................",
]
# 젠이츠: 흰 손잡이 끈에 금빛 세모, 금빛 날밑, 검은 칼날 위로 노란 번개가 지그재그로 달리고 아래는 은빛 날.
ZENITSU = [
    "............yy..............................",
    "...........yYYy.............................",
    "WWYWWYWWYWWyYWyWLLLkkkLLLkkkLLLkkkLLLkkkLL..",
    "WYWYYWYYWYYyYYyWKKLLLLKKLLLLKKLLLLKKLLLLKKLL",
    "WWYWWYWWYWWyYWyWSSSSSSSSSSSSSSSSSSSSSSSSSs..",
    "...........yYYy.............................",
    "............yy..............................",
]
# 이노스케: 흰 천으로 감은 손잡이, 날밑 없이, 쪽빛 잿빛 칼날의 등은 매끈하고 날 쪽만 톱니처럼 들쭉날쭉 빠짐.
INOSUKE = [
    "............................................",
    "............................................",
    "wWwwWwwWwwWgGbbbbbbbbbbbbbbbbbbbbbbbbbbbbb..",
    "WwWWwWWwWWwgGBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBk",
    "wWwwWwwWwwWgGcc.Bcc.Bcc.Bcc.Bcc.Bcc.Bcc.Bc..",
    "..............c...c...c...c...c...c...c.....",
    "............................................",
]
# 참월(시해): 날밑 없는 큰 식칼 모양. 검은 몸통 아래로 넓은 은빛 날, 비스듬히 잘린 칼끝, 흰 천 손잡이와 끝의 사슬.
ZANGETSU = [
    "..................................................",
    "..................................................",
    "..................................................",
    "..................................................",
    "..................................................",
    "............KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK...",
    "wWwWwWwWwWwKkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkKK..",
    "WwWwWwWwWwWKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.",
    "wWwWwWwWwWwKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK",
    "c...........KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK",
    "C...........KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK.",
    "c...........SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS..",
    ".C..........SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS...",
    ".c..........ssssssssssssssssssssssssssssssssss....",
    "..C...............................................",
]
# 철쇄아(변화): 흰 털 뭉치를 단 넓은 송곳니 칼. 손잡이는 검은 끈에 흰 마름모. 칼날은 밑동이 넓고 날 쪽이 둥글게 부풀어 위로 휜 끝으로 모임.
TESSAIGA = [
    "..........fFFf..............................",
    ".........fFFFFf.............................",
    "........hfFFFFFfSSSSSSSSSSSSSSSgg...........",
    "........fFFFFFFFSSSSSSSSSSSSSSSSSSSSgg......",
    "bBbbBbbBfFFFFFFFSSSSSSSSSSSSSSSSSSSSSSSSgg..",
    "BbBBbBBbfFFFFFFFSSSSSSSSSSSSSSSSSSSSSSSSSSSs",
    "bBbbBbbBfFFFFFFFSSSSSSSSSSSSSSSSSSSSSSSSSSs.",
    "........fFFFFFFFSSSSSSSSSSSSSSSSSSSSSSSSss..",
    "........hfFFFFFfsSSSSSSSSSSSSSSSSSSSSSss....",
    ".........hfFFFfhsssSSSSSSSSSSSSSSSsss.......",
    "..........hffh...sssssssssssssssss..........",
]

# 프리렌의 지팡이 (장송의 프리렌): 검붉은 자루에 금빛 띠, 꼭대기는 은빛 고리 안에 붉은 보석, 고리 밑에 붉은 리본.
# (가로 = 자루 밑동(왼쪽) → 머리(오른쪽). 지팡이는 날밑이 없어 손잡이를 따로 맞추지 않고 바탕 지팡이 길이 그대로)
FRIEREN = [
    "....................................WWWWWW..",
    "...................................WW....WW.",
    "..................................WW..RR..WW",
    "OOmmmmmmmmmmmmmmmmmmmmmmOOmmmmmOOmW..RhRR..W",
    "OOMMMMMMMMMMMMMMMMMMMMMMOOMMMMMOOMW.RRRRRR.W",
    "OOmmmmmmmmmmmmmmmmmmmmmmOOmmmmmOOmw..RrrR..w",
    ".................................BBw..RR..ww",
    ".................................B.ww....ww.",
    "..................................B.wwwwww..",
]
# 메구밍의 지팡이 (이 멋진 세계에 축복을!): 마디 진 갈색 나무 자루, 금빛 띠, 꼭대기가 갈고리처럼 말려 붉은 보석을 감쌈.
MEGUMIN = [
    "...................................nNNNNn...",
    "..................................nN....Nn..",
    "..................................N..ORRO.N.",
    "nnnnnNnnnnnnnNnnnnnnnNnnnnnnOOnnnN..RhRR..N.",
    "NNNNNNNNNNNNNNNNNNNNNNNNNNNNOONNNN..RRRr..N.",
    "nnnnnNnnnnnnnNnnnnnnnNnnnnnnOOnnnn..ORRO.Nn.",
    "......................................nNNn..",
    "............................................",
    "............................................",
]

# 나나미(주술회전): 넓고 무딘 칼, 칼몸은 흰 바탕에 검은 땡땡이 천을 감고 끝만 잿빛 쇠가 드러남, 짧은 검은 손잡이, 작은 네모 날밑.
NANAMI = [
    "........................................",
    "..........GG............................",
    "..........ggwwwwwwwwwwwwwwwwwwwwwwww....",
    "KkKkKkKkKkggWWWWKWWWWWWKWWWWWWKWWSSSS...",
    "kgkKgKkgkKggWKWWWWWWKWWWWWWKWWWWWSSSSS..",
    "KkKkKkKkKkggWWWKWWWWWWKWWWWWWKWWWSSSSSS.",
    "..........ggwwwwwwwwwwwwwwwwwwwwwsssssss",
    "..........GG............................",
    "........................................",
]

# 날밑(손잡이가 끝나고 칼날이 시작하는 곳) 가운데 칸: 바탕 무기의 날밑 자리에 이 칸을 맞춤 (collab_restyle.decorate)
GUARD = {'nanami': 11, 'tanjiro': 13, 'zenitsu': 13, 'inosuke': 12, 'zangetsu': 11, 'tessaiga': 12}

SPRITES = {'tanjiro': TANJIRO, 'zenitsu': ZENITSU, 'inosuke': INOSUKE,
           'zangetsu': ZANGETSU, 'tessaiga': TESSAIGA, 'frieren': FRIEREN, 'megumin': MEGUMIN, 'nanami': NANAMI}


def sprite(key):
    """key의 도트 (RGBA 배열, 세로 가운데 줄 = 중심선) 또는 None."""
    rows = SPRITES.get(key)
    if rows is None:
        return None
    W = max(len(r) for r in rows)
    pal = dict(COMMON, **PALS.get(key, {}))
    a = np.zeros((len(rows), W, 4), np.uint8)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != '.':
                a[y, x, :3] = pal[ch]
                a[y, x, 3] = 255
    return a


def scaled(key, L):
    """길이 L에 맞춰 가장 가까운 픽셀로 늘이거나 줄인 도트. 세로도 같은 배율이되 칼날이 한 줄로 뭉개지지 않게 최소 1배."""
    a = sprite(key)
    if a is None:
        return None
    H, W = a.shape[:2]
    s = L / W
    sy = max(s, 1.0) if s < 1 else s
    nW, nH = max(1, int(round(W * s))), max(1, int(round(H * sy)))
    xi = np.minimum((np.arange(nW) / s).astype(int), W - 1)
    yi = np.minimum((np.arange(nH) / sy).astype(int), H - 1)
    return a[yi][:, xi]


def scaled2(key, Lh, Lb):
    """손잡이(날밑 앞까지)는 Lh px, 날밑부터 칼끝은 Lb px로 따로 늘인 도트. 세로는 칼날 배율(최소 1배).
    (바탕 무기의 손잡이가 짧아 칼날 배율로 손잡이까지 늘이면 손 아래로 긴 자루가 늘어져 '손잡이 위를 잡은' 꼴이 됨, 2026-12-10)"""
    a = sprite(key)
    if a is None:
        return None
    H, W = a.shape[:2]
    gs = GUARD[key] - 1  # (날밑이 시작하는 칸: 날밑 가운데 칸의 한 칸 앞)
    sb = Lb / (W - gs)
    sy = max(sb, 1.0)
    nh, nb = max(1, int(round(Lh))), max(1, int(round(Lb)))
    xh = np.minimum((np.arange(nh) * gs / nh).astype(int), gs - 1)
    xb = gs + np.minimum((np.arange(nb) / sb).astype(int), W - gs - 1)
    xi = np.concatenate([xh, xb])
    nH = max(1, int(round(H * sy)))
    yi = np.minimum((np.arange(nH) / sy).astype(int), H - 1)
    return a[yi][:, xi]
