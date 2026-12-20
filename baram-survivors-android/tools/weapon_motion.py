#!/usr/bin/env python3
"""무기 손 자리 전수 (2026-12-19, 사용자 "무기 모션이 이상한데 (사실 무기 모션 이상한 코디랑 무기류 엄청 많음)").

레이드 보스 무기(tools/boss_gear_assets.py)처럼, 직업마다 연이 그 직업 손에 그린 원작 기본 무기 레이어 하나(REF)를 칸마다 본보기로
(ref_poses: 그 칸 알파의 긴 축이 각, 주먹 쪽 끝이 자루, 길이) 다른 모든 무기 레이어를 견준다 (grip_err, ref_check 그대로 — 따로 셈하지 않음).
명품·끝판 갈래·영웅 무기 줄·서라벌·천축·심연·이스터에그·콜라보·사신수·사흉수·도시 총·연 코디 빌림(lend) 무기는 원작 바람 착용 렌더의
팔 자리나 다른 직업 몸틀을 그대로 옮겨, 연 영웅의 주먹에서 뜨거나(10~40px) 휘두르는 칸에 칼이 따로 놀았다.

고침: 그 무기의 지금 레이어에서 무기가 가장 길고 곧게 보이는 한 칸을 오려(두 배 장이 있으면 그것에서, 연 주먹 살빛과 휘두른 자국은 빼고)
그 그림 하나를 boss_gear_assets.transplant로 다시 쥐인다 — 칸마다 REF의 자루 끝, 각, 길이(그 무기 제 길이에 비례), 몸 앞뒤, xBRZ로
키워 돌리고 원작 빛깔로 줄임, 화질 높음 3배 장까지. 그림은 그 무기 제 픽셀뿐 (손으로 그린 것 없음).
치는 칸의 휘두른 자국(조로의 초록 소용돌이, 참월의 검은 월아천충 같은 빛 번짐: 테두리에서 먼 픽셀)은 그 칸 그대로 칼 밑에 남긴다.
일부러 다른 자리에 둔 것(KEEP_ROWS: 이타치의 등에 맨 칼, 칼집에 꽂은 일륜도와 와도의 서기·걷기 줄)은 그 줄을 지금 그대로 두고 치는 줄만 다시.

    weapon_motion.py audit ASSETS OUT.json [--only=s_eg_,s_mp_rt_] [--jobs=4]   칸마다 손 끝 px, 각 도, 빔, 굳음 (모든 무기 레이어)
    weapon_motion.py fix ASSETS AUDIT.json GEAR_DIR [--only=...] [--cls=monk,...] [--spread=1] [--into=ASSETS] [--backup=DIR] [--jobs=4]
        (--spread=1: BORROWED 낫을 모든 직업에 제 레이어로)
        AUDIT에서 못 지난(손 끝 2px 넘거나 각 10도 넘는 칸이 있는) 손에 든 무기 레이어를 다시 그려 GEAR_DIR/ywm_add/worn/ (레이어 이름 그대로,
        tools/repack_from_apk.py ycape_add가 다른 무기 다음에 합쳐 덮음). --into: 그 www/assets에도 바로 (예전 파일은 --backup으로 옮김).
        연 코디 빌림(ycostume c<번호>)은 ycostume/index.json의 그 칸을 새 파일로.
    weapon_motion.py install GEAR_DIR/ywm_add ASSETS [BACKUP]   새 레이어를 www/assets에 (옛 장은 BACKUP으로)
    weapon_motion.py revert GEAR_DIR/ywm_add ASSETS BACKUP [--keep=s_eg_zangetsu_]   install을 되돌림 (keep만 새것)
    BOSS_GEAR_POSE_CACHE=DIR: REF 손 자리 셈을 저장해 둔 곳 (boss_gear_assets와 같은 것).
그림은 저장소에 넣지 않는다.
"""
import json
import math
import os
import re
import shutil
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import boss_gear_assets as bga  # noqa: E402
import sinsu_worn as sw  # noqa: E402

OUT = "ywm_add"
GRIP_OK, ANG_OK = 2.0, 10.0
CODE = {"w": "warrior", "r": "rogue", "m": "mage", "p": "poet", "md": "magus", "cl": "celestial", "dk": "dokkaebi",
        "rp": "reaper", "a": "archer", "l": "lancer", "mk": "monk"}
# 일부러 손 밖에 둔 줄 (그 줄은 지금 그림 그대로, 나머지 줄만 다시): 레이어 이름 앞 → 남길 동작 이름 앞
# (이타치: 2026-12-11 사용자 "이타치 무기는 여귀검사 무기처럼 뒤로 매는 모션이길" — 칼을 뽑는 치기 줄만 손에.
#  칼집에 꽂은 일륜도와 와도: collab_restyle SHEATHED — 서기·걷기는 허리에 꽂은 칼집)
#  참월과 풍마수리검: 서기·걷기는 등에 멘 칼과 수리검 (collab_restyle back_shuriken, 2026-12 사용자 "참월은 등에"))
KEEP_ROWS = {**{"s_eg_%s_" % k: ("idle", "walk", "cast") for k in ("itachi", "tanjiro", "zenitsu", "rengoku", "shinobu", "zoro", "zangetsu", "fuuma")}}
# 그림을 오릴 칸의 동작 (서기·걷기 줄이 칼집인 것은 치는 줄에서)
PIC_FROM = {**{"s_eg_%s_" % k: ("atk",) for k in ("itachi", "tanjiro", "zenitsu", "rengoku", "shinobu", "zoro", "zangetsu", "fuuma")}}
# 손대지 않는 것: 레이드 보스 무기(이미 이 길), 주먹에 끼는 권갑(아카자 파괴살, 태초: 두 주먹에 그대로 붙어 있음 — 손에 쥐는 막대가 아님)
SKIP = ("s_bg_", "s_eg_hakai_", "s_tc_")
# (격투가: 본보기가 권갑이라 긴 무기는 주먹에서 앞으로 뻗어 쥔다 — 예전처럼 몸 옆 20px에 떠 있고 치기 칸에 비던 것보다 낫다, 고침에 넣음)
SKIP_CLASSES = ()
# 무사에만 그려 두고 모든 직업이 무사 줄 그대로 빌려 들던 낫 (game.js borrowed: 몸틀이 달라 주먹에서 떴다): 직업마다 제 레이어를
# 무사 그림으로 새로 쥐임 (game.js는 그 직업 레이어가 있으면 빌리지 않음)
BORROWED = {"s_akma": "warrior", "s_sh_cr7": "warrior", "s_sh_cr8": "warrior", "s_sh_cr9": "warrior"}
# 치는 칸의 휘두른 자국을 남기는 것: 콜라보 다시 칠하기(collab_restyle STYLES)에서 자국에 제 빛깔을 준 무기만 — 다른 무기의 '자국'은
# 원작 렌더의 팔 자리에 그려진 예전 무기 조각(금빛 몸통 등)이 섞여, 새 무기 옆에 떠 있는 조각으로 남았다
TRAIL_KEEP = tuple("s_eg_%s_" % k for k in ("sasuke", "miroku", "jinwoo", "dokja", "tanjiro", "zenitsu", "rengoku", "shinobu", "yoriichi", "kokushibo", "zoro", "nanami"))
# 길이 범위: REF 길이(boss_gear_assets.target_len)의 몇 배까지 그 무기 제 길이를 따르나 (참월처럼 일부러 큰 것: LONG)
LEN_RANGE = (0.8, 1.45)
LONG = {"s_eg_zangetsu_": 1.9, "s_eg_tessaiga_": 1.7, "s_eg_jinwoo_": 1.6, "s_eg_sasuke_": 1.6}


