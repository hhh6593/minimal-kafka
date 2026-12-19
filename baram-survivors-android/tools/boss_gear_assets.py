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
OLD = {
    "raid_boar": dict(img=1142, ts=0.0, what="휘어진 엄니"),
    "raid_tiger": dict(img=2349, ts=0.0, what="흰 바탕 금빛 톱날 칼"),
    "raid_goblin": dict(img=1309, ts=0.25, what="굵은 방망이"),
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
    "raid_otake": dict(img=1966, ts=0.0, what="곧은 흰 칼"),
    "raid_gumiho": dict(img=1604, ts=0.3, what="꼬리 같은 휜 날"),
    "raid_choou": dict(img=2100, ts=0.0, what="초록 가시 가지"),
    "raid_vasuki": dict(img=2344, ts=0.0, hold=0.2, what="뱀 머리 지팡이"),
    "raid_jiju": dict(img=1998, ts=0.35, what="가는 독침"),
    "raid_yongma": dict(img=1969, ts=0.0, hold=0.2, what="붉은 술 단 극"),
    "raid_suhwa": dict(img=2009, ts=0.0, hold=0.2, what="초승달 지팡이"),
    "raid_cheongrin": dict(img=1160, ts=0.0, hold=0.2, what="푸른 창"),
    "raid_svarga": dict(img=2357, ts=0.0, hold=0.2, what="금빛 수정 창"),
}
# 구바람 무기(web/js/oldbaram.js LINE)와 다른 데(prepare_assets.py ITEMS)가 이미 쓰는 옛 그림: 고르지 않는다
OLD_TAKEN = {649, 2000, 1473, 211, 49, 628, 4006, 2004, 52, 913, 629, 1145, 1146, 1116, 1141, 1161, 1155, 1149, 1148, 1163, 1125}


def old_picture(old_dir, spec):
    """옛 그림 한 장: (픽셀, 쥐는 곳, 끝). 쥐는 곳은 긴 축의 두 끝 가운데 아래쪽 (가로로 누우면 왼쪽)."""
    a = np.array(Image.open(os.path.join(old_dir, "%d.png" % spec["img"])).convert("RGBA"))
    a[..., 3] = np.where(a[..., 3] > 100, 255, 0)
    ys, xs = np.nonzero(a[..., 3])
    P = np.stack([xs, ys], 1).astype(float)
    c = P.mean(0)
    w, v = np.linalg.eigh(np.cov((P - c).T))
    u = v[:, 1]
    pr = (P - c) @ u
    e1, e2 = P[pr <= np.quantile(pr, 0.02)].mean(0), P[pr >= np.quantile(pr, 0.98)].mean(0)
    lo, hi = (e1, e2) if (e1[1] > e2[1] + 1 or (abs(e1[1] - e2[1]) <= 1 and e1[0] < e2[0])) else (e2, e1)
    if spec.get("flip"):
        lo, hi = hi, lo
    g = tuple(spec.get("grip", lo))
    t = tuple(spec.get("tip", hi))
    return a, g, t


def transplant(A, cls, spec, col, old_dir):
    """보스의 옛 그림 한 자루를 그 직업 연 영웅의 손에 칸마다 (sinsu_worn.weapon_layers, picture 길): 새 시트(weapon, 있으면 wback)와 메타."""
    import tempfile
    sys.path.insert(0, HERE)
    import sinsu_worn as sw
    pp, g, t = old_picture(old_dir, spec)
    if spec.get("ts"):
        pp = tint_arr(pp, col, spec["ts"])
    poses, Lc = poses_of(A, cls)
    H = A.man["yhero2"][cls]
    # (선이 손에서 아래로 내려가는 직업 — 주술사: sinsu_worn.json _pose가 연의 지팡이 선을 자루 쪽으로 돌려 둠 — 은 서기 앞 칸에서 끝이 위로 가게 모두 뒤집음:
    #  옛 그림은 머리 한쪽만 있어, 머리가 발 쪽으로 가면 거꾸로 든 것처럼 보였다)
    p0 = poses.get((H["anims"]["idle_down"]["row"], 0))
    if p0 and math.sin(p0["ang"]) > 0.3:
        poses = {k: {**v, "ang": v["ang"] + math.pi} for k, v in poses.items()}
    h2 = os.path.join(A.root, "yhero2")
    rows = max(a["row"] for a in H["anims"].values()) + 1
    cols = max(a["n"] for a in H["anims"].values())
    height = hero_tall(A, cls)
    conf = {"picture": (pp, g, t), "outline": lambda x: np.pad(x, ((1, 1), (1, 1), (0, 0))), "size": spec.get("size", 0.5)}
    if cls == "lancer":
        conf.update(size=1.05, hold=0.35)
    elif spec.get("hold"):
        conf["hold"] = spec["hold"]
        conf["size"] = spec.get("size", 0.5) / (1 - spec["hold"])

    def down(a, k):
        return sw.scaled(np.ascontiguousarray(a), k, 110)
    out = {}
    with tempfile.TemporaryDirectory() as td:
        got = sw.weapon_layers(h2, H, cls, "bgold", conf, None, poses, Lc, td, rows, cols, height, 1.0, down=down)
        for key, meta in got.items():
            sh = np.array(Image.open(os.path.join(td, os.path.basename(meta["file"]))).convert("RGBA"))
            sh, cell, foot = sw.tight(sh, rows, cols, meta["cell"], meta["foot"])
            kind = meta["kind"]
            out[kind] = ({"cols": cols, "cell": list(cell), "foot": list(foot), "side": []}, Image.fromarray(sh))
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


