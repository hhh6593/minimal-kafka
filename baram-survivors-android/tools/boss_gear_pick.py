#!/usr/bin/env python3
"""레이드 보스 장비의 바탕 그림 고르기 (2026-12-19, 사용자 "레이드별 보스에 맞는 장비도 최소 한개씩은 추가해 ... 외형도 보스랑 연관있는 형태로
기본 베이스 무기를 선택후 꾸미고"): 레이드마다 직업마다 연 코디 무기 하나를 바탕으로 고른다. 그 위에 보스 빛깔로 물들이고(게임의 색 바꾸기)
보스의 이펙트로 오라를 두르는 것은 web/js/bossgear.js가 한다. 그림은 새로 만들지 않는다 (연 원본 레이어와 아이콘 그대로).

    boss_gear_pick.py YCOSTUME_DIR WEB_JS_DIR > web/js/bossgear_base.js

규칙
  - 후보: 그 직업 무기 칸에 레이어가 있는 연 코디 무기 가운데 그 직업 무기 꼴의 이름(궁사 궁, 무사 창 ...: look_ladder.py와 같은 꼴).
    용무기 줄(용마제, 용섬제 ...), 심판의낫, 도약의 검처럼 이미 따로 뜻이 있는 줄은 뺀다.
  - 레이드마다 보스를 닮은 낱말(KW, 앞일수록 무겁게)로 점수를 매기고, 한 직업 안에서 두 레이드가 같은 바탕을 쓰지 않게 앞 레이드부터 고른다.
  - 게임 코드가 이미 어딘가에 쓰는 id는 점수를 조금 깎는다 (같은 그림이 다른 장비로 이미 보이니).
  - 맞는 낱말이 하나도 없으면 아직 안 쓴 연 장비 치장용 그림 가운데 아이콘이 가장 화려한 것 (채도 × 크기).
"""
import json
import os
import re
import sys

from PIL import Image

YC, JS = sys.argv[1:3]
IDX = json.load(open(os.path.join(YC, "index.json"), encoding="utf-8"))
ITEMS, LAYERS = IDX["items"], IDX["layers"]

WEAPON_RE = {  # look_ladder.py와 같은 꼴 (이름 끝으로)
    "warrior": r"(검|도|대도|작두|장도|태도)('.)?$", "rogue": r"(검|도|단도|비수|태도)('.)?$",
    "mage": r"(봉|장|지팡이|낫|부|검|도)('.)?$", "poet": r"(선|부채|봉|장|초롱|검)('.)?$",
    "archer": r"궁('.)?$", "lancer": r"(창|극|곤|막대|모)('.)?$", "monk": r"(권갑|조갑|철갑|권|너클)('.)?$",
    "magus": r"(단봉|봉|곤봉|막대)('.)?$", "celestial": r"(포|호리병|비수|표창|성)('.)?$",
    "dokkaebi": r"(퇴|방망이)('.)?$", "reaper": r"(백도|명도|태도|도)('.)?$",
}
SKIP = re.compile(r"용마제|용천제|용랑제|용겸제|용섬제|용무제|용비제|용화제|용주제|용린제|용라제|심판의|도약의|수련자|파워레인저|나무|목도|곤봉$"
                  # (다른 작품 콜라보와 철 이벤트 장난감: 보스 장비의 바탕으로 맞지 않음)
                  r"|이벤트|열혈강호|한비광|담화린|진풍백|천랑열전|일지매|라이언|풍선|사진봉|요술봉|응원봉|덥겠지|달콤한|소풍|저승결혼식|어린이날|연인|약탈자|흉조|달오름|막시민|이스핀|보리스|티치엘|비눗방울|바캉스|한가위|가면무도회|서약|크리스마스|할로윈|눈사람")
# 직업 고유 꼴이 아닌 것(주술사·도사가 든 칼): 고유 꼴이 있으면 그쪽을 먼저
NOT_OWN = {"mage": r"(검|도)('.)?$", "poet": r"(검|도)('.)?$"}
# 낱말이 우연히 맞는 이름 (해태의 '해'가 바다로, 장승이 도깨비 아닌 데서): 도깨비대장 말고는 점수 없음
NEG = re.compile(r"해태|장승")