# 본보기가 권갑인 직업: 칼, 지팡이를 쥐는 자세는 다른 직업 본보기에서 (2026-12-19 사용자 "격투가 모션 완전 엉망이됏음": 권갑의 긴 축을
# 따르니 칼이 허리 앞에 가로로 누웠다). 연에 격투가가 긴 무기를 든 원본 칸이 없어(연 코디 원본 51개 모두 권갑), 전사 본보기의 칸마다
# 자루 끝-주먹 거리, 각, 길이, 몸 앞뒤를 격투가 주먹(권갑 본보기의 주먹 자리)으로 옮김. 시전 칸은 같은 쪽 서기 칸 자세.
HELD_FROM = {"monk": "warrior"}


def held_ref(A, cls):
    """HELD_FROM 직업의 손 자리 (boss_gear_assets.ref_poses 꼴: (poses, 서기·걷기 길이, 이름)): 주는 직업 본보기 자세를 이 직업 주먹으로.
    한 번 만들어 bga.REF_POSES에 넣어 둠 (held_poses, grip_err, ref_check가 그대로 씀)."""
    donor = HELD_FROM.get(cls)
    if not donor:
        return bga.ref_poses_cached(A, cls)
    key = cls + ":held"
    if key in bga.REF_POSES:
        return bga.REF_POSES[key]
    own = bga.ref_poses_cached(A, cls)[0]
    dp, dL, dvar = bga.ref_poses_cached(A, donor)
    H, D = A.man["yhero2"][cls], A.man["yhero2"][donor]
    s = bga.hero_tall(A, cls) / bga.hero_tall(A, donor)
    out, calm = {}, []
    for n, a in H["anims"].items():
        if n == "dead":
            continue
        # (주는 본보기에 그 동작 칸이 없으면(전사 본보기엔 시전 칸이 없음) 같은 쪽 서기)
        dn = n if n in D["anims"] and (D["anims"][n]["row"], 0) in dp else "idle_" + n.split("_")[1]
        ad = D["anims"].get(dn)
        if not ad:
            continue
        for f in range(a["n"]):
            o = own.get((a["row"], f))
            fd = int(round(f * (ad["n"] - 1) / max(1, a["n"] - 1))) if dn == n else 0
            q = dp.get((ad["row"], fd))
            if not o or not q:
                continue
            dx, dy = o["hx"] - q["hx"], o["hy"] - q["hy"]
            sh = lambda m: np.roll(np.roll(m, int(round(dy)), 0), int(round(dx)), 1)
            out[(a["row"], f)] = dict(gx=o["hx"] + (q["gx"] - q["hx"]) * s, gy=o["hy"] + (q["gy"] - q["hy"]) * s, ang=q["ang"], len=q["len"] * s,
                                      hx=o["hx"], hy=o["hy"], elong=q["elong"], front=sh(q["front"]), back=q["back"],
                                      cf=sh(q["cf"]), cb=sh(q["cb"]), name="%s:%d" % (n, f))
            if n.split("_")[0] in ("idle", "walk"):
                calm.append(q["len"] * s)
    r = (out, float(np.median(calm)) if calm else dL * s, "%s<-%s" % (cls, dvar))
    bga.REF_POSES[key] = r
    return r


def use_held(A, cls):
    """그 직업 손 자리를 held_ref로 바꿔 둠 (이 프로세스에서 transplant, grip_err가 쓰게)."""
    if cls in HELD_FROM:
        bga.REF_POSES[cls] = held_ref(A, cls)


def pre(var, table, default=None):
    for k, v in table.items():
        if var.startswith(k):
            return v
    return default


def used_by(var, cls):
    """그 직업이 실제로 쓰는 레이어인가 (몸틀 무리마다 모든 직업 무기를 만든 명품·갈래·영웅 줄은 이름 끝 직업 키가 맞는 것만)."""
    m = re.match(r"s_mp_(?:rt_\w+?_|yw_)?(w|r|m|p|md|cl|dk|rp|a|l|mk)(?:_\d+|_weapon)?$", var)
    if m and m.group(1) in CODE:
        return CODE[m.group(1)] == cls
    m = re.match(r"s_mp_(w|r|m|p|md|cl|dk|rp|a|l|mk)_weapon$", var)
    if m:
        return CODE[m.group(1)] == cls
    m = re.search(r"_(warrior|rogue|mage|poet|magus|celestial|dokkaebi|reaper|archer|lancer|monk)(_\d+)?(_\w+)?$", var)
    if m:
        return m.group(1) == cls
    return True


def layers_of(A, cls):
    """{이름: {kind: meta(file은 yhero2 아래, cell, foot 채움, _src 'man'|'yc')}}: 매니페스트와 연 코디(ycostume) 무기 레이어 모두."""
    H = A.man["yhero2"][cls]
    out = {}
    for kind in ("weapon", "wback"):
        for k, m in H["layers"].get(kind, {}).items():
            out.setdefault(k, {})[kind] = {**m, "cell": m.get("cell", H["cell"]), "foot": m.get("foot", H["foot"]), "_src": "man"}
    yc = A.yc["layers"].get(cls, {})
    for kind in ("weapon", "wback"):
        for k, i in yc.get(kind, {}).items():
            f, cols, cw, ch, fx, fy, side, *hd = A.yc["files"][i]
            out.setdefault(k, {})[kind] = {"file": f, "cols": cols, "cell": [cw, ch], "foot": [fx, fy], "side": side, "_src": "yc", "_i": i, **({"hd": hd[0]} if hd and hd[0] else {})}
    return out


