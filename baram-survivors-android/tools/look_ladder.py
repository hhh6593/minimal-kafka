#!/usr/bin/env python3
"""등급별 외형 사다리 (2026-12-18, 사용자 "진품 등의 무기나 등급별 외형적 차이"): 도감 사다리에서 서로 다른 장비가 같은 모습(입은 레이어 +
색)을 쓰는 곳을 찾아, 뒤의 것(값이 높은 쪽)에 연의 다른 장비 그림을 주거나(보스 진품, 레이드 세트) 색을 바꾼다(조합 장비).

    look_ladder.py AUDIT.json YCOSTUME_DIR WEB_JS_DIR > web/js/splook_add.js

AUDIT.json: 감사 도구가 게임에서 뽑은 직업 × 부위 × 도감 줄 (이름, 등급, 값, 진품 id, 레이드 id, 입은 variant, 색).
  (scratchpad g2/tools/audit.js: 게임의 window.__ladderItems로 모든 줄을 입혀 window.__variants로 읽음)
YCOSTUME_DIR: assets/ycostume (index.json의 코디 목록과 직업마다의 레이어, i/<id>.png 아이콘).

규칙
  - 같은 모습끼리 묶어, 일반 장비가 있으면 그것이, 없으면 값이 가장 낮은 것이 그 모습을 지닌다.
  - 나머지: 보스 진품(레이드 진품 포함)은 SP_LOOK_ADD, 레이드 세트 장비는 RAID_LOOK_ADD로 연의 코디 장비 하나. 조합 장비는 이름이 원작
    장비 이름이라 그림은 두고 CRAFT_TINT_ADD로 색 (items.js SP_TINT의 몇 번째, 그 묶음에 없는 색).
  - 고르는 그림: 그 직업 그 부위에 레이어가 있는 연 코디 가운데 게임 코드가 어디서도 쓰지 않는 id, 무기는 그 직업 무기 꼴의 이름(궁사 궁,
    무사 창 …). 값이 높을수록 화려한 그림(아이콘의 채도 × 크기 × 색 가짓수 순위)을 준다: 값 순위의 몇 분위 = 화려함 순위의 그 분위.
  - 진품이 일반 장비보다 수수해 보이던 목도 두 줄(왕초보 도적, 사슴굴 전사)도 다시 고름.
그림은 새로 만들지 않는다 (연 원본 레이어와 아이콘 그대로, 조합 장비는 게임의 색 바꾸기).
"""
import collections
import json
import os
import re
import sys

from PIL import Image

AUDIT, YC, JS = sys.argv[1:4]
A = json.load(open(AUDIT, encoding="utf-8"))
IDX = json.load(open(os.path.join(YC, "index.json"), encoding="utf-8"))
ITEMS, LAYERS = IDX["items"], IDX["layers"]
SP_TINT = ["#d8402e", "#3f7fe6", "#3fb85c", "#e8b030", "#a050e0", "#2fbcb4", "#dfe6ee", "#e8762a", "#e070a8", "#3c3448"]  # items.js SP_TINT

WEAPON_RE = {  # (이름 끝으로: '검붉은 주작 화염'이 검으로 읽히지 않게)
    "warrior": r"(검|도|대도|작두|장도|태도)('.)?$", "rogue": r"(검|도|단도|비수|태도)('.)?$",
    "mage": r"(봉|장|지팡이|낫|부|검|도)('.)?$", "poet": r"(선|부채|봉|장|초롱|검)('.)?$",
    "archer": r"궁('.)?$", "lancer": r"(창|극|곤|막대|모)('.)?$", "monk": r"(권갑|조갑|철갑|권|너클)('.)?$",
    "magus": r"(단봉|봉|곤봉|막대)('.)?$", "celestial": r"(포|호리병|비수|표창|성)('.)?$",
    "dokkaebi": r"(퇴|방망이)('.)?$", "reaper": r"(백도|명도|태도|도)('.)?$",
}
BAD = re.compile(r"([A-Za-z]|여자|\(여\)|여성|치마|GM|콜라보|이벤트|테스트|주년|김장|김칫독|솥뚜껑|마스코트|마법봉|요술봉|덥겠지|도롱이|목우촌|정장|"
                 r"바캉스|사또밥|화이트데이|축구복|야옹이|인형|술병|썩은|애지중지|냄비|떡국|어린이날|탱탱공|비눗방울|지느러미|산타|사탕|가위|풍선|"
                 r"설빔|태극기|한가위|결혼식|열혈강호|한비광|담화린|매유진|막시민|보리스|미스황|카이너스|아포피스|엘레노어|기모노|약탈자|대포|화살통|"
                 r"두루마리|도약의 검|무도회|연인복|볕|요정|반려|처단하는자|숫사슴|가면|초선|곰돌이|\?|사용안함|도토리|소라|모모|케이크|사진봉|응원봉|꽃반지|판자|개구리|너구리|죄수복|탈옥수|미화원|꼬까옷|돈까스|딸기|랫서판다|다람이|"
                 r"성탄절|조제사|충성|글러브|얼레|토끼|베개|만두|꼬마양|당나귀|나뭇잎|지우개|물뿌리개|당근|귀엽|꿀떡|고구마|병아리|연잎|멍멍|농구복|고기|폭죽|바구니|반딧불|다발|잠수복|호박옷|휴식|가운|이스핀|티치엘|하루를|평상복|징$|부대$|해양단|"
                 r"새우|가방|망또\d|사냥개|할로위|마도서|작살|잠수부|레이피어|연미복|서약|질주복|새타니|사또 옷|호영과|"
                 r"^용.(제[일이삼사오육칠팔구십]|천주|멸))")
