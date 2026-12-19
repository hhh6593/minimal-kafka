#!/usr/bin/env python3
"""레이드 보스 장비의 그림 (2026-12-19, 사용자 "지금 레이드 보스 무기는 그냥 색칠놀이 아니야? 그리고 아이템 실제 외형이랑 아이콘도 다른데"):
바탕 무기(web/js/bossgear_base.js, 직업마다 연 코디 무기 레이어 — 손에 쥔 자리와 휘두름은 연 그대로) 위에 그 보스 그림에서 오려 낸 조각
(멧돼지왕의 엄니 낀 머리, 도깨비대장의 가시 방망이, 삼두룡의 세 머리, 구미호의 꼬리 ...)을 칸마다 무기 끝에 붙이고, 바탕은 보스 빛깔로 옅게 물들인다.
아이콘은 그 레이어의 한 칸(무기가 가장 크게 보이는 서기·걷기 칸)을 그대로 오려 키운 것 — 입은 모습과 같은 픽셀.
그림을 손으로 그리지 않는다: 연 무기 레이어 + 연 보스 그림 조각을 줄이고 돌려 붙일 뿐.

    boss_gear_assets.py build ASSETS GEAR_DIR [--into=WWW_ASSETS] [--only=raid_boar,...]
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
PARTS = {
    "raid_boar": dict(src="y308009", anim="idle_down", f=0, box=(30, 82, 96, 118), oval=1, k=0.55, what="엄니 낀 멧돼지 주둥이"),
    "raid_tiger": dict(src="1027", anim="walk_side", f=0, box=(3, 31, 29, 59), oval=1, up=(-0.6, -0.8), k=0.5, what="보랏빛 범 머리"),
    "raid_goblin": dict(src="y303208", anim="atk_side", f=2, box=(0, 92, 34, 116), up=(-1, 0.25), k=0.7, max=26, what="가시 방망이"),
    "raid_hydra": dict(src="y606011", anim="idle_down", f=0, box=(18, 12, 132, 82), k=0.6, what="세 머리"),
    "raid_sorcerer": dict(src="10003", anim="idle_down", f=0, box=(40, 24, 60, 86), k=0.75, max=26, what="혼부림 삼지창"),
    "raid_sea": dict(src="3076", anim="walk_side", f=0, box=(14, 34, 60, 86), oval=1, up=(-0.7, -0.7), k=0.5, what="해룡 머리"),
    "raid_fire": dict(src="y511013", anim="idle_down", f=0, box=(24, 38, 96, 136), what="불의 정령"),
    "raid_wukong": dict(src="y617201", anim="idle_down", f=0, box=(50, 0, 96, 42), oval=1, k=0.5, what="원숭이 머리"),
    "raid_musin": dict(src="y600020", anim="idle_down", f=0, box=(104, 72, 130, 104), k=0.5, what="태염무신의 도끼날"),
    "raid_gwoe": dict(src="beast:saryeong", anim=0, f=0, box=(80, 50, 130, 120), what="해골 얼굴"),
    "raid_varuna": dict(src="beast:varuna", anim=0, f=0, box=(0, 44, 62, 106), up=(-0.6, -0.8), what="물고리 촉수"),
    "raid_brit": dict(src="10013", anim="idle_down", f=0, box=(46, 22, 74, 54), oval=1, what="마왕 머리"),
    "raid_agni": dict(src="beast:agni", anim=0, f=0, box=(80, 0, 134, 50), what="해 바퀴"),
    "raid_airavata": dict(src="beast:airavata", anim=0, f=0, box=(60, 0, 120, 42), what="금빛 연꽃 관"),
    "raid_jiju": dict(src="y611007", anim="idle_down", f=0, box=(52, 40, 140, 114), k=0.55, what="거미"),
    "raid_yonggung": dict(src="y617104", anim="idle_down", f=0, box=(4, 12, 72, 66), what="산호 가시"),
    "raid_yongma": dict(src="y304624", anim="idle_down", f=0, box=(36, 30, 80, 84), oval=1, k=0.5, what="용마 머리"),
    "raid_hell": dict(src="y92240", anim="idle_down", f=0, box=(0, 54, 44, 94), up=(-0.8, -0.6), k=0.55, what="뼈낫 날"),
    "raid_heaven": dict(src="y912014", anim="idle_down", f=0, box=(28, 36, 56, 68), oval=1, what="백두선인 얼굴"),
    "raid_igye": dict(src="rx_ig_lord", anim="idle_down", f=0, box=(84, 28, 138, 148), k=0.55, what="기계 팔"),
    "raid_sahyung": dict(src="sh_hondon", anim="idle_down", f=0, box=(146, 92, 204, 174), what="불타는 해골 주먹"),
    "raid_asura": dict(src="sh_asura", anim="idle_down", f=0, box=(20, 60, 210, 140), k=0.7, max=26, what="여섯 팔"),
    "raid_amheuk": dict(src="sh_amheuk", anim="idle_down", f=0, box=(46, 24, 92, 72), oval=1, what="암흑왕 머리"),
    "raid_abyss": dict(src="y615013", anim="walk_side", f=0, box=(74, 12, 114, 46), up=(0.7, -0.7), k=0.5, what="피칼 날"),
    "raid_suhwa": dict(src="y308102", anim="idle_down", f=0, box=(66, 46, 104, 90), oval=1, k=0.5, what="늑대 머리"),
    "raid_otake": dict(src="y550224", anim="idle_down", f=0, box=(36, 56, 70, 100), oval=1, what="뿔 난 오니 머리"),
    "raid_gumiho": dict(src="y400270", anim="walk_up", f=0, box=(4, 8, 138, 118), k=0.6, what="아홉 꼬리"),
    "raid_cheongrin": dict(src="12061", anim="idle_down", f=0, box=(36, 18, 96, 72), oval=1, k=0.55, what="뿔 난 청룡 머리"),
    "raid_choou": dict(src="y550211", anim="idle_down", f=0, box=(16, 2, 62, 44), oval=1, what="사슴뿔 관"),
    "raid_svarga": dict(src="rx_angel", anim="walk_down", f=0, box=(72, 2, 160, 96), k=0.6, max=26, what="금빛 날개"),
    "raid_vasuki": dict(src="rx_vasuki", anim="idle_down", f=0, box=(38, 148, 146, 264), up=(-0.7, -0.7), tint="#8a7a30", what="금뿔 뱀왕 머리"),
}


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
    for raid, spec in PARTS.items():
        if only and raid not in only:
            continue
        part = cut_part(A, spec)
        col = hex_rgb(spec.get("tint") or tints.get(raid, "#888888"))
        for cls in CLASSES:
            b = base.get(raid, {}).get(cls)
            if not b:
                continue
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
    for raid, spec in PARTS.items():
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
        part = cut_part(A, spec)
        ph = min(90, part.height * 2)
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