def clean(im, cell):
    """칸마다 휘두른 자국을 뺀 무기 픽셀만 (boss_gear_assets.no_trail)."""
    a = np.array(im.convert("RGBA"))
    cw, ch = cell
    for y in range(0, a.shape[0] - ch + 1, ch):
        for x in range(0, a.shape[1] - cw + 1, cw):
            c = a[y:y + ch, x:x + cw]
            if (c[..., 3] > 100).sum() < 6:
                continue
            c[..., 3] = np.where(bga.no_trail(c), c[..., 3], 0)
    return Image.fromarray(a)


def load(A, metas, cleaned=True):
    res = {}
    for kind, m in metas.items():
        p = os.path.join(A.root, "yhero2", m["file"])
        if not os.path.isfile(p):
            return None
        im = Image.open(p).convert("RGBA")
        res[kind] = (m, clean(im, m["cell"]) if cleaned else im)
    return res


def audit_one(A, cls, var, metas, poses):
    res = load(A, metas)
    if res is None:
        return None
    err = bga.grip_err(res, poses)
    H = A.man["yhero2"][cls]
    rows, masks = [], {}
    for (r, f), p in poses.items():
        mk = bga.res_mask(res, r, f, sw.PW, sw.PH, sw.POX, sw.POY)
        masks[(r, f)] = mk
        e = err[(r, f)]
        L = 0.0
        if e is not None:
            ys, xs = np.nonzero(mk)
            h = np.array([p["gx"] + sw.POX + e[0], p["gy"] + sw.POY + e[1]])
            L = float(np.quantile(np.hypot(xs - h[0], ys - h[1]), 0.97))
        rows.append(dict(name=p["name"], key=[r, f], d=None if e is None else round(math.hypot(e[0], e[1]), 2),
                         a=None if e is None else round(e[2], 1), L=round(L, 1), Lr=round(p["len"], 1)))
    # 굳음: 본보기가 움직이는 치기 칸 사이에 무기 마스크가 그대로
    frozen = tot = 0
    for n, a in H["anims"].items():
        if not n.startswith("atk"):
            continue
        for f in range(1, a["n"]):
            k0, k1 = (a["row"], f - 1), (a["row"], f)
            if k0 in poses and k1 in poses:
                if abs(poses[k0]["ang"] - poses[k1]["ang"]) <= 0.25 and math.hypot(poses[k0]["gx"] - poses[k1]["gx"], poses[k0]["gy"] - poses[k1]["gy"]) <= 3:
                    continue
                tot += 1
                if masks[k0].any() and (masks[k0] == masks[k1]).all():
                    frozen += 1
    return dict(cls=cls, var=var, files={k: m["file"] for k, m in metas.items()}, src=list(metas.values())[0]["_src"], rows=rows,
                frozen=frozen, frozen_tot=tot, hd=any(bool(m.get("hd")) for m in metas.values()))


_A = None


def _audit_job(args):
    root, cls, only = args
    A = bga.Assets(root)
    use_held(A, cls)
    poses = bga.ref_poses_cached(A, cls)[0]
    out = []
    for var, metas in layers_of(A, cls).items():
        if only and not var.startswith(tuple(only)):
            continue
        try:
            r = audit_one(A, cls, var, metas, poses)
        except Exception as ex:  # (그림이 깨진 레이어도 표에)
            r = dict(cls=cls, var=var, error=repr(ex))
        if r:
            out.append(r)
    print(cls, len(out), file=sys.stderr, flush=True)
    return out


def opts(argv):
    return dict(a[2:].split("=", 1) for a in argv if a.startswith("--") and "=" in a)


def audit(assets, outj, *argv):
    o = opts(argv)
    only = o["only"].split(",") if o.get("only") else None
    from multiprocessing import Pool
    with Pool(int(o.get("jobs", 4))) as P:
        allr = sum(P.map(_audit_job, [(assets, c, only) for c in bga.CLASSES]), [])
    json.dump(allr, open(outj, "w"), ensure_ascii=False)
    print(len(allr), "layers ->", outj)


def verdict(r):
    """(못 지난 칸 수, 칸 수, 점수): 점수는 칸마다 손 끝 px/2 + 각/10의 평균 (빈 칸은 99px, 180도)."""
    rows = r["rows"]
    bad = sum(1 for x in rows if x["d"] is None or x["d"] > GRIP_OK or x["a"] > ANG_OK)
    sc = float(np.mean([(99 / 2 + 18) if x["d"] is None else x["d"] / 2 + x["a"] / 10 for x in rows])) if rows else 0
    return bad, len(rows), sc


# ---- 고침 -------------------------------------------------------------------------------------------

def frame_canvas(res, row, f, n=1):
    """새 시트들(wback 아래, weapon 위)의 한 칸을 sinsu_worn 캔버스(n배)에: RGBA."""
    PW, PH, POX, POY = sw.PW * n, sw.PH * n, sw.POX * n, sw.POY * n
    out = np.zeros((PH, PW, 4), np.uint8)
    for kind in ("wback", "weapon"):
        if kind not in res:
            continue
        m, im = res[kind]
        a = np.asarray(im)
        cw, ch = m["cell"][0] * n, m["cell"][1] * n
        fx, fy = m["foot"][0] * n, m["foot"][1] * n
        c = a[row * ch:(row + 1) * ch, f * cw:(f + 1) * cw]
        if c.shape[:2] != (ch, cw):
            continue
        x0, y0 = POX - fx, POY - fy
        xa, ya = max(0, -x0), max(0, -y0)
        xb, yb = min(cw, PW - x0), min(ch, PH - y0)
        if xb <= xa or yb <= ya:
            continue
        sub = c[ya:yb, xa:xb]
        dst = out[y0 + ya:y0 + yb, x0 + xa:x0 + xb]
        out[y0 + ya:y0 + yb, x0 + xa:x0 + xb] = np.where(sub[..., 3:4] > 100, sub, dst)
    return out


