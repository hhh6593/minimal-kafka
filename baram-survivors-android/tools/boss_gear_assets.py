#!/usr/bin/env python3
"""레이드 보스 장비의 그림 (2026-12-19, 사용자 "지금 레이드 보스 무기는 그냥 색칠놀이 아니야? 그리고 아이템 실제 외형이랑 아이콘도 다른데"):
바탕 무기(web/js/bossgear_base.js, 직업마다 연 코디 무기 레이어 — 손에 쥔 자리와 휘두름은 연 그대로) 위에 그 보스 그림에서 오려 낸 조각
(지금은 지옥의 뼈낫 날 하나: PARTS)을 칸마다 무기 끝에 붙이고, 바탕은 보스 빛깔로 옅게 물들인다.
조각이 없는 레이드는 바탕을 보스 빛깔로 구워 두기만 한다.
아이콘은 그 레이어의 한 칸(무기가 가장 크게 보이는 서기·걷기 칸)을 그대로 오려 키운 것 — 입은 모습과 같은 픽셀.
그림을 손으로 그리지 않는다: 연 무기 레이어 + 연 보스 그림 조각을 줄이고 돌려 붙일 뿐.

    boss_gear_assets.py build ASSETS GEAR_DIR --old=OLDBARAM_ITEMIMAGE_DIR [--into=WWW_ASSETS] [--only=raid_boar,...]
        (2026-12-19 셋째: 레이드마다 OLD 표의 옛 바람 아이템 그림 한 장을 11직업 손에 칸마다 쥐임 — transplant. OLD에 없는 레이드만 아래 예전 길.
         BOSS_GEAR_POSE_CACHE=DIR: 직업마다 손 자리 셈을 저장해 두 번째부터 빠르게)
        ASSETS: 지어 둔 www/assets (manifest.json, yhero2, ycostume, yunit, beast를 읽음)
        → GEAR_DIR/ybossgear_add/worn/ (레이어 s_bg_<레이드>_<직업>, 무사처럼 몸 뒤 부분이 있으면 wback도) + gicon/ (아이콘, 이름 "보스장비:<레이드>:<직업>")
        --into: 그 www/assets에도 바로 넣음 (yhero2/sinsu, gicon, manifest.json) — tools/repack_from_apk.py ycape_add()와 같은 일
    boss_gear_assets.py sheet ASSETS GEAR_DIR OUT_DIR       레이드마다 바탕과 새 그림, 11직업 서기·공격, 아이콘을 나란히 (점검용)

조각 표(PARTS): 보스 그림의 어느 동작 몇째 칸에서 어느 네모를 오릴지, 조각의 어느 쪽이 바깥(무기 끝 쪽)인지(up, 그림 좌표의 방향),
무기 길이에 대한 크기(k). 붙이는 자리: 칸마다 몸 가운데에서 가장 먼 무기 픽셀(끝)에, 무기의 긴 축을 따라 바깥을 향하게.
격투가(권갑)·궁사(활)·천인(호리병)은 끝 대신 무기 가운데에 (주먹 끝·활 끝에 머리가 달리면 어색): MID_CLASSES.
그림은 저장소에 넣지 않는다 (tools/repack_from_apk.py ycape_add가 GEAR_DIR/ybossgear_add를 합친다).
"""
import json
import math
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = "ybossgear_add"
CLASSES = ["warrior", "rogue", "mage", "poet", "magus", "celestial", "dokkaebi", "reaper", "archer", "lancer", "monk"]
MID_CLASSES = {"monk", "archer", "celestial"}

# 레이드: 보스 그림(yunit id, 또는 beast:<키>), 동작, 칸, 오릴 네모(그 칸 좌표, 시트 배율 그대로), up(조각의 바깥 방향), k(무기 길이에 대한 조각 크기),
# tint(바탕 물들일 색 — 없으면 bossgear.js의 tint), ts(물들임 세기)
# (2026-12-19 다시 봄: 게임 크기에서 덩어리로 읽히던 조각(20px 안팎의 머리, 어두운 덩이)은 모두 뺐다. 게임 크기(1배)에서 또렷한 지옥의 뼈낫만 남김:
#  수호천장 날개는 창 끝의 흰 덩이, 화령 불 정령은 횃불 위의 어두운 덩이로 보여 뺌.
#  나머지 레이드는 조각 없이 바탕을 보스 빛깔로 구운 것: 그래도 아이콘은 같은 레이어에서 오리므로 입은 모습과 같다.)
PARTS = {
    "raid_hell": dict(src="y92240", anim="idle_down", f=0, box=(0, 54, 44, 94), up=(-0.8, -0.6), k=0.55, what="뼈낫 날"),
}


# 옛 바람 무기 그림을 연 영웅 손에 (2026-12-19 다시, 사용자 "보스무기인데 이미 기존 무기랑 겹치는것들이 보임"): 연 코디 무기 바탕은 모두 어딘가의 진품,
# 사냥터 무기, 조합 무기가 이미 쓰는 그림이었다 (31 보스 341칸 가운데 300칸 넘게 그림이 같거나 빛깔만 다름 — $S/bossgear4/clash.json).
# 이제 보스마다 옛 바람의나라 아이템 그림(imgs/oldbaram_images/itemImage, 구바람 무기 열한 자루가 쓰는 번호는 뺌) 한 장을 골라, 11직업 모두
# 그 직업 무기를 쥔 손과 무기 선을 따라 칸마다 쥐여 준다 (tools/sinsu_worn.py weapon_layers의 picture 길: 청룡신검, 명품의 칼과 같은 길).
# 그림은 줄이고 돌리기만 (손으로 그린 픽셀 없음). 궁사·격투가·천인도 보스의 그 한 자루를 든다 (연 활·권갑·호리병 바탕은 남은 것이 없음).
# img: 옛 아이템 번호. flip: 쥐는 끝을 반대로. grip/tip: 그 그림에서 쥐는 곳과 끝 (없으면 긴 축의 아래쪽 끝이 쥐는 곳). hold: 긴 자루를 쥐는 자리(아래에서 몇 분의).
# size: 손에서 끝까지 영웅 키의 몇 배 (기본 0.5, 창술사는 1.05와 hold 0.35). ts: 보스 빛깔로 물들일 세기 (0이면 옛 그림 빛깔 그대로).
# up: 키우는 길을 그 무기만 바꿈 (기본 UP_HOW). sat, val: 그림 전체의 빛깔 진하기와 밝기 (tone: 너무 쨍한 형광빛만 고르게 누그러뜨림, 손댄 픽셀 없음).
OLD = {
    "raid_boar": dict(img=1142, ts=0.0, what="휘어진 엄니"),
    "raid_tiger": dict(img=2349, ts=0.0, what="흰 바탕 금빛 톱날 칼"),
    "raid_goblin": dict(img=645, ts=0.0, up="scale2x", what="쇠가시 박힌 방망이"),
    "raid_hydra": dict(img=1181, ts=0.35, what="세 갈래 머리 갈고리"),
    "raid_sorcerer": dict(img=1174, ts=0.0, what="눈알 박힌 검은 지팡이"),
    "raid_sea": dict(img=1103, ts=0.0, hold=0.2, what="푸른 삼지창"),
    "raid_fire": dict(img=1964, ts=0.0, hold=0.2, what="불 켠 횃대"),
    "raid_wukong": dict(img=1457, ts=0.0, hold=0.3, flip=True, what="금테 두른 붉은 봉"),
    "raid_musin": dict(img=59, ts=0.0, what="불꽃 칼"),
    "raid_gwoe": dict(img=1123, ts=0.2, what="큰 뼈"),
    "raid_varuna": dict(img=1585, ts=0.0, hold=0.2, what="물빛 갈고리"),
    "raid_brit": dict(img=926, ts=0.25, what="검푸른 날개 칼"),
    "raid_agni": dict(img=796, ts=0.0, what="붉고 노란 칼"),
    "raid_airavata": dict(img=790, ts=0.0, what="상아빛 가지 칼"),
    "raid_yonggung": dict(img=789, ts=0.55, what="산호 가지"),
    "raid_hell": dict(img=30018, ts=0.0, hold=0.2, what="검은 낫"),
    "raid_heaven": dict(img=1963, ts=0.0, what="번개 칼"),
    "raid_igye": dict(img=1617, ts=0.0, hold=0.2, what="과녁 박힌 광선대"),
    "raid_sahyung": dict(img=639, ts=0.0, what="붉은 장식 칼"),
    "raid_asura": dict(img=929, ts=0.3, what="여러 날 묶음"),
    "raid_amheuk": dict(img=773, ts=0.2, what="검은 휜 칼"),
    "raid_abyss": dict(img=2352, ts=0.0, what="피 묻은 칼"),
    # (오타케마루의 세 명검, 2026-12-19 사용자 "세명검인데 검 한자루인 것도 이상하네": 옛 그림 1966 한 자루 대신 연 원본 '날아다니는 명검'
    #  유닛 그림 셋 ($S/raid2/three_swords.md, 보스 bossblade.js와 같은 그림). 손에는 소통련(y550225), 나머지 둘(대통련 y550226, 켄묘렌 y550227)은
    #  bossgear.js aura.blades로 몸 뒤에 떠 있고, 아이콘은 세 자루를 부채꼴로 (hover). unit: 옛 그림 대신 yunit 첫 칸, 칼날이 아래라 flip)
    #  (2026-12-19 다시, 사용자 "끝날이 왜 다 잘려있지 그리고 무기 모션이 이상한데": 칼끝을 살린 그림(whole_sword), 테두리 덧두르지 않음(outline),
    #   키의 0.62배까지(maxlen, 자른 직업은 주먹에서 2.5px 뒤가 칼자루 끝: pommel), 공격 칸에 휘두름 띠(trail, 소통련의 보랏빛))
    "raid_otake": dict(unit="y550225", flip=True, ts=0.0, hover=("y550226", "y550227"), outline=False, maxlen=0.62, pommel=2.5,
                       trail=(200, 170, 255), what="소통련 (보라 코등이 일본도), 대통련과 켄묘렌은 떠 있음"),
    "raid_gumiho": dict(img=1604, ts=0.3, what="꼬리 같은 휜 날"),
    "raid_choou": dict(img=2100, ts=0.0, sat=0.6, what="초록 가시 가지"),
    "raid_vasuki": dict(img=2344, ts=0.0, hold=0.2, what="뱀 머리 지팡이"),
    "raid_jiju": dict(img=1998, ts=0.35, what="가는 독침"),
    "raid_yongma": dict(img=1969, ts=0.0, hold=0.2, what="붉은 술 단 극"),
    "raid_suhwa": dict(img=2009, ts=0.0, hold=0.2, what="초승달 지팡이"),
    "raid_cheongrin": dict(img=1160, ts=0.0, hold=0.2, what="푸른 창"),
    "raid_svarga": dict(img=2357, ts=0.0, hold=0.2, what="금빛 수정 창"),
}
# 구바람 무기(web/js/oldbaram.js LINE)와 다른 데(prepare_assets.py ITEMS)가 이미 쓰는 옛 그림: 고르지 않는다
OLD_TAKEN = {649, 2000, 1473, 211, 49, 628, 4006, 2004, 52, 913, 629, 1145, 1146, 1116, 1141, 1161, 1155, 1149, 1148, 1163, 1125}