def frame_of(A, cls, res, row, i):
    """새 시트들에서 한 칸을 영웅 칸 좌표로 (wback 아래, weapon 위)."""
    H = A.man["yhero2"][cls]
    cw0, ch0 = H["cell"]
    hfx, hfy = H["foot"]
    out = Image.new("RGBA", (cw0 * 2, ch0 * 2), (0, 0, 0, 0))
    for kind in ("wback", "weapon"):
        if kind not in res:
            continue
        m, im = res[kind]
        cw, ch = m["cell"]
        fx, fy = m["foot"]
        if (i + 1) * cw > im.width or (row + 1) * ch > im.height:
            continue
        t = im.crop((i * cw, row * ch, (i + 1) * cw, (row + 1) * ch))
        out.alpha_composite(t, (int(hfx + cw0 / 2 - fx), int(hfy + ch0 / 2 - fy)))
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
    for raid in base:
        if only and raid not in only:
            continue
        spec = PARTS.get(raid, {})
        part = cut_part(A, spec) if "src" in spec else None
        col = hex_rgb(spec.get("tint") or tints.get(raid, "#888888"))
        for cls in CLASSES:
            b = base.get(raid, {}).get(cls)
            if raid in OLD:
                r = transplant(A, cls, OLD[raid], col, opt["old"])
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
                if kind == "wback":
                    meta["variant"] = "s_" + piece
                windex.setdefault(cls, {})[piece + ("_wb" if kind == "wback" else "")] = meta
            ic = icon_of(A, cls, res)
            if ic:
                ic.save(os.path.join(gd, piece + ".png"), optimize=True)
                gindex[f"보스장비:{raid}:{cls}"] = piece + ".png"
            n += 1
    json.dump(windex, open(wi_p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(gindex, open(gi_p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{n} boss weapons -> {od}")
    if "into" in opt:
        install(od, opt["into"])


def install(od, assets):
    """GEAR_DIR/ybossgear_add를 지어 둔 www/assets에 (repack_from_apk.py ycape_add와 같은 꼴)."""
    import shutil
    mp = os.path.join(assets, "manifest.json")
    man = json.load(open(mp, encoding="utf-8"))
    wd, gd = os.path.join(od, "worn"), os.path.join(od, "gicon")
    os.makedirs(os.path.join(assets, "yhero2", "sinsu"), exist_ok=True)
    # (예전 빌드의 보스 장비 레이어는 먼저 걷음: 새 그림에 몸 뒤 부분이 없는데 예전 wback이 남아 같이 그려지지 않게)
    for cls, H in man["yhero2"].items():
        for kind in ("weapon", "wback"):
            L = H["layers"].get(kind, {})
            for k in [k for k in L if k.startswith("s_bg_")]:
                del L[k]
    for cls, pieces in json.load(open(os.path.join(wd, "index.json"), encoding="utf-8")).items():
        for piece, meta in pieces.items():
            shutil.copyfile(os.path.join(wd, os.path.basename(meta["file"])), os.path.join(assets, "yhero2", meta["file"]))
            man["yhero2"][cls]["layers"].setdefault(meta["kind"], {})[meta.get("variant") or "s_" + piece] = {k: meta[k] for k in ("file", "cols", "cell", "foot", "side")}
    os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
    for key, fn in json.load(open(os.path.join(gd, "index.json"), encoding="utf-8")).items():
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