# 보스를 닮은 낱말 (bossgear.js BOSS_GEAR와 같은 레이드 id). 새 레이드는 여기에 한 줄 더하고 도구를 다시 돌린다.
KW = {
    "raid_boar": ["멧돼지", "엄니", "토룡", "괴력", "투지", "뼈", "두억", "철"],
    "raid_tiger": ["백두", "호", "범", "늑대", "낭아", "맹", "산"],
    "raid_goblin": ["도깨비", "방망이", "금련", "인화", "장승", "청염", "금"],
    "raid_hydra": ["삼", "독", "용", "사", "녹", "세"],
    "raid_sorcerer": ["혼", "령", "저주", "귀", "마", "흑", "암"],
    "raid_sea": ["파도", "해", "수류", "인어", "물", "빙", "청"],
    "raid_fire": ["화", "염", "불", "홍옥", "적"],
    "raid_wukong": ["금", "봉", "곤", "막대", "태양", "운"],
    "raid_musin": ["무쌍", "검성", "염", "일월", "진일", "태", "일"],
    "raid_gwoe": ["괴력", "투지", "두억", "멸천", "토"],
    "raid_varuna": ["해", "청", "빙", "월", "수", "남옥", "물"],
    "raid_brit": ["마", "지옥", "흑", "암", "귀"],
    "raid_agni": ["염", "화", "적", "불", "홍"],
    "raid_airavata": ["백", "뇌", "천", "하늘", "운", "상"],
    "raid_yonggung": ["산호", "남옥", "해", "용궁", "하늘물고기", "청", "빙"],
    "raid_hell": ["지옥", "저승", "사령", "명", "귀", "혼"],
    "raid_heaven": ["천", "선", "하늘", "백운", "뇌", "빛", "운"],
    "raid_igye": ["빛", "별", "등대", "광", "신휘", "아광"],
    "raid_sahyung": ["혼돈", "흉", "귀면", "칠흑", "마", "사"],
    "raid_asura": ["수라", "멸", "살", "적", "혈"],
    "raid_amheuk": ["암흑", "흑월", "그림자", "어둠", "칠흑", "흑"],
    "raid_abyss": ["혈", "피", "살옥", "염화지옥", "지옥", "뼈", "적"],
    "raid_otake": ["명검", "고균", "안시", "진검", "검", "태도", "도"],
    "raid_gumiho": ["여우", "은월", "월", "달", "구미", "호박"],
    "raid_choou": ["꽃", "매", "장미", "원앙", "접", "나비", "화", "녹"],
    "raid_vasuki": ["독", "뱀", "일독", "거미", "녹", "흑룡", "룡"],
    "raid_jiju": ["거미", "지주", "독", "보라", "자", "실", "망"],
    "raid_yongma": ["용마", "말", "천마", "바람", "풍", "질풍", "장수"],
    "raid_suhwa": ["늑대", "랑", "달", "월", "만월", "은", "이빨"],
    "raid_cheongrin": ["청린", "용장", "창", "청룡", "파도", "물", "청"],
    "raid_svarga": ["천장", "천", "금", "별", "성", "황금", "빛"],
}