def whole_sword(A, uid, n=9):
    """연 유닛 그림의 첫 칸을 칸 크기 그대로, 땅에 박혀 잘린 칼끝을 살려서 (2026-12-19 사용자 "끝날이 왜 다 잘려있지"):
    날아다니는 명검 셋(y550225/6/7)은 첫 칸이 땅에 꽂힌 칼이라 칼날 맨 아래 줄이 날 폭 그대로 평평하게 잘려 있다 (다른 칸, 다른 시트에도
    온전한 칼이 없음). 맨 아래 n줄을 차례로 좁혀 끝을 세운다: 줄마다 그 줄의 원래 안쪽 픽셀을 폭만 줄여 (가장 가까운 것 고르기) 가운데에
    다시 놓고, 양끝은 그 줄의 테두리 빛깔, 맨 끝 한 점도 테두리 빛깔. 새로 칠한 픽셀은 없다 (원래 픽셀을 고르고 옮기기만).
    칼끝 y와 칸 크기는 그대로라 손잡이·칼끝 자리 표(three_swords.md, bossblade.js OTAKE.swords)를 바꾸지 않아도 된다."""
    a = np.array(A.boss_frame(uid, "idle_down", 0).convert("RGBA"))
    op = a[..., 3] > 100
    rows = np.nonzero(op.any(1))[0]
    if not len(rows):
        return a
    yb = int(rows.max())
    last = np.nonzero(op[yb])[0]
    if last.max() - last.min() < 2:
        return a  # (이미 끝이 서 있음)
    N = max(2, min(n, (yb - int(rows.min())) // 4))
    out = a.copy()
    for j in range(N):
        y = yb - N + 1 + j
        xs = np.nonzero(op[y])[0]
        if not len(xs):
            continue
        x0, x1 = int(xs.min()), int(xs.max())
        row = a[y, x0:x1 + 1].copy()
        ol, inner = row[0], row[1:-1]
        wn = int(round(len(inner) * (1 - (j + 1) / N)))
        if wn > 0:
            idx = np.minimum(len(inner) - 1, ((np.arange(wn) + 0.5) * len(inner) / wn).astype(int))
            new = np.concatenate([ol[None], inner[idx], ol[None]])
        else:
            new = ol[None]
        out[y] = 0
        sx = int(round((x0 + x1) / 2 - (len(new) - 1) / 2))
        out[y, sx:sx + len(new)] = new
    return out


def unit_picture(A, uid):
    """연 유닛 그림의 첫 칸 (날아다니는 명검처럼 유닛 자체가 무기 한 자루인 것), 끝을 살려(whole_sword) 빈 데를 오려서."""
    im = Image.fromarray(whole_sword(A, uid))
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def old_picture(old_dir, spec, A=None):
    """옛 그림 한 장: (픽셀, 쥐는 곳, 끝). 쥐는 곳은 긴 축의 두 끝 가운데 아래쪽 (가로로 누우면 왼쪽).
    spec unit: 옛 그림 대신 연 유닛 그림 (A 필요)."""
    if spec.get("pixels") is not None:
        # (tools/weapon_motion.py: 그 무기의 지금 레이어 한 칸에서 오린 그림 — 쥐는 곳과 끝도 같이 준다)
        a = np.array(spec["pixels"], np.uint8)
    elif spec.get("unit"):
        a = np.array(unit_picture(A, spec["unit"]).convert("RGBA"))
    else:
        a = np.array(Image.open(os.path.join(old_dir, "%d.png" % spec["img"])).convert("RGBA"))
    a[..., 3] = np.where(a[..., 3] > 100, 255, 0)
    ys, xs = np.nonzero(a[..., 3])
    P = np.stack([xs, ys], 1).astype(float)
    c = P.mean(0)
    w, v = np.linalg.eigh(np.cov((P - c).T))
    u = v[:, 1]
    pr = (P - c) @ u
    # (끝은 긴 축의 맨 끝 픽셀들 (끝에서 1px 안): 2% 분위로 잡으면 굵은 자루 끝이 안쪽으로 들어와, 연 본보기의 자루 끝과 큰 직업에서 4px까지 어긋났다)
    e1, e2 = P[pr <= pr.min() + 1].mean(0), P[pr >= pr.max() - 1].mean(0)
    lo, hi = (e1, e2) if (e1[1] > e2[1] + 1 or (abs(e1[1] - e2[1]) <= 1 and e1[0] < e2[0])) else (e2, e1)
    if spec.get("flip"):
        lo, hi = hi, lo
    g = tuple(spec.get("grip", lo))
    t = tuple(spec.get("tip", hi))
    return a, g, t


# 키우고 줄이는 길 (2026-12-19 넷째, 사용자 "레이드 보스무기도 너무 이미지가 깨진다 이거 업스케일링 필요할거같은데"):
# 예전에는 옛 그림(20~45px)을 그 크기 그대로 최근접으로 돌리고(1px 자루가 계단처럼 끊기거나 두 겹이 됨) 0.4~1.1배로 고르게 줄여
# (빛깔이 섞여 덩이가 되고, 알파 110 아래로 옅어진 가는 자루가 끊김) 깨져 보였다. 이제 tools/pixel_upscale.py로 먼저 4배로 키워
# (UP_HOW: xBRZ) 큰 그림을 돌린 뒤, 칸마다 원작 빛깔 하나만 고르는 줄임(myeongpum_assets.pixel_down, 섞인 빛깔 없음)으로 줄이고
# 원작 빛깔 표로 되돌림(palette_snap) — RotSprite와 같은 생각. 화질 높음에서 쓰는 두 배 그림(meta.hd, n=UP_HD)도 같이 구워
# 휴대폰 화면(Z 3)에서 옛 그림의 픽셀이 거의 줄지 않은 채 보이게 한다.
# 연처럼 어두운 테두리 한 겹을 두름 (touch_up: 연 영웅과 연 무기는 테두리가 있어 작아도 꼴이 읽힘; 없으면 땅빛에 묻혔다 — $S/bossgear5/compare.png).
# BOSS_GEAR_UP=current: 예전 길 그대로 (비교용). BOSS_GEAR_HD=0: 두 배 그림 없이. BOSS_GEAR_OUTLINE=0: 테두리 없이.
# (UP_HD 3: 휴대폰 화질 높음은 Z 3(캔버스 3px가 게임 1px)이라, 2배 그림은 1.5배로 흐리게 늘고 3배 그림은 그대로 찍힌다. Z 2 기기는 3배를 부드럽게 줄여 씀.)
UP_HOW = os.environ.get("BOSS_GEAR_UP", "xbrz")
UP_HD = int(os.environ.get("BOSS_GEAR_HD", "3"))
UP_OUTLINE = os.environ.get("BOSS_GEAR_OUTLINE", "1") == "1"
UP_COVER = 0.3


def tone(a, sat=1.0, val=1.0):
    """그림 전체의 빛깔 진하기(sat)와 밝기(val)만 고르게 (손댄 픽셀 없음: 초우황의 형광 초록을 누그러뜨림)."""
    if sat == 1.0 and val == 1.0:
        return a
    rgb = a[..., :3].astype(np.float32)
    lum = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2])[..., None]
    out = (lum + (rgb - lum) * sat) * val
    a = a.copy()
    a[..., :3] = np.clip(out, 0, 255).astype(np.uint8)
    return a