# 게임 코드가 이미 쓰는 그림 id (진품·레이드·조합·코디·콜라보 …): 다섯 자리 넘는 수
USED = set()
for f in os.listdir(JS):
    if f.endswith(".js") and f != "splook_add.js":
        USED |= set(re.findall(r"(?<![\d.#])(\d{5,7})(?![\d.])", open(os.path.join(JS, f), encoding="utf-8").read()))

_glam = {}
MAN = json.load(open(os.path.join(YC, "..", "manifest.json"), encoding="utf-8"))
HERO2 = {c: h.get("layers", {}) for c, h in MAN.get("yhero2", {}).items()}


def glam_hero(cls, lid, e):
    """연 영웅 무기 레이어의 화려함: 시트 첫 칸으로 (아이콘이 없어서)."""
    key = cls + ":" + lid
    if key in _glam:
        return _glam[key]
    p = os.path.join(YC, "..", "yhero2", e["file"])
    g = 0.0
    if os.path.isfile(p):
        im = Image.open(p).convert("RGBA")
        cw = im.width // max(1, e.get("cols", 6))
        im = im.crop((0, 0, cw, im.height))
        px = [q for q in (im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata()) if q[3] > 40]
        if px:
            sat = sum((max(q[:3]) - min(q[:3])) / (max(q[:3]) or 1) for q in px) / len(px)
            cols = len({(q[0] >> 4, q[1] >> 4, q[2] >> 4) for q in px})
            g = len(px) / 6 * (0.4 + sat) * cols ** 0.5
    _glam[key] = g
    return g


def glam(cid):
    """화려함: 아이콘의 덮인 픽셀 × (0.4 + 평균 채도) × 색 가짓수의 제곱근."""
    if cid in _glam:
        return _glam[cid]
    p = os.path.join(YC, "i", cid + ".png")
    g = 0.0
    if os.path.isfile(p):
        im = Image.open(p).convert("RGBA")
        px = [q for q in (im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()) if q[3] > 40]
        if px:
            sat = sum((max(q[:3]) - min(q[:3])) / (max(q[:3]) or 1) for q in px) / len(px)
            cols = len({(q[0] >> 4, q[1] >> 4, q[2] >> 4) for q in px})
            g = len(px) * (0.4 + sat) * cols ** 0.5
    _glam[cid] = g
    return g


def clean(name):
    return re.sub(r"\s*\(치장용\)|치장용\s*", "", name).strip()


def pw(x):
    if isinstance(x, (int, float)):
        return float(x)
    m = re.findall(r"[\d.]+", str(x))
    return float(m[0]) if m else 0.0