# 보스를 닮은 꼴 (2026-12-19, 사용자 "레이드 보스 무기는 그냥 색칠놀이 아니야?"): 꼴이 보스와 바로 이어지는 연의 공용 코디 무기(11직업 모두 그 직업
# 손에 그려 둔 것)가 있으면 근접·지팡이 직업(SHAPE_CLASSES)은 그것 — 해왕의 삼지창, 도깨비대장의 가시 방망이, 화령의 횃불, 바루나의 물 채찍 ...
# 궁사(활)·격투가(권갑)·천인은 제 무기 꼴 그대로. 그 위에 보스 그림 조각을 붙이는 것은 tools/boss_gear_assets.py.
SHAPE_CLASSES = ["warrior", "rogue", "mage", "poet", "magus", "dokkaebi", "reaper", "lancer"]
SHAPE = {
    "raid_boar": (7100271, None),     # 만곡도: 엄니처럼 휜 날
    "raid_goblin": (7100076, None),   # 구왕도깨비봉: 가시 박힌 도깨비 방망이
    "raid_sea": (307156, None),       # 파도 삼지창
    "raid_fire": (7100010, None),     # 횃불: 타오르는 불
    "raid_wukong": (70033, ["warrior", "rogue"]),  # 반룡곤 (여의봉: 그려 둔 두 직업만, 주술사·무사는 이미 봉·막대)
    "raid_musin": (7100273, None),    # 팔각금강퇴: 태염무신이 든 철퇴
    "raid_varuna": (307155, None),    # 너울 채찍: 물고리
    "raid_hell": (7100068, None),     # 참마작두: 지하국대적의 큰 날
    "raid_suhwa": (7100077, None),    # 낭아현령검: 늑대 이빨 칼
    "raid_svarga": (307187, None),    # 빛의창: 천창
}

code = "".join(open(os.path.join(JS, f), encoding="utf-8").read() for f in os.listdir(JS) if f.endswith(".js") and not f.startswith("bossgear"))
used_ids = set(re.findall(r"\b(\d{4,7})\b", code))


def flash(iid):
    p = os.path.join(YC, "i", f"{iid}.png")
    try:
        im = Image.open(p).convert("RGBA")
    except Exception:
        return 0
    px = [q for q in (im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata()) if q[3] > 40]
    if not px:
        return 0
    sat = sum(max(r, g, b) - min(r, g, b) for r, g, b, a in px) / len(px)
    return sat * (len(px) ** 0.5)


def clean(n):
    return n.replace("(치장용)", "").replace("치장용 ", "").strip()


out = {}
for cls, L in LAYERS.items():
    if cls not in WEAPON_RE:
        continue
    cands = []
    for k in L.get("weapon", {}):
        if not k.startswith("c"):
            continue
        iid = k[1:]
        it = ITEMS.get(iid)
        if not it or it[0] != "weapon":
            continue
        name = clean(it[1])
        if not name or SKIP.search(name) or not re.search(WEAPON_RE[cls], name):
            continue
        cands.append((iid, name, "치장용" in it[1]))
    taken = set()
    for raid, kws in KW.items():
        best, bs = None, -1e9
        for iid, name, own in cands:
            if iid in taken:
                continue
            s = 0.0
            if not (NEG.search(name) and raid != "raid_goblin"):
                for i, w in enumerate(kws):
                    if w in name:
                        s += 10 - i
            if cls in NOT_OWN and re.search(NOT_OWN[cls], name):
                s -= 6
            if s <= 0:
                if not own:
                    continue  # (낱말이 안 맞으면 연 장비의 치장용 그림에서만: 철 이벤트 장난감이 뽑히지 않게)
                s = -50 + flash(iid) / 1000.0
            if iid in used_ids:
                s -= 3
            if s > bs:
                best, bs = (iid, name), s
        if best:
            taken.add(best[0])
            out.setdefault(raid, {})[cls] = [int(best[0]), best[1]]
        # (보스를 닮은 꼴이 있으면 그것: 이름으로 고른 것은 자리만 차지 — 뒤 레이드의 고름이 흔들리지 않게)
        sh = SHAPE.get(raid)
        if sh and cls in (sh[1] or SHAPE_CLASSES) and ("c%d" % sh[0]) in L.get("weapon", {}):
            out.setdefault(raid, {})[cls] = [sh[0], clean(ITEMS[str(sh[0])][1])]

print("// 레이드 보스 장비의 바탕 (2026-12-19, tools/boss_gear_pick.py가 만든 표 — 손으로 고치지 말고 도구를 다시 돌릴 것).")
print("// 레이드마다 직업마다 연 코디 무기 하나: 그 보스를 닮은 이름의 것. bossgear.js가 이 위에 보스 빛깔과 오라를 얹는다.")
print("/** {레이드 id: {직업: [연 코디 id, 이름]}} */")
print("export const BOSS_BASE = " + json.dumps(out, ensure_ascii=False) + ";")