def transplant(A, cls, spec, col, old_dir, how=None, hd=None, outline=None):
    """보스의 옛 그림 한 자루를 그 직업 연 영웅의 손에 칸마다 (sinsu_worn.weapon_layers, picture 길): 새 시트(weapon, 있으면 wback)와 메타.
    how: 키우는 길 (UP_HOW), hd: 두 배 그림의 배율 (0이면 없음; 있으면 메타에 'hd'와 그 그림 '_hdim')."""
    import tempfile
    sys.path.insert(0, HERE)
    import sinsu_worn as sw
    import pixel_upscale as U
    # (spec "up": 그 무기만 다른 키움 — 도깨비 방망이의 쇠가시는 xBRZ가 둥글게 녹여 Scale2x로 모서리를 지킴)
    how = how or spec.get("up") or UP_HOW
    hd = UP_HD if hd is None else hd
    outline = UP_OUTLINE if outline is None else outline
    pp, g, t = old_picture(old_dir, spec, A)
    if spec.get("ts"):
        pp = tint_arr(pp, col, spec["ts"])
    pp = tone(pp, spec.get("sat", 1.0), spec.get("val", 1.0))
    H = A.man["yhero2"][cls]
    h2 = os.path.join(A.root, "yhero2")
    rows = max(a["row"] for a in H["anims"].values()) + 1
    cols = max(a["n"] for a in H["anims"].values())
    height = hero_tall(A, cls)
    # (손 자리: 연 본보기 레이어를 칸마다 그대로 — ref_poses. 자루 끝이 그 레이어의 손 쪽 끝, 길이는 그 칸의 길이에 비례)
    poses, Lt, capped = held_poses(A, cls, spec, height)
    Lc = Lt
    if how == "current":
        def down(a, k):
            return sw.scaled(np.ascontiguousarray(a), k, 110)
    else:
        import myeongpum_assets as mp
        pal = U.palette(pp)
        f = 4
        big = U.up(pp, how)
        g = ((g[0] + 0.5) * f - 0.5, (g[1] + 0.5) * f - 0.5)
        t = ((t[0] + 0.5) * f - 0.5, (t[1] + 0.5) * f - 0.5)
        pp = big

        def down(a, k):
            return mp.despeckle(U.palette_snap(mp.pixel_down(np.ascontiguousarray(a), k, cover=UP_COVER), pal))
    conf = {"picture": (pp, g, t), "size": spec.get("size", 0.5)}
    if not spec.get("outline", outline):
        # (spec outline False: 연 유닛 그림처럼 제 테두리가 이미 있는 그림 — 테두리를 한 겹 더 두르면 줄였을 때 거의 검게 보였다)
        conf["outline"] = lambda x: np.pad(x, ((1, 1), (1, 1), (0, 0)))
    out = {}
    tconf = dict(conf)
    if spec.get("trail"):
        # (휘두름 띠: 연 본보기 무기의 공격 칸 띠를 칼 빛깔로, 칸마다 새 칼의 손과 각과 길이에 맞춰 — swing_band. 손 자리 셈과 검사는 띠 없이)
        tconf["trail_px"] = lambda row, f, n: swing_band(A, cls, poses, row, f, n, spec["trail"], Lt)

    def render1(ps, cf=conf):
        res = {}
        with tempfile.TemporaryDirectory() as td:
            got = sw.weapon_layers(h2, H, cls, "bgold", cf, None, ps, Lc, td, rows, cols, height, 1.0, down=down)
            for key, meta in got.items():
                sh = np.array(Image.open(os.path.join(td, os.path.basename(meta["file"]))).convert("RGBA"))
                sh, cell, foot = sw.tight(sh, rows, cols, meta["cell"], meta["foot"])
                res[meta["kind"]] = ({"cols": cols, "cell": list(cell), "foot": list(foot), "side": []}, Image.fromarray(sh))
        return res
    out = render1(poses)
    if how != "current":
        # (한 번 그려 칸마다 자루 끝을 재고, 어긋난 만큼 손 자리를 되밀어 다시 그림: 테두리, 줄임의 반올림, 자루 끝 부스러기 빼기로
        #  큰 직업에서 2~4px 어긋나던 것. 몸 앞뒤와 주먹 자리는 그대로)
        err = grip_err(out, poses)
        fixd = {}
        for k, v in poses.items():
            e = err.get(k)
            fixd[k] = {**v, "gx": v["gx"] - e[0], "gy": v["gy"] - e[1]} if e and math.hypot(e[0], e[1]) > 0.8 else v
        if any(fixd[k] is not poses[k] for k in poses):
            poses = fixd
            out = render1(poses)
    if spec.get("trail"):
        out = render1(poses, tconf)
    with tempfile.TemporaryDirectory() as td:
        if hd > 1 and how != "current":
            got2 = sw.weapon_layers(h2, H, cls, "bgold", tconf, None, poses, Lc, td, rows, cols, height, 1.0, down=down, hd=hd)
            for key, meta in got2.items():
                if meta["kind"] not in out:
                    continue
                im = Image.open(os.path.join(td, os.path.basename(meta["file"]))).convert("RGBA")
                m1 = out[meta["kind"]][0]
                m1["hd"] = {"cols": meta["cols"], "cell": meta["cell"], "foot": meta["foot"], "n": meta["n"]}
                m1["_hdim"] = im
    return out


def js_table():
    """bossgear_base.js의 바탕 표와 bossgear.js의 tint."""
    base = json.loads(re.search(r"BOSS_BASE = (\{.*\});", open(os.path.join(ROOT, "web/js/bossgear_base.js"), encoding="utf-8").read()).group(1))
    src = open(os.path.join(ROOT, "web/js/bossgear.js"), encoding="utf-8").read()
    tint = dict(re.findall(r"\b(raid_\w+): \{ name: '[^']*', tint: '(#[0-9a-fA-F]{6})'", src))
    return base, tint


class Assets:
    def __init__(self, root):
        self.root = root
        self.man = json.load(open(os.path.join(root, "manifest.json"), encoding="utf-8"))
        self.yc = json.load(open(os.path.join(root, "ycostume/index.json"), encoding="utf-8"))
        self._img = {}

    def img(self, rel):
        if rel not in self._img:
            self._img[rel] = Image.open(os.path.join(self.root, rel)).convert("RGBA")
        return self._img[rel]

    def layer(self, cls, kind, key):
        """연 코디 레이어 메타 (file은 yhero2 아래)."""
        L = self.yc["layers"].get(cls, {}).get(kind, {})
        if key in L:
            f, cols, cw, ch, fx, fy, side = self.yc["files"][L[key]]
            return {"file": f, "cols": cols, "cell": [cw, ch], "foot": [fx, fy], "side": side}
        m = self.man["yhero2"][cls]["layers"].get(kind, {}).get(key)
        return m

    def boss_frame(self, src, anim, f):
        if src.startswith("beast:"):
            k = src[6:]
            d = self.man["beast"][k]
            im = self.img(f"beast/{k}.png")
            cw, ch = d["cell"]
            return im.crop((f * cw, anim * ch, (f + 1) * cw, (anim + 1) * ch))
        d = self.man["yunit"][src]
        ext = d.get("ext", "png")
        p = f"yunit/{src}.{ext}"
        if not os.path.exists(os.path.join(self.root, p)):
            p = f"yunit/{src}.png"
        im = self.img(p)
        cw, ch = d["cell"]
        k = im.width / (cw * d["cols"])
        cw2, ch2 = int(cw * k), int(ch * k)
        a = d["anims"][anim]
        return im.crop((f * cw2, a["row"] * ch2, (f + 1) * cw2, (a["row"] + 1) * ch2))


def cut_part(A, spec):
    fr = A.boss_frame(spec["src"], spec["anim"], spec["f"])
    p = fr.crop(spec["box"])
    if spec.get("oval"):
        # 몸에 붙은 머리: 네모 안에 든 타원만 (몸통 조각이 네모로 따라오지 않게 — 둥근 머리 장식)
        a = np.array(p)
        h, w = a.shape[:2]
        yy, xx = np.mgrid[0:h, 0:w]
        a[..., 3] = np.where(((xx + 0.5 - w / 2) / (w / 2)) ** 2 + ((yy + 0.5 - h / 2) / (h / 2)) ** 2 <= 1, a[..., 3], 0)
        p = Image.fromarray(a)
    if spec.get("keep"):
        # 색으로 골라 남김 (엄니처럼 털 속의 밝은 조각만): keep = (밝기 하한, 밝기 상한) 또는 'sat'(빛깔 진한 것)
        a = np.array(p)
        lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
        lo, hi = spec["keep"]
        a[..., 3] = np.where((lum >= lo) & (lum <= hi), a[..., 3], 0)
        p = Image.fromarray(a)
        # 작은 부스러기 빼기: 이웃이 적은 픽셀
        m = Image.fromarray(((a[..., 3] > 0) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
        a[..., 3] = np.where(np.array(m) > 0, a[..., 3], 0)
        p = Image.fromarray(a)
    bb = p.getbbox()
    return p.crop(bb) if bb else p


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def tint_arr(a, col, s):
    """바탕 무기를 보스 빛깔로 옅게: 밝기는 그대로, 빛깔만 col 쪽으로 s만큼 (외곽선 같은 아주 어두운 픽셀은 그대로)."""
    rgb = a[..., :3].astype(np.float32)
    lum = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2])[..., None]
    c = np.array(col, np.float32)
    cl = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
    tgt = np.clip(c * (lum / max(cl, 1)), 0, 255)
    w = s * np.clip((lum - 30) / 50, 0, 1)
    out = rgb * (1 - w) + tgt * w
    a = a.copy()
    a[..., :3] = np.clip(out, 0, 255).astype(np.uint8)
    return a