def candidates(cls, kind, taken):
    names = {re.sub(r"^\S+의 ", "", x["name"]) for L in A[cls].values() for x in L} | {x["name"] for L in A[cls].values() for x in L}
    lay = LAYERS.get(cls, {}).get(kind, {})
    out = []
    for key in lay:
        cid = key[1:]
        it = ITEMS.get(cid)
        if not it or it[0] != kind or cid in USED or cid in taken:
            continue
        nm = clean(it[1])
        if not nm or BAD.search(nm) or nm in names:
            continue
        if kind == "shield" and not re.search(r"(방패|막이|순$|패$|등$|거울|갑$)", nm):
            continue
        if kind == "weapon" and not re.search(WEAPON_RE[cls], nm):
            continue
        out.append((glam(cid), cid, nm))
    # 무기: 연 영웅의 제 레이어(코디가 아닌 그 직업 무기 그림, 이름은 manifest)도 — 도감 어디서도 입지 않는 것만
    if kind == "weapon":
        worn = {x["var"] for L in A[cls].values() for x in L if x["var"]}
        for lid, e in HERO2.get(cls, {}).get("weapon", {}).items():
            nm = clean(e.get("name", ""))
            if not lid.isdigit() or lid in worn or lid in USED or lid in taken or not nm or BAD.search(nm) or nm in names:
                continue
            if not re.search(WEAPON_RE[cls], nm):
                continue
            ic = os.path.join(YC, "..", "yitemicon", cls)
            out.append((glam_hero(cls, lid, e), lid, nm))
    out.sort()
    return out


SP_ADD, RAID_ADD, TINT_ADD, PLAIN_ADD = {}, {}, {}, {}
cid_ok = lambda cid: cid in ITEMS  # (일반 장비는 LOOK_FIX로: 코디 그림만)
# 둘째 판 (게임에 첫 판의 표를 넣고 다시 뽑은 감사로): 첫 판의 표를 이어받고 그 그림들도 쓴 것으로
if len(sys.argv) > 4 and os.path.isfile(sys.argv[4]):
    prev = open(sys.argv[4], encoding="utf-8").read()
    for name, d in (("SP_LOOK_ADD", SP_ADD), ("RAID_LOOK_ADD", RAID_ADD), ("CRAFT_TINT_ADD", TINT_ADD), ("PLAIN_LOOK_ADD", PLAIN_ADD)):
        m = re.search(r"export const %s = (\{.*?\});\n" % name, prev, re.S)
        if m:
            d.update(json.loads(m.group(1)))
    USED |= set(re.findall(r"\[(\d{5,7}),", prev))