def hd_res(A, metas):
    """두 배 장이 있으면 그 시트들 ({kind: (hd meta, 그림)}, n), 없으면 None."""
    ms = {k: m.get("hd") for k, m in metas.items()}
    if not all(ms.values()):
        return None
    n = list(ms.values())[0]["n"]
    res = {}
    for kind, h in ms.items():
        p = os.path.join(A.root, "yhero2", h["file"])
        if not os.path.isfile(p):
            return None
        res[kind] = (h, Image.open(p).convert("RGBA"))
    return res, n


def picture(A, cls, var, metas, poses):
    """그 무기의 지금 레이어에서 무기가 가장 길고 곧은 칸 하나를 오린 그림: (RGBA, 쥐는 곳, 끝, 길이(게임 px), 칸 이름).
    자루 쪽은 boss_gear_assets.line_of로 (연 주먹 살빛에 가까운 끝, 가운데를 쥐는 창은 가벼운 쪽)."""
    from scipy.ndimage import label, binary_dilation
    H = A.man["yhero2"][cls]
    height = bga.hero_tall(A, cls)
    body = H["layers"]["body"]["base"]
    want = pre(var, PIC_FROM, ("idle", "walk"))
    # (서기·걷기 칸은 휘두른 자국이 없어 알파 그대로: no_trail은 테두리 없는 밝은 나무 자루(프리렌 지팡이)까지 자국으로 봐 그림이 둘로 끊겼다.
    #  치는 칸에서 오리는 것만 자국을 뺌)
    res = load(A, metas, cleaned=want == ("atk",))
    names = {(a["row"], f): (n, f) for n, a in H["anims"].items() for f in range(a["n"])}
    best = None
    # (모든 칸에서 큰 조각이 둘 넘게 떨어져 있는 무기(프리렌: 지팡이와 마도서)는 한 자루로 쥐일 수 없어 그대로 둠)
    for strict, key in [(True, k) for k in poses]:
        nm = names.get(key)
        if not nm or not nm[0].startswith(want):
            continue
        mk = bga.res_mask(res, key[0], key[1], sw.PW, sw.PH, sw.POX, sw.POY)
        lab, k = label(binary_dilation(mk), structure=np.ones((3, 3)))
        if not k:
            continue
        lab = lab * mk
        sz = np.bincount(lab.ravel())[1:]
        # (한 덩어리로 이어진 칸만: 큰 조각이 둘 넘게 떨어져 있으면(자루가 가려지거나 잘린 칸) 그 칸은 그림으로 안 씀)
        if strict and sz.max() < 0.85 * sz.sum():
            continue
        mk = lab == (int(np.argmax(sz)) + 1)
        if mk.sum() < 8:
            continue
        ln = bga.line_of(mk, bga.ref_cell(A, cls, body, *key), height)
        if not ln or ln["elong"] < 2:
            continue
        # (곧게 보이는 칸을 앞세움: 길쭉함 4 아래(털 뭉치 달린 서라벌 무기처럼 둥근 것)는 다른 칸이 없을 때만)
        sc = ln["L"] * min(1.0, ln["elong"] / 12) * (1.0 if ln["elong"] >= 4 else 0.01)
        if best is None or sc > best[0]:
            best = (sc, key, ln, mk)
    if best is None:
        return None
    _, key, ln, mk = best
    hr = hd_res(A, metas)
    src, n = hr if hr else (load(A, metas, cleaned=False), 1)
    can = frame_canvas(src, key[0], key[1], n)
    gate = mk.repeat(n, 0).repeat(n, 1) if n > 1 else mk
    gate = binary_dilation(gate, iterations=n)
    a = can.copy()
    # (연 주먹 살빛은 그 칸 주먹 둘레 4px 안만 뺌: 밝은 나무 자루(프리렌 지팡이)도 살빛 범위라 다 빼면 자루가 끊겼다)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    hx, hy = ln["hand"]
    near = np.hypot((xx + 0.5) / n - 0.5 - hx, (yy + 0.5) / n - 0.5 - hy) <= 4
    keep = (a[..., 3] > 100) & gate & ~(sw.skin_yeon(a) & near)
    lab, k = label(keep)
    if k > 1:
        sz = np.bincount(lab.ravel())[1:]
        keep = np.isin(lab, [i + 1 for i in range(k) if sz[i] >= 0.08 * sz.max()])
    a[..., 3] = np.where(keep, 255, 0)
    bb = sw.bbox(keep)
    if not bb:
        return None
    x0, y0, x1, y1 = bb
    cut = np.ascontiguousarray(a[y0:y1 + 1, x0:x1 + 1])

    def to_hd(x, y):
        return (x + 0.5) * n - 0.5 - x0, (y + 0.5) * n - 0.5 - y0
    # (자루 끝과 칼끝을 오린 그림의 맨 끝 픽셀로: line_of의 3% 분위 끝을 긴 축 위로 밀어 냄)
    g = np.array(to_hd(ln["hx"], ln["hy"]))
    t = np.array(to_hd(ln["tx"], ln["ty"]))
    u = (t - g) / max(1e-6, np.hypot(*(t - g)))
    ys, xs = np.nonzero(cut[..., 3] > 0)
    P = np.stack([xs, ys], 1).astype(float)
    pr = (P - g) @ u
    g2 = P[pr <= pr.min() + 1.0 * n].mean(0)
    t2 = P[pr >= pr.max() - 1.0 * n].mean(0)
    L = float(np.hypot(*(t2 - g2))) / n
    picture.last = (mk, {**ln, "_key": key})
    return cut, (float(g2[0]), float(g2[1])), (float(t2[0]), float(t2[1])), L, "%s:%d" % names[key]


# 치는 칸에 구워 둔 빛 번짐, 칼자국 (2026-12-19 사용자 "참월 칼자국 다시 살려"): 새 칼에 붙여 옮김. 그 칸의 옛 칼을 찾아(서기·걷기에서
# 오린 깨끗한 칼을 돌려 가며 겹쳐 봄) 옛 칼 → 새 칼과 같은 돌림과 옮김으로 칸의 나머지(칼자국, 번짐) 전부를 옮긴다 (손으로 그린 픽셀 없음).
# 참월의 월아천충은 검은 덩어리라 no_trail이 칼로 보아 칼날의 밝은 픽셀끼리 맞춤 (TRAIL_LIGHT).
TRAIL_LIGHT = ("s_eg_zangetsu_",)
# 옛 칸에 빛 번짐이 이만큼(치는 칸 픽셀 가운데 no_trail이 뺀 몫) 넘으면 옮김 (콜라보 다시 칠하기의 TRAIL_KEEP은 그 길 그대로).
# 참월 밖의 무기는 옛 칼 찾기 점수가 낮아 번짐이 어긋나서 꺼 둠 (2026-12-19 검수: 다시 옮긴 무기 대부분이 원본보다 못해 되돌림).
TRAIL_MIN = 2.0