def fit_part(part, size, ang_deg):
    """조각을 size(긴 변 px)로 줄이고 ang만큼 돌림: 줄일 때는 고르게(LANCZOS) 하고 알파를 다시 또렷하게, 어두운 테두리 한 겹 (작아도 꼴이 보이게)."""
    w, h = part.size
    k = size / max(w, h)
    nw, nh = max(1, round(w * k)), max(1, round(h * k))
    big = part.resize((nw * 4, nh * 4), Image.LANCZOS).rotate(ang_deg, resample=Image.BICUBIC, expand=True)
    sm = big.resize((max(1, big.width // 4), max(1, big.height // 4)), Image.LANCZOS)
    a = np.array(sm)
    keep = a[..., 3] > 110
    pad = np.zeros((a.shape[0] + 2, a.shape[1] + 2, 4), np.uint8)
    pad[1:-1, 1:-1] = a
    pad[1:-1, 1:-1, 3] = np.where(keep, 255, 0)
    # 바깥 테두리 한 겹 (짙은 색): 작게 줄여도 꼴이 바탕 무기와 갈림
    k2 = pad[..., 3] > 0
    m = Image.fromarray((k2 * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
    ring = (np.array(m) > 0) & ~k2
    pad[ring] = (28, 18, 16, 255)
    return Image.fromarray(pad)


# 손 자리 (2026-12-19 다섯째, 사용자 "손위치 또 다 안맞네 새로 추가하는애들"): 예전에는 그 직업의 모든 무기 레이어(진품, 명품, 콜라보까지)를
# 겹친 무리의 가운데를 손으로 셈했고(sinsu_worn.class_poses), 휘두르는 칸에서는 팔 끝 살빛 추정과 이웃 칸 빌림, 머리 피하기 돌림이 끼어
# 옆 공격 칸에 무기가 발 높이로 비어져 나오거나 자루가 주먹에서 떴다. 이제 직업마다 연이 그 직업 손에 그린 실제 무기 레이어 하나(REF:
# 원작 기본 무기, 어느 칸에나 그려진 곧은 것)를 칸마다 그대로 따른다: 그 칸 알파의 긴 축(각), 손 쪽 끝(몸의 주먹 살빛에 가까운 끝;
# 창처럼 가운데를 쥐면 가벼운 쪽 끝이 자루), 길이. 새 무기는 자루 끝을 그 끝에, 그 축을 따라, 그 길이에 맞춰 놓고, 몸 앞뒤도 그 레이어의
# 앞(weapon)과 뒤(wback) 그대로. 손으로 맞춘 선은 없다. 검사: ref_check (손 끝 2px, 각 10도).
# (ref_pick이 고른 것을 박아 둠: 칸을 가장 많이 덮고 서기·걷기에서 곧은 원작 기본 무기. 목도, 철도, 영혼마령봉, 대모홍접선, 바람홍옥단봉,
#  용주제사도, 뼈방망이, 나무백도, 용섬제일궁, 나무창, 가람권갑)
REF = {"warrior": "1000", "rogue": "1008", "mage": "1302", "poet": "70022", "magus": "330026", "celestial": "260051",
       "dokkaebi": "280007", "reaper": "310001", "archer": "220022", "lancer": "240000", "monk": "60000"}


def ref_cell(A, cls, meta, row, f):
    """연 레이어 한 칸을 sinsu_worn 캔버스(PW x PH, 발이 POX, POY)에."""
    sys.path.insert(0, HERE)
    import sinsu_worn as sw
    return sw.layer_cell(os.path.join(A.root, "yhero2"), A.man["yhero2"][cls], meta, row, f)


def no_trail(c):
    """연 무기 칸의 무기 픽셀만: 휘두름 자국(테두리 없는 넓은 한 빛깔 띠)은 뺌. 연 무기는 검은 테두리를 둘러 모든 픽셀이 어두운 픽셀에서
    2px 안이다 — 그보다 먼 픽셀과 작은 부스러기를 버림 (남는 것이 6px 아래면 그대로)."""
    from scipy.ndimage import distance_transform_edt, label
    op = c[..., 3] > 100
    lum = 0.299 * c[..., 0] + 0.587 * c[..., 1] + 0.114 * c[..., 2]
    dark = op & (lum < 60)
    if not dark.any():
        return op
    keep = op & (distance_transform_edt(~dark) <= 2)
    lab, n = label(keep)
    if n:
        sz = np.bincount(lab.ravel())
        keep = np.isin(lab, [i for i in range(1, n + 1) if sz[i] >= 4])
    return keep if keep.sum() >= 6 else op


def ref_frame(A, cls, var, row, f):
    """그 레이어의 한 칸: (앞 마스크, 뒤 마스크) 또는 None."""
    H = A.man["yhero2"][cls]
    out = []
    for kind in ("weapon", "wback"):
        m = H["layers"].get(kind, {}).get(var)
        if not m:
            out.append(None)
            continue
        out.append(no_trail(ref_cell(A, cls, m, row, f)))
    if out[0] is None and out[1] is None:
        return None
    z = [o for o in out if o is not None][0]
    cf = out[0] if out[0] is not None else np.zeros_like(z)
    cb = out[1] if out[1] is not None else np.zeros_like(z)
    return cf, cb


def line_of(mask, body, height):
    """무기 마스크의 선: 손 쪽 끝(hx, hy: 캔버스), 끝(tx, ty), 길이, 길쭉함, 손(주먹 살빛) 자리. 없으면 None."""
    sys.path.insert(0, HERE)
    import sinsu_worn as sw
    from scipy.ndimage import binary_dilation
    ys, xs = np.nonzero(mask)
    if len(xs) < 4:
        return None
    P = np.stack([xs, ys], 1).astype(float)
    c = P.mean(0)
    ev, V = np.linalg.eigh(np.cov((P - c).T) + np.eye(2) * 1e-6)
    u = V[:, 1]
    pr = (P - c) @ u
    lo_q, hi_q = np.quantile(pr, 0.03), np.quantile(pr, 0.97)
    e1, e2 = P[pr <= lo_q].mean(0), P[pr >= hi_q].mean(0)
    L = float(np.hypot(*(e2 - e1)))
    sk = sw.skin_yeon(body) & (body[..., 3] > 100) & binary_dilation(mask, iterations=2)
    if sk.sum() >= 2:
        hy, hx = np.nonzero(sk)
        hand = np.array([hx.mean(), hy.mean()])
    else:
        # (주먹이 안 보이는 칸: 무기 픽셀 가운데 몸에 가장 가까운 곳)
        bm = body[..., 3] > 100
        from scipy.ndimage import distance_transform_edt
        d = distance_transform_edt(~bm)
        k = int(np.argmin(d[ys, xs]))
        hand = np.array([xs[k], ys[k]], float)
    fr = float((hand - e1) @ u / max(1e-6, hi_q - lo_q)) if L > 0 else 0.0
    el = float(ev[1] / max(ev[0], 1e-6))
    if el < 3:
        # 앞뒤로 누운 칸 (화면 쪽을 겨눠 짧게 보임, 긴 축이 없다): 주먹에 가장 가까운 무기 픽셀이 자루 끝, 주먹에서 가장 먼 픽셀들이 끝
        d = np.hypot(P[:, 0] - hand[0], P[:, 1] - hand[1])
        hnd = P[d <= d.min() + 1].mean(0)
        tip = P[d >= np.quantile(d, 0.95)].mean(0)
        return dict(hx=float(hnd[0]), hy=float(hnd[1]), tx=float(tip[0]), ty=float(tip[1]), L=float(np.hypot(*(tip - hnd))),
                    elong=el, hand=(float(hand[0]), float(hand[1])))
    if fr <= 0.3:
        hnd, tip = e1, e2
    elif fr >= 0.7:
        hnd, tip = e2, e1
    else:
        # 가운데를 쥠 (창, 지팡이): 끝 30%에 픽셀이 적은 쪽이 자루
        n1 = int((pr <= lo_q + 0.3 * (hi_q - lo_q)).sum())
        n2 = int((pr >= hi_q - 0.3 * (hi_q - lo_q)).sum())
        hnd, tip = (e1, e2) if n1 <= n2 else (e2, e1)
    return dict(hx=float(hnd[0]), hy=float(hnd[1]), tx=float(tip[0]), ty=float(tip[1]), L=L,
                elong=float(ev[1] / max(ev[0], 1e-6)), hand=(float(hand[0]), float(hand[1])))


def ref_pick(A, cls):
    """그 직업의 본보기 레이어: REF에 있으면 그것, 없으면 원작 번호 레이어 가운데 칸을 가장 많이 덮고 서기·걷기에서 곧은(길쭉한) 것."""
    if REF.get(cls):
        return REF[cls]
    H = A.man["yhero2"][cls]
    height = hero_tall(A, cls)
    body = H["layers"]["body"]["base"]
    keys = [(a["row"], f) for n, a in H["anims"].items() if n.split("_")[0] in ("idle", "walk", "atk") for f in range(a["n"])]
    calm = [(H["anims"][n]["row"], f) for n in ("idle_down", "idle_side", "walk_side") for f in range(H["anims"][n]["n"])]
    best = None
    for var in H["layers"].get("weapon", {}):
        if not var.isdigit():
            continue
        try:
            cov = 0
            el = []
            for k in keys:
                rf = ref_frame(A, cls, var, *k)
                if rf and (rf[0] | rf[1]).sum() >= 6:
                    cov += 1
            if cov < len(keys) * 0.9:
                continue
            for k in calm:
                rf = ref_frame(A, cls, var, *k)
                if rf:
                    ln = line_of(rf[0] | rf[1], ref_cell(A, cls, body, *k), height)
                    if ln:
                        el.append(min(ln["elong"], 40))
            sc = cov + float(np.median(el)) if el else cov
        except Exception:
            continue
        if best is None or sc > best[0]:
            best = (sc, var)
    return best[1] if best else None


REF_POSES = {}


def ref_poses_cached(A, cls):
    if cls not in REF_POSES:
        cp = os.environ.get("BOSS_GEAR_POSE_CACHE")
        f = os.path.join(cp, "ref_%s.pkl" % cls) if cp else None
        import pickle
        if f and os.path.isfile(f):
            REF_POSES[cls] = pickle.load(open(f, "rb"))
        else:
            REF_POSES[cls] = ref_poses(A, cls)
            if f:
                os.makedirs(cp, exist_ok=True)
                pickle.dump(REF_POSES[cls], open(f, "wb"))
    return REF_POSES[cls]


def res_mask(res, row, f, PW, PH, POX, POY):
    """새 시트들(weapon, wback)의 한 칸 마스크를 sinsu_worn 캔버스에."""
    m = np.zeros((PH, PW), bool)
    for kind, (meta, im) in res.items():
        a = np.asarray(im)
        cw, ch = meta["cell"]
        fx, fy = meta["foot"]
        c = a[row * ch:(row + 1) * ch, f * cw:(f + 1) * cw, 3] > 100
        if c.shape != (ch, cw):
            continue
        ys, xs = np.nonzero(c)
        X, Y = xs - fx + POX, ys - fy + POY
        ok = (X >= 0) & (X < PW) & (Y >= 0) & (Y < PH)
        m[Y[ok], X[ok]] = True
    return m


def grip_err(res, poses):
    """칸마다 새 무기의 자루 끝이 본보기 자루 끝에서 어긋난 만큼: {(row, f): (dx, dy, 각 차 도)} (마스크가 없으면 None)."""
    sys.path.insert(0, HERE)
    import sinsu_worn as sw
    out = {}
    for (r, f), p in poses.items():
        m = res_mask(res, r, f, sw.PW, sw.PH, sw.POX, sw.POY)
        ys, xs = np.nonzero(m)
        if len(xs) < 4:
            out[(r, f)] = None
            continue
        h = np.array([p["gx"] + sw.POX, p["gy"] + sw.POY])
        u = np.array([math.cos(p["ang"]), math.sin(p["ang"])])
        P = np.stack([xs, ys], 1).astype(float)
        pr = (P - h) @ u
        e = P[pr <= pr.min() + 1.5].mean(0)
        d = np.hypot(P[:, 0] - e[0], P[:, 1] - e[1])
        tp = P[d >= np.quantile(d, 0.95)].mean(0)
        a = math.degrees(math.atan2(tp[1] - e[1], tp[0] - e[0]) - p["ang"])
        out[(r, f)] = (float(e[0] - h[0]), float(e[1] - h[1]), abs((a + 180) % 360 - 180))
    return out


def ref_check(A, cls, res):
    """칸마다 새 무기의 자루 끝이 본보기의 자루 끝에서 몇 px, 각이 몇 도 어긋났나: [(칸 이름, 거리, 각 차), ...] (나쁜 차례)."""
    poses = ref_poses_cached(A, cls)[0]
    rows = []
    for k, e in grip_err(res, poses).items():
        rows.append((poses[k]["name"], 99.0, 180.0) if e is None else (poses[k]["name"], math.hypot(e[0], e[1]), e[2]))
    return sorted(rows, key=lambda x: -(x[1] / 2 + x[2] / 10))


def target_len(A, cls, spec, Lmed, height):
    """새 무기의 서기·걷기 길이 (자루 끝에서 끝까지): 본보기 길이와 비슷하게 — 긴 무기 직업은 그 길이의 1.15배(창꼴 옛 그림은 1.35배,
    키의 0.8배까지), 창술사는 그 창 길이 그대로. 본보기가 짧은 것(부채, 활, 권갑: 키의 0.3배 아래)이면 키의 0.45배."""
    if spec.get("L"):
        # (tools/weapon_motion.py: 그 무기의 제 길이 — 지금 레이어의 서기·걷기 길이)
        return spec["L"]
    if cls == "lancer":
        return Lmed
    if Lmed < 0.3 * height:
        base = 0.45 * height
    else:
        base = Lmed * 1.15
    if spec.get("hold"):
        base = min(0.8 * height, base * 1.35)
    return base


def held_poses(A, cls, spec, height):
    """칸마다 새 무기의 손 자리 (ref_poses를 따름)와 서기 길이, 길이를 잘랐는지.
    spec maxlen: 이 무기의 길이를 영웅 키의 그 배까지만 (2026-12-19 사용자 "무기 모션이 이상한데": 칼 한 자루가 창술사·현자·천인·도깨비·
    저승사자 손에서 본보기 창·지팡이 길이로 늘어났다). 자른 직업은 본보기의 자루 끝(창이면 몸 뒤로 한참 나간 창대 끝)이 아니라 주먹에서
    칼자루 끝이 spec pommel px(기본 2.5) 뒤로 나오게 쥔다 (각은 본보기 그대로)."""
    poses, Lmed, _ = ref_poses_cached(A, cls)
    Lt = target_len(A, cls, spec, Lmed, height)
    capped = bool(spec.get("maxlen")) and Lt > spec["maxlen"] * height
    if capped:
        Lt = spec["maxlen"] * height
    pb = spec.get("pommel", 2.5)
    out = {}
    for k, v in poses.items():
        v = {**v, "len": Lt * min(1.25, max(0.5, v["len"] / max(1.0, Lmed)))}
        if capped:
            v["gx"] = v["hx"] - pb * math.cos(v["ang"])
            v["gy"] = v["hy"] - pb * math.sin(v["ang"])
        out[k] = v
    return out, Lt, capped


BANDS = {}


def ref_band(A, cls, row, f):
    """연 본보기 무기 한 칸의 휘두름 띠 (no_trail이 버리는 것): 캔버스 크기 RGBA, 없으면 None.
    한 빛깔의 넓은 띠(가장 큰 덩이 150px 넘고 90% 넘게 한 빛깔)만 띠로 친다: 도적·전사·저승사자는 띠, 천인의 불길, 현자의 여러 빛, 도깨비의
    흙먼지, 격투가의 별빛은 띠가 아니다."""
    key = (cls, row, f)
    if key in BANDS:
        return BANDS[key]
    from scipy.ndimage import label
    H = A.man["yhero2"][cls]
    acc = None
    for kind in ("weapon", "wback"):
        m = H["layers"].get(kind, {}).get(REF[cls])
        if not m:
            continue
        c = ref_cell(A, cls, m, row, f)
        tr = (c[..., 3] > 100) & ~no_trail(c)
        lab, n = label(tr)
        if not n:
            continue
        sz = np.bincount(lab.ravel())
        sz[0] = 0
        i = int(sz.argmax())
        _, cnt = np.unique(c[lab == i][:, :3] // 24, axis=0, return_counts=True)
        if sz[i] < 150 or cnt.max() < 0.9 * sz[i]:
            continue
        keep = np.isin(lab, [j for j in range(1, n + 1) if sz[j] >= 20])
        acc = np.zeros_like(c) if acc is None else acc
        acc[keep] = c[keep]
    BANDS[key] = acc
    return acc


def swing_band(A, cls, poses, row, f, hd, col, Lt):
    """새 칼의 휘두름 띠 한 칸 (sinsu_worn weapon_layers conf trail_px): 그 직업 본보기 무기에 띠가 있으면 그 띠, 없으면 전사 본보기의 같은 동작
    같은 차례 칸의 띠를, 본보기 자루 끝 → 새 칼 자루 끝, 본보기 각 → 새 칼 각, 본보기 길이 → 새 칼 길이로 옮기고 돌리고 늘여서, col 한 빛깔로.
    (손으로 그린 픽셀 없음: 연 띠의 꼴을 옮길 뿐.) 돌려줌: (hd 캔버스 RGBA, -POX*hd, -POY*hd) 또는 None."""
    sys.path.insert(0, HERE)
    import sinsu_worn as sw
    p = poses.get((row, f))
    if not p:
        return None
    name, fi = p["name"].split(":")
    fi = int(fi)
    donor = cls
    Hd = A.man["yhero2"][cls]
    if not any(ref_band(A, cls, a["row"], i) is not None for n, a in Hd["anims"].items() if n.startswith("atk") for i in range(a["n"])):
        donor = "warrior"
    D = A.man["yhero2"][donor]
    ad = D["anims"].get(name)
    if not ad:
        return None
    nt = A.man["yhero2"][cls]["anims"][name]["n"]
    fd = int(round(fi * (ad["n"] - 1) / max(1, nt - 1)))
    band = ref_band(A, donor, ad["row"], fd)
    q = ref_poses_cached(A, donor)[0].get((ad["row"], fd))
    if band is None or not q:
        return None
    b = band.copy()
    b[..., :3] = np.array(col, np.uint8)
    sx, sy = q["gx"] + sw.POX, q["gy"] + sw.POY
    tx, ty = p["gx"] + sw.POX, p["gy"] + sw.POY
    dth = p["ang"] - q["ang"]
    # (크기: 새 칼 서기 길이 / 본보기 서기 길이. 칸마다의 길이 비로 늘이면 본보기 칼이 화면 쪽으로 누워 짧게 보이는 칸(위 치기)에서
    #  띠가 몸 몇 배로 부풀었다)
    s = min(1.6, max(0.5, Lt / max(1.0, ref_poses_cached(A, donor)[1])))
    c_, s_ = math.cos(-dth) / s, math.sin(-dth) / s

    def place(mirror):
        M = np.array([[c_, -s_], [s_, c_]])
        if mirror:
            # (본보기 칼 축에 비춰: 띠가 칼 반대쪽에)
            c2, s2 = math.cos(2 * q["ang"]), math.sin(2 * q["ang"])
            M = np.array([[c2, s2], [s2, -c2]]) @ M
        v = M @ np.array([0.5 / hd - 0.5 - tx, 0.5 / hd - 0.5 - ty])
        data = (M[0, 0] / hd, M[0, 1] / hd, sx + v[0], M[1, 0] / hd, M[1, 1] / hd, sy + v[1])
        return np.array(Image.fromarray(b).transform((sw.PW * hd, sw.PH * hd), Image.AFFINE, data, resample=Image.NEAREST))
    pv = poses.get((row, 0)) if fi > 0 else None
    if donor != cls:
        # (빌린 띠는 칼이 실제로 휘둘러질 때만: 그 동작 첫 칸(들어 올림)에서 35도 넘게 돈 칸. 찌르기(창술사 옆 치기 따위)엔 띠가 없다)
        if not pv or abs(math.atan2(math.sin(pv["ang"] - p["ang"]), math.cos(pv["ang"] - p["ang"]))) < math.radians(35):
            return None
    a = place(False)
    if donor != cls and a[..., 3].any():
        # (빌린 띠: 띠는 칼이 지나온 쪽(첫 칸의 칼 쪽)에 있어야 한다 — 직업마다 휘두르는 쪽이 달라 돌리기만 하면 반대편에 서기도 함)
        want = math.sin(pv["ang"] - p["ang"])
        ys, xs = np.nonzero(a[..., 3] > 0)
        cx, cy = (xs.mean() + 0.5) / hd - 0.5 - tx, (ys.mean() + 0.5) / hd - 0.5 - ty
        side = math.cos(p["ang"]) * cy - math.sin(p["ang"]) * cx
        if abs(want) > 0.15 and side * want < 0:
            a = place(True)
        # (칼끝보다 한참 먼 부분은 버림: 새 칼 길이의 1.35배 밖)
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
        far = np.hypot((xx + 0.5) / hd - 0.5 - tx, (yy + 0.5) / hd - 0.5 - ty) > 1.35 * Lt
        a[far] = 0
    if not a[..., 3].any():
        return None
    return a, -sw.POX * hd, -sw.POY * hd


def ref_poses(A, cls, var=None):
    """연 본보기 레이어 var를 칸마다 따른 손 자리: {(row, f): {gx, gy (자루 끝, 발에서), ang, len, hx, hy (주먹), front, back, cf, cb}}와
    서기·걷기 길이의 가운데값. weapon_layers의 poses 꼴 그대로 (len, hx, hy는 칸마다 길이와 주먹 자리)."""
    sys.path.insert(0, HERE)
    import sinsu_worn as sw
    from scipy.ndimage import gaussian_filter
    var = var or ref_pick(A, cls)
    H = A.man["yhero2"][cls]
    height = hero_tall(A, cls)
    body = H["layers"]["body"]["base"]
    out, calm = {}, []
    for n, a in H["anims"].items():
        if n == "dead":
            continue
        for f in range(a["n"]):
            rf = ref_frame(A, cls, var, a["row"], f)
            if not rf:
                continue
            cf, cb = rf
            m = cf | cb
            if m.sum() < 6:
                continue
            ln = line_of(m, ref_cell(A, cls, body, a["row"], f), height)
            if not ln:
                continue
            front = gaussian_filter(cf.astype(float), 1.5) >= gaussian_filter(cb.astype(float), 1.5)
            out[(a["row"], f)] = dict(gx=ln["hx"] - sw.POX, gy=ln["hy"] - sw.POY, ang=math.atan2(ln["ty"] - ln["hy"], ln["tx"] - ln["hx"]),
                                      len=ln["L"], hx=ln["hand"][0] - sw.POX, hy=ln["hand"][1] - sw.POY, elong=ln["elong"],
                                      front=front, back=bool(cb.any()), cf=cf.astype(float), cb=cb.astype(float), name=f"{n}:{f}")
            if n.split("_")[0] in ("idle", "walk"):
                calm.append(ln["L"])
    return out, (float(np.median(calm)) if calm else 0.35 * height), var


POSES = {}


def poses_of(A, cls):
    """연이 그 직업 무기를 쥔 손과 무기 선 (칸마다), tools/sinsu_worn.py class_poses 그대로 — 원작 무기를 연 영웅에 얹는 길(청룡신검,
    심연 무기)이 쓰는 손 자리와 같다. 직업마다 _pose 고침(tools/sinsu_worn.json)도 같이."""
    cp = os.environ.get("BOSS_GEAR_POSE_CACHE")
    if cls not in POSES and cp and os.path.isfile(os.path.join(cp, cls + ".pkl")):
        import pickle
        POSES[cls] = pickle.load(open(os.path.join(cp, cls + ".pkl"), "rb"))
    if cls not in POSES:
        sys.path.insert(0, HERE)
        import sinsu_worn as sw
        H = A.man["yhero2"][cls]
        h2 = os.path.join(A.root, "yhero2")
        Hc = {**H, "layers": {k: {v: m for v, m in L.items() if not v.startswith("s_bg_") and os.path.isfile(os.path.join(h2, m["file"]))} for k, L in H["layers"].items()}}
        fix = json.load(open(os.path.join(HERE, "sinsu_worn.json"), encoding="utf-8")).get("_pose", {}).get(cls)
        tall = hero_tall(A, cls)
        POSES[cls] = sw.class_poses(h2, Hc, tall, fix)
        if cp:
            import pickle
            os.makedirs(cp, exist_ok=True)
            pickle.dump(POSES[cls], open(os.path.join(cp, cls + ".pkl"), "wb"))
    return POSES[cls]


def hero_tall(A, cls):
    """연 영웅의 키 (발에서 맨머리 꼭대기, 서기 앞)."""
    H = A.man["yhero2"][cls]
    a = H["anims"]["idle_down"]
    top = 0
    for kind in ("body", "head"):
        m = H["layers"][kind]["base"]
        im = A.img("yhero2/" + m["file"])
        cw, ch = m.get("cell", H["cell"])
        fy = m.get("foot", H["foot"])[1]
        bb = im.crop((0, a["row"] * ch, cw, (a["row"] + 1) * ch)).getbbox()
        if bb:
            top = min(top, bb[1] - fy)
    return -top


def compose(A, cls, base_key, spec, part, col, ts):
    """바탕 레이어(weapon, 있으면 wback)에 조각을 붙인 새 시트 둘과 메타. 칸마다 연의 손(gx, gy)과 무기 선(ang)을 따라 바탕 무기 픽셀이
    가장 멀리 닿는 곳(선 둘레의 좁은 띠 안만: 휘두른 자국은 빼고)이 끝."""
    wm = A.layer(cls, "weapon", base_key)
    bm = A.layer(cls, "wback", base_key)
    if not wm:
        return None
    if part is None:
        # (조각 없음: 바탕을 보스 빛깔로 구워 두기만)
        out = {}
        for kind, m in (("weapon", wm), ("wback", bm)):
            if m:
                out[kind] = (m, Image.fromarray(tint_arr(np.array(A.img("yhero2/" + m["file"])), col, ts)))
        return out, {}, 0
    poses, Lc = poses_of(A, cls)
    H = A.man["yhero2"][cls]
    hfx, hfy = H["foot"]
    sheets = {}
    for kind, m in (("weapon", wm), ("wback", bm)):
        if m:
            sheets[kind] = (m, np.array(A.img("yhero2/" + m["file"])))
    mid = cls in MID_CLASSES
    calm = {a["row"] for n, a in H["anims"].items() if n.startswith(("idle", "walk"))}
    plan, lens = {}, []
    for (r, i), P in poses.items():
        gx, gy = P["gx"], P["gy"]  # (발에서)
        best = None
        # 선의 두 쪽 가운데 바탕 무기가 더 멀리 닿는 쪽이 끝 (주술사처럼 연의 선이 자루 쪽을 향하는 직업: tools/sinsu_worn.json _pose)
        for a_ in (P["ang"], P["ang"] + math.pi):
            ux, uy = math.cos(a_), math.sin(a_)
            pts = []
            for kind, (m, arr) in sheets.items():
                cw, ch = m["cell"]
                fx, fy = m["foot"]
                if (i + 1) * cw > arr.shape[1] or (r + 1) * ch > arr.shape[0]:
                    continue
                al = arr[r * ch:(r + 1) * ch, i * cw:(i + 1) * cw, 3]
                ys, xs = np.nonzero(al > 150)
                if len(xs):
                    X, Y = xs - fx - gx, ys - fy - gy
                    pr = X * ux + Y * uy
                    pe = np.abs(-X * uy + Y * ux)
                    ok = (pr > 0) & (pe <= np.maximum(3.5, 0.3 * pr))
                    if ok.sum() >= 3:
                        pts.append((kind, pr[ok], int(ok.sum())))
            if not pts:
                continue
            kind, L = max(((k, float(np.percentile(pr, 97))) for k, pr, _ in pts), key=lambda x: x[1])
            if best is None or L > best["L"]:
                best = dict(gx=gx, gy=gy, ux=ux, uy=uy, L=L, kind=kind, more=max(pts, key=lambda x: x[2])[0])
        if not best or best["L"] < 3:
            continue
        plan[(r, i)] = best
        if r in calm:
            lens.append(best["L"])
    if not plan:
        return None
    Lb = float(np.median(lens)) if lens else float(np.median([p["L"] for p in plan.values()]))
    k = spec.get("k", 0.5) * (0.75 if mid else 1)
    size = int(round(min(spec.get("max", 22), max(10, k * Lb))))
    up = np.array(spec.get("up", (0, -1)), np.float32)
    up /= np.linalg.norm(up)
    ups = math.degrees(math.atan2(-up[1], up[0]))  # 조각 바깥의 화면 각 (위 = 90)
    new = {kind: tint_arr(arr, col, ts) for kind, (m, arr) in sheets.items()}
    cache = {}
    for (r, i), P in plan.items():
        ux, uy = P["ux"], P["uy"]
        if mid:
            # (격투가·궁사·천인: 손 자리에 바로 세워서 — 주먹·활 가운데)
            ang = 90.0
            d = P["L"] * 0.3 if cls != "monk" else 1.0
            cx, cy = P["gx"] + ux * d, P["gy"] + uy * d - (2 if cls == "monk" else 0)
            kind = P["more"]
        else:
            ang = math.degrees(math.atan2(-uy, ux))
            # 무기 끝 (선 위 L)에서 조각 길이의 0.3만큼 바깥으로: 조각 아래 끝이 무기 끝에 조금 겹침
            d = min(P["L"], Lb * 1.15) + size * 0.28
            cx, cy = P["gx"] + ux * d, P["gy"] + uy * d
            kind = P["kind"]
        rot = round((ang - ups) / 15) * 15
        key = rot % 360
        if key not in cache:
            cache[key] = fit_part(part, size, key)
        im = cache[key]
        m, _ = sheets[kind]
        cw, ch = m["cell"]
        fx, fy = m["foot"]
        cx0, cy0 = i * cw, r * ch
        tile = Image.fromarray(new[kind][cy0:cy0 + ch, cx0:cx0 + cw])
        spots = [(cx, cy, im)]
        if spec.get("pair") and not mid:
            # 짝 (엄니·뿔 둘): 축의 양옆으로 벌려, 하나는 거울에 비춘 것
            off = size * spec["pair"]
            nx, ny = -uy, ux
            mk = ("m", key_m(ang, ups))
            if mk not in cache:
                cache[mk] = fit_part(part.transpose(Image.FLIP_LEFT_RIGHT), size, mk[1])
            spots = [(cx + nx * off, cy + ny * off, im), (cx - nx * off, cy - ny * off, cache[mk])]
        for sx, sy, pim in spots:
            lx, ly = sx + fx, sy + fy  # (발에서 → 칸 안)
            paste_clip(tile, pim, int(round(lx - pim.width / 2)), int(round(ly - pim.height / 2)))
        new[kind][cy0:cy0 + ch, cx0:cx0 + cw] = np.array(tile)
    return {kind: (sheets[kind][0], Image.fromarray(new[kind])) for kind in new}, plan, size


def key_m(ang, ups):
    """거울에 비춘 조각의 돌림: 비추면 바깥 방향이 180 - ups가 됨."""
    return (round((ang - (180 - ups)) / 15) * 15) % 360


def paste_clip(tile, im, x, y):
    sx0, sy0 = max(0, -x), max(0, -y)
    sx1, sy1 = min(im.width, tile.width - x), min(im.height, tile.height - y)
    if sx1 <= sx0 or sy1 <= sy0:
        return
    tile.alpha_composite(im.crop((sx0, sy0, sx1, sy1)), (x + sx0, y + sy0))


def icon_of(A, cls, res):
    """아이콘: 서기·걷기 칸 가운데 무기 픽셀이 가장 많은 칸을 그대로 (wback 위에 weapon), 오려서 정수배로 키움."""
    H = A.man["yhero2"][cls]
    best, bn = None, -1
    for an in ("idle_down", "idle_side", "walk_side", "walk_down"):
        a = H["anims"].get(an)
        if not a:
            continue
        for i in range(a["n"]):
            c = frame_of(A, cls, res, a["row"], i)
            n = int(np.sum(np.array(c)[..., 3] > 100))
            if n > bn:
                best, bn = c, n
    bb = best.getbbox()
    if not bb:
        return None
    best = best.crop(bb)
    s = max(1, min(4, 60 // max(best.size)))
    best = best.resize((best.width * s, best.height * s), Image.NEAREST)
    pad = 4
    o = Image.new("RGBA", (best.width + pad * 2, best.height + pad * 2), (0, 0, 0, 0))
    o.alpha_composite(best, (pad, pad))
    return o


def rot_pix(a, ang, k):
    """픽셀 그림을 ang도 돌리고 k배로 (RotSprite 길: xBRZ 4배로 키워 돌린 뒤 원작 빛깔 하나씩 고르며 줄임, 섞인 빛깔 없음)."""
    sys.path.insert(0, HERE)
    import pixel_upscale as U
    import myeongpum_assets as mp
    pal = U.palette(a)
    big = Image.fromarray(U.up(np.ascontiguousarray(a), UP_HOW)).rotate(ang, resample=Image.NEAREST, expand=True)
    out = mp.despeckle(U.palette_snap(mp.pixel_down(np.array(big), k / 4, cover=UP_COVER), pal))
    im = Image.fromarray(out)
    bb = im.getbbox()
    return im.crop(bb) if bb else im


ICON_L = 68.0


def icon_hover(A, spec):
    """세 자루 아이콘 (spec hover): 손의 칼(spec unit)을 가운데 곧게, 떠 있는 둘을 양옆으로 22도 벌려 부채꼴로 — 모두 칼끝이 위.
    그림은 연 유닛 그림(칼끝을 살린 whole_sword)을 돌리고 줄이기만. 직업과 상관없이 같은 그림 (세 칼의 꼴이 아이템의 얼굴).
    크기: 칼 한 자루가 다른 보스 칼 아이콘(전사·도적 칼, 그림 높이 65px 가운데값)만 하게 — 가장 긴 대통련이 ICON_L, 여백은 다른 아이콘처럼 4px."""
    mid = np.array(unit_picture(A, spec["unit"]).rotate(180))
    sides = [np.array(unit_picture(A, u).rotate(180)) for u in spec["hover"]]
    L = ICON_L
    k = L / max(mid.shape[0], *(s.shape[0] for s in sides))
    pics = [(rot_pix(sides[0], 22, k), -1), (rot_pix(sides[1], -22, k), 1), (rot_pix(mid, 0, k * 1.05), 0)]
    sp = int(round(16 * L / 60))
    W = int(max(p.width for p, _ in pics) + 2 * sp + 16)
    Hh = int(max(p.height for p, _ in pics) + 8)
    o = Image.new("RGBA", (W, Hh), (0, 0, 0, 0))
    for p, side in pics:
        # (자루 끝이 아래 가운데로 모이게: 양옆은 아래를 안으로, 위를 바깥으로)
        x = W // 2 - p.width // 2 + side * sp
        y = Hh - 4 - p.height + (0 if side == 0 else -2)
        o.alpha_composite(p, (x, y))
    bb = o.getbbox()
    o = o.crop(bb)
    pad = 4
    out = Image.new("RGBA", (o.width + pad * 2, o.height + pad * 2), (0, 0, 0, 0))
    out.alpha_composite(o, (pad, pad))
    return out


def frame_of(A, cls, res, row, i):
    """새 시트들에서 한 칸을 영웅 칸 좌표로 (wback 아래, weapon 위). 두 배 그림(meta hd)이 있으면 그것으로 (화질 높음에서 입은 픽셀 그대로)."""
    H = A.man["yhero2"][cls]
    cw0, ch0 = H["cell"]
    hfx, hfy = H["foot"]
    n = min((res[k][0]["hd"]["n"] if res[k][0].get("hd") else 1) for k in res)
    out = Image.new("RGBA", (cw0 * 2 * n, ch0 * 2 * n), (0, 0, 0, 0))
    for kind in ("wback", "weapon"):
        if kind not in res:
            continue
        m, im = res[kind]
        if n > 1:
            m, im = m["hd"], m["_hdim"]
        cw, ch = m["cell"]
        fx, fy = m["foot"]
        if (i + 1) * cw * n > im.width or (row + 1) * ch * n > im.height:
            continue
        t = im.crop((i * cw * n, row * ch * n, (i + 1) * cw * n, (row + 1) * ch * n))
        out.alpha_composite(t, (int(hfx + cw0 / 2 - fx) * n, int(hfy + ch0 / 2 - fy) * n))
    return out


def build(assets, gear, *argv):
    opt = dict(a[2:].split("=", 1) for a in argv if a.startswith("--") and "=" in a)
    only = set(opt["only"].split(",")) if "only" in opt else None
    A = Assets(assets)
    base, tints = js_table()
    od = os.path.join(gear, OUT)
    wd, gd = os.path.join(od, "worn"), os.path.join(od, "gicon")
    os.makedirs(wd, exist_ok=True)
    os.makedirs(gd, exist_ok=True)
    wi_p, gi_p = os.path.join(wd, "index.json"), os.path.join(gd, "index.json")
    windex = json.load(open(wi_p, encoding="utf-8")) if os.path.isfile(wi_p) and only else {}
    gindex = json.load(open(gi_p, encoding="utf-8")) if os.path.isfile(gi_p) and only else {}
    n = 0
    # (옛 그림 길은 칸마다 키우고 돌리고 줄여 느림 — 한 자루 10초 남짓: 일꾼 BOSS_GEAR_JOBS(기본 4)개로 나눠 미리 셈)
    todo = [(raid, cls) for raid in base if raid in OLD and (not only or raid in only) for cls in CLASSES]
    pre = {}
    if todo:
        global _JOB
        _JOB = (A, tints, opt["old"])
        for c in CLASSES:
            ref_poses_cached(A, c)
        from multiprocessing import Pool
        with Pool(int(os.environ.get("BOSS_GEAR_JOBS", "4"))) as P:
            for k, r in zip(todo, P.map(_transplant_job, todo)):
                pre[k] = r
    for raid in base:
        if only and raid not in only:
            continue
        spec = PARTS.get(raid, {})
        part = cut_part(A, spec) if "src" in spec else None
        col = hex_rgb(spec.get("tint") or tints.get(raid, "#888888"))
        for cls in CLASSES:
            b = base.get(raid, {}).get(cls)
            if raid in OLD:
                r = pre[(raid, cls)]
                got = (r, {}, 0) if r else None
            elif not b:
                continue
            else:
                got = compose(A, cls, "c%d" % b[0], spec, part, col, spec.get("ts", 0.42))
            if not got:
                print("no base layer", raid, cls, b, file=sys.stderr)
                continue
            res, plan, size = got
            piece = f"bg_{raid[5:]}_{cls}"
            for kind, (m, im) in res.items():
                fn = piece + ("_wb" if kind == "wback" else "") + ".webp"
                im.save(os.path.join(wd, fn), lossless=True, method=6)
                meta = {"kind": kind, "file": "sinsu/" + fn, "cols": m["cols"], "cell": m["cell"], "foot": m["foot"], "side": m["side"]}
                if m.get("hd"):
                    # (화질 높음의 두 배 그림: game.js heroLookParts가 R > 1에서 고름)
                    fn2 = fn[:-5] + "_hd%d.webp" % m["hd"]["n"]
                    m["_hdim"].save(os.path.join(wd, fn2), lossless=True, method=6)
                    meta["hd"] = {"file": "sinsu/" + fn2, **m["hd"]}
                if kind == "wback":
                    meta["variant"] = "s_" + piece
                windex.setdefault(cls, {})[piece + ("_wb" if kind == "wback" else "")] = meta
            ic = icon_hover(A, OLD[raid]) if raid in OLD and OLD[raid].get("hover") else icon_of(A, cls, res)
            if ic:
                ic.save(os.path.join(gd, piece + ".png"), optimize=True)
                gindex[f"보스장비:{raid}:{cls}"] = piece + ".png"
            n += 1
        if OLD.get(raid, {}).get("unit"):
            # (칼끝을 살린 연 유닛 첫 칸을 칸 크기 그대로: game.js bladePic(떠 있는 칼)과 bossblade.js swordPic(보스 곁의 칼)이 유닛 시트 대신 씀,
            #  gicon "보스장비칼:<유닛 id>". 칸 크기·손잡이 자리는 유닛 그대로)
            for uid in (OLD[raid]["unit"],) + tuple(OLD[raid].get("hover", ())):
                fn = f"bg_{raid[5:]}_sword_{uid}.png"
                Image.fromarray(whole_sword(A, uid)).save(os.path.join(gd, fn), optimize=True)
                gindex[f"보스장비칼:{uid}"] = fn
    json.dump(windex, open(wi_p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(gindex, open(gi_p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{n} boss weapons -> {od}")
    if "into" in opt:
        install(od, opt["into"], only)


_JOB = None


def _transplant_job(k):
    A, tints, old_dir = _JOB
    raid, cls = k
    return transplant(A, cls, OLD[raid], hex_rgb(tints.get(raid, "#888888")), old_dir)


def install(od, assets, only=None):
    """GEAR_DIR/ybossgear_add를 지어 둔 www/assets에 (repack_from_apk.py ycape_add와 같은 꼴).
    only: 그 레이드들의 레이어와 아이콘만 걷고 다시 넣음 (나머지 보스 장비는 그대로 — 한 레이드만 다시 구울 때)."""
    pre = tuple("s_bg_%s_" % r[5:] for r in only) if only else ("s_bg_",)
    mine = (lambda piece: piece.startswith(tuple(p[2:] for p in pre))) if only else (lambda piece: True)
    import shutil
    mp = os.path.join(assets, "manifest.json")
    man = json.load(open(mp, encoding="utf-8"))
    wd, gd = os.path.join(od, "worn"), os.path.join(od, "gicon")
    os.makedirs(os.path.join(assets, "yhero2", "sinsu"), exist_ok=True)
    # (예전 빌드의 보스 장비 레이어는 먼저 걷음: 새 그림에 몸 뒤 부분이 없는데 예전 wback이 남아 같이 그려지지 않게)
    for cls, H in man["yhero2"].items():
        for kind in ("weapon", "wback"):
            L = H["layers"].get(kind, {})
            for k in [k for k in L if k.startswith(pre)]:
                del L[k]
    for cls, pieces in json.load(open(os.path.join(wd, "index.json"), encoding="utf-8")).items():
        for piece, meta in pieces.items():
            if not mine(piece):
                continue
            shutil.copyfile(os.path.join(wd, os.path.basename(meta["file"])), os.path.join(assets, "yhero2", meta["file"]))
            if meta.get("hd"):
                shutil.copyfile(os.path.join(wd, os.path.basename(meta["hd"]["file"])), os.path.join(assets, "yhero2", meta["hd"]["file"]))
            man["yhero2"][cls]["layers"].setdefault(meta["kind"], {})[meta.get("variant") or "s_" + piece] = {k: meta[k] for k in ("file", "cols", "cell", "foot", "side", "hd") if k in meta}
    os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
    for key, fn in json.load(open(os.path.join(gd, "index.json"), encoding="utf-8")).items():
        if not mine(fn):
            continue
        shutil.copyfile(os.path.join(gd, fn), os.path.join(assets, "gicon", fn))
        man.setdefault("gicon", {})[key] = fn
    json.dump(man, open(mp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("installed into", assets)


def sheet(assets, gear, outdir, *argv):
    """레이드마다 한 장: 줄마다 직업, [바탕 서기 | 새 서기 | 새 공격 칸 둘 | 아이콘], 위에 오린 조각."""
    from PIL import ImageFont
    opt = dict(a[2:].split("=", 1) for a in argv if a.startswith("--") and "=" in a)
    only = set(opt["only"].split(",")) if "only" in opt else None
    A = Assets(assets)
    base, tints = js_table()
    od = os.path.join(gear, OUT, "worn")
    windex = json.load(open(os.path.join(od, "index.json"), encoding="utf-8"))
    gd = os.path.join(gear, OUT, "gicon")
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/nanum/NanumGothic.ttf", 12)
    except Exception:
        font = None
    os.makedirs(outdir, exist_ok=True)
    for raid in base:
        if only and raid not in only:
            continue
        tiles = []
        for cls in CLASSES:
            b = base.get(raid, {}).get(cls)
            piece = f"bg_{raid[5:]}_{cls}"
            if not b or piece not in windex.get(cls, {}):
                continue
            H = A.man["yhero2"][cls]
            old = {}
            for kind in ("weapon", "wback"):
                m = A.layer(cls, kind, "c%d" % b[0])
                if m:
                    old[kind] = (m, A.img("yhero2/" + m["file"]))
            new = {}
            for kind, suf in (("weapon", ""), ("wback", "_wb")):
                mm = windex[cls].get(piece + suf)
                if mm:
                    new[kind] = (mm, Image.open(os.path.join(od, os.path.basename(mm["file"]))).convert("RGBA"))
            row = []
            for res, an, i in ((old, "idle_down", 0), (new, "idle_down", 0), (new, "walk_side", 1), (new, "atk_side", 1), (new, "atk_down", 1)):
                a = H["anims"][an]
                fr = hero_with(A, cls, res, a, i)
                row.append(fr)
            ic = Image.open(os.path.join(gd, piece + ".png")).convert("RGBA") if os.path.isfile(os.path.join(gd, piece + ".png")) else None
            bb = None
            for t in row:
                b2 = t.getbbox()
                if b2:
                    bb = b2 if not bb else (min(bb[0], b2[0]), min(bb[1], b2[1]), max(bb[2], b2[2]), max(bb[3], b2[3]))
            row = [t.crop(bb).resize(((bb[2] - bb[0]) * 2, (bb[3] - bb[1]) * 2), Image.NEAREST) for t in row] if bb else row
            tiles.append((cls, row, ic))
        if not tiles:
            continue
        cw = max(t.width for _, r, _ in tiles for t in r)
        ch = max(t.height for _, r, _ in tiles for t in r)
        icw = max((ic.width for _, _, ic in tiles if ic), default=40)
        W = 70 + (cw + 4) * 5 + icw + 10
        spec = PARTS.get(raid, {})
        part = cut_part(A, spec) if "src" in spec else Image.new("RGBA", (1, 1))
        ph = min(90, part.height * 2) if "src" in spec else 8
        Hh = ph + 24 + (ch + 4) * len(tiles)
        sh = Image.new("RGBA", (W, Hh), (58, 54, 52, 255))
        d = ImageDraw.Draw(sh)
        pk = ph / part.height
        sh.alpha_composite(part.resize((max(1, int(part.width * pk)), ph), Image.NEAREST), (4, 18))
        d.text((int(part.width * pk) + 12, 22), f"{raid}  {spec.get('what', '')}", fill="white", font=font)
        d.text((70, ph + 6), "바탕          새 그림 서기      걷기            옆 치기         앞 치기        아이콘", fill="#ddd", font=font)
        y = ph + 24
        for cls, row, ic in tiles:
            d.text((4, y + ch // 2), cls, fill="#eee", font=font)
            x = 70
            for t in row:
                sh.alpha_composite(t, (x, y))
                x += cw + 4
            if ic:
                d.rectangle([x, y, x + ic.width, y + ic.height], fill=(230, 205, 160, 255))
                sh.alpha_composite(ic, (x, y))
            y += ch + 4
        sh.save(os.path.join(outdir, f"{raid}.png"))
    print("sheets ->", outdir)


def hero_with(A, cls, res, a, i):
    """맨몸(몸·머리)에 그 무기 레이어를 연 영웅의 그리는 차례(z)대로, 두 배로 키워서."""
    H = A.man["yhero2"][cls]
    cw0, ch0 = H["cell"]
    hfx, hfy = H["foot"]
    out = Image.new("RGBA", (cw0, ch0), (0, 0, 0, 0))
    z = a["z"][i] if a.get("z") else ["wback", "body", "head", "weapon"]
    for kind in z:
        if kind in ("body", "head"):
            b = H["layers"][kind]["base"]
            im = A.img("yhero2/" + b["file"])
            out.alpha_composite(im.crop((i * cw0, a["row"] * ch0, (i + 1) * cw0, (a["row"] + 1) * ch0)))
        elif kind in res:
            m, im = res[kind]
            cw, ch = m["cell"]
            fx, fy = m["foot"]
            if (i + 1) * cw > im.width or (a["row"] + 1) * ch > im.height:
                continue
            t = im.crop((i * cw, a["row"] * ch, (i + 1) * cw, (a["row"] + 1) * ch))
            paste_clip(out, t, int(hfx - fx), int(hfy - fy))
    return out


if __name__ == "__main__":
    if len(sys.argv) < 4 or sys.argv[1] not in ("build", "sheet"):
        sys.exit(__doc__)
    {"build": build, "sheet": sheet}[sys.argv[1]](*sys.argv[2:])