WOODEN = {("novice:weapon", "rogue"), ("deer:weapon", "warrior")}
stats = collections.Counter()
for cls, R in A.items():
    taken = set()
    for kind, L in R.items():
        if kind not in ("weapon", "armor", "shield"):
            # 투구·망토: 겹치는 것은 모두 조합 장비 — 색만
            pass
        groups = collections.defaultdict(list)
        for it in L:
            if it["var"] is not None:
                groups[(it["var"], it["tint"])].append(it)
        vtints = collections.defaultdict(set)
        for (v, t), g in groups.items():
            vtints[v].add(SP_TINT.index(t) if t in SP_TINT else t)
        repick, retint = [], []
        for (v, t), g in groups.items():
            if len({x["name"] for x in g}) < 2:
                continue
            # 그 모습을 지니는 쪽: 일반 → 레이드 세트 → 조합(이름이 원작 장비라 색만 바꿈) → 진품, 같은 등급이면 값이 낮은 쪽
            g = sorted(g, key=lambda x: ({"plain": 0, "raid": 1}.get(x["grade"], 2 if x["craft"] else 3), pw(x["pow"])))
            keep = g[0]
            for x in g[1:]:
                if x["name"] == keep["name"] and x["grade"] == keep["grade"] and x["grade"] == "plain":
                    continue
                if x["grade"] == "plain" and keep["grade"] == "plain" and x["name"] != keep["name"] and x["t"] >= 0:
                    repick.append(("plain", x))
                elif x["grade"] == "special" and not x["craft"] and not x["rarity"] and x["sp"]:
                    repick.append(("sp", x))
                elif x["grade"] == "raid" and x["raid"] and not x["sp"]:
                    repick.append(("raid", x))
                elif x["craft"] and not x["dress"] and not x["rarity"] and (x["sp"] or "").find("cr_eg_") < 0:
                    retint.append(x)
        for it in L:
            if it["sp"] and (it["sp"], cls) in WOODEN and kind == "weapon" and cls not in SP_ADD.get(it["sp"], {}):
                repick.append(("sp", it))
        if kind in ("weapon", "armor", "shield") and repick:
            cand = candidates(cls, kind, taken)
            repick.sort(key=lambda r: pw(r[1]["pow"]))
            n, m = len(repick), len(cand)
            if True:
                lo = pw(repick[0][1]["pow"]); hi = max(lo + 1, pw(repick[-1][1]["pow"]))
                used_here = set()
                for i, (how, x) in enumerate(repick):
                    # 값의 분위 → 화려함의 분위 (아래 1/4은 비워 둠: 진품은 수수한 그림을 받지 않는다)
                    q = 0.25 + 0.75 * (pw(x["pow"]) - lo) / (hi - lo)
                    j = max(0, min(m - 1, int(q * (m - 1))))
                    order = list(range(j, m)) + list(range(j - 1, -1, -1)) if m else []
                    pick = next((cand[k] for k in order if cand[k][1] not in used_here), None)
                    if not pick and how == "plain":
                        continue
                    if not pick:
                        # 그 직업 꼴의 연 무기가 다 쓰였으면: 같은 그림을 그 묶음에 없는 색으로 (이름 앞에 색 이름 — items.js lookEntryName)
                        v = x["var"]
                        k = next((k for k in range(len(SP_TINT)) if k not in vtints[v]), None)
                        if k is None:
                            stats[(kind, how + "/left")] += 1
                            continue
                        if kind != "weapon" or not re.fullmatch(r"c?\d+", v):
                            # (방패, 갑옷: 연 레이어 id가 아닌 바탕은 base로 못 줌 — 그 진품에 색만)
                            if how != "sp":
                                stats[(kind, how + "/left")] += 1
                                continue
                            vtints[v].add(k)
                            TINT_ADD.setdefault(x["sp"], {})[cls] = k
                            stats[(kind, how + "/tint")] += 1
                            continue
                        vtints[v].add(k)
                        base = re.sub(r"^.*?의 ", "", x["name"]) if how == "sp" else x["name"]
                        e = [int(v.lstrip("c")), base, k]
                        if how == "sp":
                            SP_ADD.setdefault(x["sp"], {})[cls] = e
                        else:
                            RAID_ADD.setdefault(cls, {}).setdefault(kind, {})[x["raid"]] = e
                        stats[(kind, how + "/tint")] += 1
                        continue
                    used_here.add(pick[1]); taken.add(pick[1])
                    e = [int(pick[1]), pick[2]]
                    if how == "plain":
                        if not cid_ok(pick[1]):
                            continue
                        PLAIN_ADD.setdefault(cls, {}).setdefault(kind, {})[x["name"]] = int(pick[1])
                        stats[(kind, how)] += 1
                        continue
                    if how == "sp":
                        SP_ADD.setdefault(x["sp"], {})[cls] = e
                    else:
                        RAID_ADD.setdefault(cls, {}).setdefault(kind, {})[x["raid"]] = e
                    stats[(kind, how)] += 1
        for x in retint:
            have = vtints[x["var"]]
            k = next((k for k in range(len(SP_TINT)) if k not in have), None)
            if k is None:
                continue
            have.add(k)
            TINT_ADD.setdefault(x["sp"], {})[cls] = k
            stats[(kind, "tint")] += 1


def js(o):
    return json.dumps(o, ensure_ascii=False, separators=(", ", ": "))


print("// 등급별 외형 사다리 (2026-12-18, tools/look_ladder.py가 만든 표 — 손으로 고치지 말고 도구를 다시 돌릴 것).")
print("// 도감 사다리에서 같은 모습(입은 레이어 + 색)을 쓰던 뒤의 장비: 보스 진품과 레이드 세트는 연의 다른 코디 장비 하나(값이 높을수록 화려한")
print("// 그림), 조합 장비는 색 (items.js SP_TINT의 몇 번째). splook.js가 SP_LOOK, RAID_LOOK에 합치고 items.js가 조합 장비의 색을 붙인다.")
print("/** 보스 진품: {진품 id: {직업: [연 장비 id, 이름]}}. */")
print("export const SP_LOOK_ADD = " + js(SP_ADD) + ";")
print("/** 레이드 세트 장비: {직업: {종류: {레이드 id: [연 장비 id, 이름]}}}. */")
print("export const RAID_LOOK_ADD = " + js(RAID_ADD) + ";")
print("/** 일반 장비 줄에서 앞의 것과 같은 그림이던 것: {직업: {종류: {이름: 연 코디 id}}} (items.js LOOK_FIX에 합침). */")
print("export const PLAIN_LOOK_ADD = " + js(PLAIN_ADD) + ";")
print("/** 조합 장비의 색: {장비 id: {직업: SP_TINT의 몇 번째}}. */")
print("export const CRAFT_TINT_ADD = " + js(TINT_ADD) + ";")
sys.stderr.write(json.dumps({"/".join(k): v for k, v in stats.items()}, ensure_ascii=False) + "\n")