def _rot_mask(m, ang, cx, cy):
    """마스크를 (cx, cy) 둘레로 ang(라디안) 돌림 (같은 크기 캔버스, 최근접)."""
    im = Image.fromarray(m.astype(np.uint8) * 255)
    return np.asarray(im.rotate(-math.degrees(ang), resample=Image.NEAREST, center=(cx, cy))) > 0


def trail_share(A, cls, metas):
    """치는 칸 픽셀 가운데 no_trail이 뺀(빛 번짐, 칼자국) 몫."""
    H = A.man["yhero2"][cls]
    res = load(A, metas, cleaned=False)
    if res is None:
        return 0.0
    tot = tr = 0
    for n, a in H["anims"].items():
        if not n.startswith("atk"):
            continue
        for f in range(a["n"]):
            c = frame_canvas(res, a["row"], f)
            op = c[..., 3] > 100
            if op.sum() < 6:
                continue
            tot += op.sum()
            tr += (op & ~bga.no_trail(c)).sum()
    return tr / max(1, tot)


def moved_trails(A, cls, var, metas, new_poses, tmpl):
    """치는 칸의 칼자국을 새 칼 자리로: {kind: {(row, f): 1배 캔버스 RGBA}} (merge의 tr 꼴 하나).
    tmpl: (깨끗한 칼 마스크(1배 캔버스), line_of 선) — picture가 오린 칸."""
    from scipy.signal import fftconvolve
    from scipy.ndimage import binary_dilation
    H = A.man["yhero2"][cls]
    res = load(A, metas, cleaned=False)
    if res is None or tmpl is None:
        return {}
    m0, ln0 = tmpl
    light = var.startswith(TRAIL_LIGHT)
    lum0 = None
    if light:
        c0 = frame_canvas(res, *tmpl_key(A, cls, ln0))
        lum0 = c0[..., :3].astype(float) @ [0.299, 0.587, 0.114]
        f0 = m0 & (lum0 > 120)
    else:
        f0 = m0
    if f0.sum() < 4:
        return {}
    ys, xs = np.nonzero(m0)
    cx, cy = float(xs.mean()), float(ys.mean())
    rots = [(math.radians(d), _rot_mask(f0, math.radians(d), cx, cy)) for d in range(0, 360, 4)]
    out = {}
    for n, a in H["anims"].items():
        if not n.startswith("atk"):
            continue
        r = a["row"]
        for f in range(a["n"]):
            p = new_poses.get((r, f))
            c = frame_canvas(res, r, f)
            al = c[..., 3] > 100
            if not p or al.sum() < 12:
                continue
            if light:
                lum = c[..., :3].astype(float) @ [0.299, 0.587, 0.114]
                F = al & (lum > 120)
            else:
                F = al & bga.no_trail(c)
            if (al & ~F).sum() < 12 and not light:
                continue
            Ff = F.astype(float)
            best = None
            for th, tm in rots:
                k = tm.sum()
                if k < 4:
                    continue
                cor = fftconvolve(Ff, tm[::-1, ::-1].astype(float), mode="same")
                i = int(np.argmax(cor))
                sc = cor.flat[i] / k
                if best is None or sc > best[0]:
                    yy, xx = divmod(i, cor.shape[1])
                    best = (sc, th, xx - cor.shape[1] // 2, yy - cor.shape[0] // 2)
            # (옛 칼이 그 칸에 또렷이 없으면(칼끼리 반 넘게 안 겹침) 옮기지 않음: 엉뚱한 곳에 뜬 번짐보다 없는 게 낫다)
            if not best or best[0] < 0.55:
                continue
            _, th, dx, dy = best

            def tf(x, y):
                X, Y = x - cx, y - cy
                return cx + X * math.cos(th) - Y * math.sin(th) + dx, cy + X * math.sin(th) + Y * math.cos(th) + dy
            gx, gy = tf(ln0["hx"], ln0["hy"])
            tx, ty = tf(ln0["tx"], ln0["ty"])
            ao = math.atan2(ty - gy, tx - gx)
            blade = binary_dilation(np.roll(np.roll(_rot_mask(m0, th, cx, cy), int(dy), 0), int(dx), 1), iterations=1)
            Gx, Gy = p["gx"] + sw.POX, p["gy"] + sw.POY
            dth = p["ang"] - ao
            co, si = math.cos(-dth), math.sin(-dth)
            for kind in res:
                ck = frame_canvas({kind: res[kind]}, r, f)
                ck[blade] = 0
                if (ck[..., 3] > 100).sum() < 12:
                    continue
                # 새 캔버스 점 Q ← 옛 점 P = G_old + R(-dth)(Q - G_new)
                data = (co, -si, gx - co * Gx + si * Gy, si, co, gy - si * Gx - co * Gy)
                moved = np.asarray(Image.fromarray(ck).transform((sw.PW, sw.PH), Image.AFFINE, data, resample=Image.NEAREST))
                if (moved[..., 3] > 100).sum() >= 12:
                    out.setdefault(kind, {})[(r, f)] = moved
    return out


def tmpl_key(A, cls, ln0):
    return ln0["_key"]


def trails(A, cls, metas):
    """치는 칸의 휘두른 자국 (그 칸 픽셀 가운데 no_trail이 뺀 것): {kind: 1배 시트 RGBA(자국만)}."""
    out = {}
    H = A.man["yhero2"][cls]
    rows = {a["row"] for n, a in H["anims"].items() if n.startswith("atk")}
    for kind, m in metas.items():
        a = np.array(Image.open(os.path.join(A.root, "yhero2", m["file"])).convert("RGBA"))
        cw, ch = m["cell"]
        t = np.zeros_like(a)
        anyp = False
        for r in rows:
            for x in range(0, a.shape[1] - cw + 1, cw):
                c = a[r * ch:(r + 1) * ch, x:x + cw]
                if c.shape[:2] != (ch, cw) or (c[..., 3] > 100).sum() < 6:
                    continue
                # (빛 번짐만: 빛깔이 진하고 밝은 픽셀 — 테두리 없는 잿빛 칼몸(조로의 예전 칼처럼 손 밖에 그려진 무기)이 자국으로 남지 않게)
                rgb = c[..., :3].astype(int)
                mx, mn = rgb.max(-1), rgb.min(-1)
                tr = (c[..., 3] > 100) & ~bga.no_trail(c) & (mx > 90) & ((mx - mn) > 0.3 * mx)
                if tr.sum() >= 12:
                    t[r * ch:(r + 1) * ch, x:x + cw][tr] = c[tr]
                    anyp = True
        if anyp:
            out[kind] = (m, t)
    return out


def merge(A, cls, new, keep_rows, tr, old_res, n=1):
    """새 시트(transplant)에 (가) 남길 줄은 지금 그림 그대로, (나) 치는 칸의 휘두른 자국을 칼 밑에 — 캔버스에 모아 다시 자름.
    new: {kind: (meta, Image)} (n배면 meta는 hd meta 꼴), old_res: 지금 시트 (1배, n배면 hd), tr: trails() (1배)."""
    H = A.man["yhero2"][cls]
    rows = max(a["row"] for a in H["anims"].values()) + 1
    cols = max(a["n"] for a in H["anims"].values())
    PW, PH, POX, POY = sw.PW * n, sw.PH * n, sw.POX * n, sw.POY * n
    out = {}
    kinds = set(new) | (set(old_res) if keep_rows else set()) | set(tr)
    for kind in ("weapon", "wback"):
        if kind not in kinds:
            continue
        sheet = np.zeros((rows * PH, cols * PW, 4), np.uint8)
        for name, a in H["anims"].items():
            for f in range(a["n"]):
                r = a["row"]
                cell = np.zeros((PH, PW, 4), np.uint8)
                if keep_rows and name.startswith(keep_rows):
                    if kind in old_res:
                        cell = frame_canvas({kind: old_res[kind]}, r, f, n)
                else:
                    if kind in tr and isinstance(tr[kind], dict):
                        # (moved_trails: 칸마다 1배 캔버스)
                        t1 = tr[kind].get((r, f), np.zeros((sw.PH, sw.PW, 4), np.uint8))
                        if n > 1:
                            t1 = t1.repeat(n, 0).repeat(n, 1)
                        cell = t1
                    elif kind in tr:
                        t1 = frame_canvas({kind: (tr[kind][0], Image.fromarray(tr[kind][1]))}, r, f, 1)
                        if n > 1:
                            t1 = t1.repeat(n, 0).repeat(n, 1)
                        cell = t1
                    if kind in new:
                        w = frame_canvas({kind: new[kind]}, r, f, n)
                        cell = np.where(w[..., 3:4] > 100, w, cell)
                sheet[r * PH:(r + 1) * PH, f * PW:(f + 1) * PW] = cell
        if not sheet[..., 3].any():
            continue
        sh, cell, foot = sw.tight(sheet, rows, cols, (PW, PH), (POX, POY), n)
        out[kind] = ({"cols": cols, "cell": [cell[0] // n, cell[1] // n], "foot": [foot[0] // n, foot[1] // n], "side": [], "n": n}, Image.fromarray(sh))
    return out


def fix_one(A, cls, var, metas, src_cls=None):
    """다시 그린 시트: {kind: (1배 meta, 그림, hd meta, hd 그림)} 와 쓴 그림의 칸 이름. 못 그리면 None.
    src_cls: 다른 직업(무사)의 레이어에서 그림을 오려 이 직업에 쥐임 (BORROWED: 모든 직업이 무사 낫을 빌려 들던 것), 휘두른 자국은 안 옮김."""
    use_held(A, cls)
    poses, Lmed, _ = bga.ref_poses_cached(A, cls)
    sc = src_cls or cls
    pic = picture(A, sc, var, metas, bga.ref_poses_cached(A, sc)[0])
    if pic is None:
        return None, "한 덩어리 칸 없음 (여러 조각 무기, 그대로 둠)"
    pp, g, t, L, src = pic
    tmpl = picture.last
    height = bga.hero_tall(A, cls)
    Lref = bga.target_len(A, cls, {}, Lmed, height)
    if src_cls:
        p0, Lm0, _ = bga.ref_poses_cached(A, src_cls)
        L = L * Lref / bga.target_len(A, src_cls, {}, Lm0, bga.hero_tall(A, src_cls))
    hi = pre(var, LONG, LEN_RANGE[1])
    lo = 0.85 if cls == "lancer" else LEN_RANGE[0]
    # (윗한: REF가 짧은 목도·철도인 무사·도적은 REF의 1.45배면 27px라 큰 칼이 모두 목도만 해짐 — 키의 0.8배까지는 그 무기 제 길이,
    #  일부러 큰 것(LONG)은 키의 LONG×0.6배까지)
    cap = max(hi * Lref, (0.6 * hi if var.startswith(tuple(LONG)) else 0.8) * height)
    if cls in HELD_FROM:
        # (격투가: 주는 본보기(전사 목도)가 짧아 큰 칼이 모두 목도만 해졌다(사혼 106→36, 사용자 "길이도 원래 비율로") — 키의 1.3배까지 제 길이)
        cap = max(cap, 1.3 * height)
    Lt = min(max(L, lo * Lref), cap)
    spec = {"pixels": pp, "grip": g, "tip": t, "L": Lt, "ts": 0}
    got = bga.transplant(A, cls, spec, (0, 0, 0), None)
    if not got:
        return None, "transplant 빔"
    keep = pre(var, KEEP_ROWS)
    tr = trails(A, cls, metas) if not src_cls and var.startswith(TRAIL_KEEP) else {}
    if not src_cls and not tr and (var.startswith(TRAIL_LIGHT) or trail_share(A, cls, metas) > TRAIL_MIN):
        tr = moved_trails(A, cls, var, metas, bga.held_poses(A, cls, spec, height)[0], tmpl)
    old1 = load(A, metas, cleaned=False) if not src_cls else {}
    new1 = {k: (m, im) for k, (m, im) in got.items()}
    out1 = merge(A, cls, new1, keep, tr, old1, 1)
    newh = {k: (m["hd"], m["_hdim"]) for k, (m, im) in got.items() if m.get("hd")}
    outh = {}
    if newh:
        n = list(newh.values())[0][0]["n"]
        hr = hd_res(A, metas)
        if keep and not (hr and hr[1] == n):
            # (남길 줄의 두 배 장이 없거나 배율이 다름: 1배 그림을 n배로)
            oldh = {k: ({**m, "cell": m["cell"], "foot": m["foot"]}, Image.fromarray(np.asarray(im).repeat(n, 0).repeat(n, 1))) for k, (m, im) in old1.items()}
        else:
            oldh = hr[0] if hr else {}
        outh = merge(A, cls, newh, keep, tr, oldh, n)
    res = {}
    for kind, (m, im) in out1.items():
        hm = outh.get(kind)
        res[kind] = (m, im, hm[0] if hm else None, hm[1] if hm else None)
    return res, "%s L%.0f→%.0f" % (src, L, Lt)


_AS = {}


def _fix_job(args):
    root, cls, var, od = args
    # (일꾼마다 매니페스트와 REF 손 자리를 한 번만 읽음)
    A = _AS.get(root) or _AS.setdefault(root, bga.Assets(root))
    src_cls = BORROWED.get(var) if cls != BORROWED.get(var, cls) else None
    metas = layers_of(A, src_cls or cls)[var]
    try:
        res, note = fix_one(A, cls, var, metas, src_cls)
    except Exception as ex:
        import traceback
        traceback.print_exc()
        return cls, var, None, repr(ex)
    if not res:
        return cls, var, None, note
    v = var[2:] if var.startswith("s_") else var
    piece = v if v.endswith("_" + cls) else "%s_%s" % (v, cls)
    out = {}
    for kind, (m, im, hm, him) in res.items():
        fn = "wm_" + piece + ("_wb" if kind == "wback" else "") + ".webp"
        im.save(os.path.join(od, fn), lossless=True, method=6)
        meta = {"kind": kind, "file": "sinsu/" + fn, "cols": m["cols"], "cell": m["cell"], "foot": m["foot"], "side": []}
        if him is not None:
            fn2 = fn[:-5] + "_hd%d.webp" % hm["n"]
            him.save(os.path.join(od, fn2), lossless=True, method=6)
            meta["hd"] = {"file": "sinsu/" + fn2, "cols": hm["cols"], "cell": hm["cell"], "foot": hm["foot"], "n": hm["n"]}
        out[kind] = meta
    # (예전에 몸 뒤 부분이 있었는데 새 그림에 없으면 빈 몸 뒤 장: 합칠 때 예전 wback이 남아 같이 그려지지 않게)
    if "wback" in metas and "wback" not in out:
        fn = "wm_empty_wb.webp"
        p = os.path.join(od, fn)
        if not os.path.isfile(p):
            Image.new("RGBA", (1, 1), (0, 0, 0, 0)).save(p, lossless=True)
        out["wback"] = {"kind": "wback", "file": "sinsu/" + fn, "cols": 1, "cell": [1, 1], "foot": [0, 0], "side": []}
    return cls, var, out, note


def fix(assets, auditj, gear, *argv):
    o = opts(argv)
    only = o["only"].split(",") if o.get("only") else None
    R = json.load(open(auditj, encoding="utf-8"))
    od = os.path.join(gear, OUT, "worn")
    os.makedirs(od, exist_ok=True)
    ip = os.path.join(od, "index.json")
    index = json.load(open(ip, encoding="utf-8")) if os.path.isfile(ip) else {}
    todo = []
    for r in R:
        if "error" in r or not r["rows"]:
            continue
        var, cls = r["var"], r["cls"]
        if var.startswith(SKIP) or not var.startswith(("s_", "c")) or var.isdigit():
            continue
        if only and not var.startswith(tuple(only)):
            continue
        if not used_by(var, cls) or cls in SKIP_CLASSES or (o.get("cls") and cls not in o["cls"].split(",")):
            continue
        if var.startswith("c") and r.get("src", "yc" if all(f.startswith("c/") for f in r["files"].values()) else "man") == "yc" and not any("lend" in f for f in r["files"].values()):
            continue  # (연 코디 원본: 연이 그 직업에 그린 그대로)
        bad, n, sc = verdict(r)
        if bad == 0:
            continue
        todo.append((assets, cls, var, od))
    if o.get("spread"):
        todo = [(assets, c, v, od) for v in BORROWED for c in bga.CLASSES if not o.get("cls") or c in o["cls"].split(",")]
    # (콜라보·이스터에그 먼저: 도중에 멈춰도 눈에 띄는 것부터)
    todo.sort(key=lambda t: (not t[2].startswith("s_eg_"), t[2], t[1]))
    print(len(todo), "layers to redraw", file=sys.stderr)
    from multiprocessing import Pool
    notes = {}
    with Pool(int(o.get("jobs", 4))) as P:
        for cls, var, out, note in P.imap_unordered(_fix_job, todo):
            notes["%s:%s" % (cls, var)] = note
            print(cls, var, "ok" if out else "FAIL", note, file=sys.stderr, flush=True)
            if out:
                index.setdefault(cls, {})[var] = out
                if len(notes) % 20 == 0:
                    json.dump(index, open(ip, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(index, open(ip, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(notes, open(os.path.join(gear, OUT, "notes.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    if o.get("into"):
        install(os.path.join(gear, OUT), o["into"], o.get("backup"))


def install(od, assets, backup=None):
    """GEAR_DIR/ywm_add를 www/assets에: 매니페스트 무기 레이어(또는 ycostume/index.json의 빌림 칸)를 새 파일로. 예전 파일은 backup으로 옮김
    (다른 레이어가 아직 쓰면 남김)."""
    wd = os.path.join(od, "worn")
    idx = json.load(open(os.path.join(wd, "index.json"), encoding="utf-8"))
    mp = os.path.join(assets, "manifest.json")
    yp = os.path.join(assets, "ycostume", "index.json")
    man = json.load(open(mp, encoding="utf-8"))
    yc = json.load(open(yp, encoding="utf-8"))
    if backup:
        os.makedirs(backup, exist_ok=True)
        for p, nm in ((mp, "manifest.json"), (yp, "ycostume_index.json")):
            if not os.path.isfile(os.path.join(backup, nm)):
                shutil.copyfile(p, os.path.join(backup, nm))
    old_files = set()
    os.makedirs(os.path.join(assets, "yhero2", "sinsu"), exist_ok=True)
    n = 0
    for cls, vs in idx.items():
        H = man["yhero2"][cls]
        for var, kinds in vs.items():
            for kind, meta in kinds.items():
                for f in [meta["file"]] + ([meta["hd"]["file"]] if meta.get("hd") else []):
                    dst = os.path.join(assets, "yhero2", f)
                    # (그 자리의 링크(검사용 링크 나무)나 하드 링크를 따라 다른 www의 파일까지 바꾸지 않게: 지우고 새로 씀)
                    if os.path.lexists(dst):
                        os.remove(dst)
                    shutil.copyfile(os.path.join(wd, os.path.basename(f)), dst)
                layer = {k: meta[k] for k in ("file", "cols", "cell", "foot", "side", "hd") if k in meta}
                ycl = yc["layers"].get(cls, {}).get(kind, {})
                if var in H["layers"].get(kind, {}) or var not in ycl:
                    o = H["layers"].get(kind, {}).get(var)
                    if o:
                        old_files.add(o["file"])
                        if o.get("hd"):
                            old_files.add(o["hd"]["file"])
                    H["layers"].setdefault(kind, {})[var] = layer
                else:
                    old_files.add(yc["files"][ycl[var]][0])
                    yc["files"].append([meta["file"], meta["cols"], meta["cell"][0], meta["cell"][1], meta["foot"][0], meta["foot"][1], []] + ([meta["hd"]] if meta.get("hd") else []))
                    ycl[var] = len(yc["files"]) - 1
                n += 1
    # (새 파일에 써서 바꿔 끼움: ycostume/index.json은 다른 빌드와 하드 링크로 나눠 쓰기도 해서 그 자리에 쓰면 같이 바뀜)
    for p, d in ((mp, man), (yp, yc)):
        json.dump(d, open(p + ".tmp", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        os.replace(p + ".tmp", p)
    if backup:
        live = set()
        for H in man["yhero2"].values():
            for L in H["layers"].values():
                for m in L.values():
                    live.add(m.get("file"))
                    if m.get("hd"):
                        live.add(m["hd"]["file"])
        live |= {f[0] for f in yc["files"]}
        moved = 0
        for f in old_files - live:
            p = os.path.join(assets, "yhero2", f)
            if os.path.isfile(p):
                dst = os.path.join(backup, "yhero2", f)
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                shutil.move(p, dst)
                moved += 1
        print("moved", moved, "old sheets to", backup)
    print("installed", n, "layers into", assets)


def revert(od, assets, backup, *argv):
    """install을 되돌림: GEAR_DIR/ywm_add의 레이어를 install 때의 백업(backup/manifest.json, ycostume_index.json, yhero2/)으로.
    --keep=앞이름,...: 그 레이어는 새것 그대로. 되돌린 새 장은 backup/undone/으로 옮김.
    (2026-12-19 사용자 "격투가 모션 완전 엉망", "동명성왕무기도 이상해짐": 다시 쥐인 것이 원본보다 확실히 나은 것만 남김)"""
    o = opts(argv)
    keep = tuple(o["keep"].split(",")) if o.get("keep") else ()
    idx = json.load(open(os.path.join(od, "worn", "index.json"), encoding="utf-8"))
    mp, yp = os.path.join(assets, "manifest.json"), os.path.join(assets, "ycostume", "index.json")
    man, yc = json.load(open(mp, encoding="utf-8")), json.load(open(yp, encoding="utf-8"))
    oman = json.load(open(os.path.join(backup, "manifest.json"), encoding="utf-8"))
    oyc = json.load(open(os.path.join(backup, "ycostume_index.json"), encoding="utf-8"))
    for p, nm in ((mp, "manifest_before_revert.json"), (yp, "ycostume_index_before_revert.json")):
        shutil.copyfile(p, os.path.join(backup, nm))
    new_files, n = set(), 0
    for cls, vs in idx.items():
        H, OH = man["yhero2"][cls], oman["yhero2"][cls]
        for var, kinds in vs.items():
            if var.startswith(keep):
                continue
            for kind, meta in kinds.items():
                new_files.add(meta["file"])
                if meta.get("hd"):
                    new_files.add(meta["hd"]["file"])
                L = H["layers"].setdefault(kind, {})
                if var in L and L[var].get("file") == meta["file"]:
                    o_ = OH["layers"].get(kind, {}).get(var)
                    if o_:
                        L[var] = o_
                    else:
                        del L[var]
                ycl = yc["layers"].get(cls, {}).get(kind, {})
                if var in ycl and yc["files"][ycl[var]][0] == meta["file"]:
                    oi = oyc["layers"].get(cls, {}).get(kind, {}).get(var)
                    if oi is not None:
                        ycl[var] = oi
                    else:
                        del ycl[var]
                n += 1
    for p, d in ((mp, man), (yp, yc)):
        json.dump(d, open(p + ".tmp", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        os.replace(p + ".tmp", p)
    # 옛 장을 제자리로, 이제 아무도 안 쓰는 새 장은 undone으로
    live = set()
    for H in man["yhero2"].values():
        for L in H["layers"].values():
            for m in L.values():
                live.add(m.get("file"))
                if m.get("hd"):
                    live.add(m["hd"]["file"])
    for f in yc["files"]:
        live.add(f[0])
        if len(f) > 7 and f[7]:
            live.add(f[7]["file"])
    back = 0
    ob = os.path.join(backup, "yhero2")
    for root, _, fs in os.walk(ob):
        for fn in fs:
            rel = os.path.relpath(os.path.join(root, fn), ob)
            if rel in live and not os.path.exists(os.path.join(assets, "yhero2", rel)):
                shutil.move(os.path.join(root, fn), os.path.join(assets, "yhero2", rel))
                back += 1
    gone = 0
    for f in new_files - live:
        p = os.path.join(assets, "yhero2", f)
        if os.path.isfile(p):
            dst = os.path.join(backup, "undone", f)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.move(p, dst)
            gone += 1
    print("reverted", n, "layers; restored", back, "old sheets; moved", gone, "new sheets to", os.path.join(backup, "undone"))


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("audit", "fix", "install", "revert"):
        sys.exit(__doc__)
    {"audit": audit, "fix": fix, "install": install, "revert": revert}[sys.argv[1]](*sys.argv[2:])
