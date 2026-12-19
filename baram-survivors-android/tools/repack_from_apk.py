#!/usr/bin/env python3
"""Rebuild the game's www from an earlier APK's processed assets plus today's code and 9차 sheets.

    repack_from_apk.py OLD_APK_ASSETS_WWW GEAR_DIR OUT_WWW

When the build's inputs (the image download, 연's decrypted bundles and everything cut from them) are
not at hand — e.g. a fresh machine — an earlier APK already holds them all, processed. This takes its
assets/www (unzipped), puts today's web/ (js, index.html, fonts) over it, and replaces the 9차 sheets
(fx "o_*" and their icons) with the ones in GEAR_DIR/s9fx (tools/s9_fx.py, then tools/s9_stamps.py),
exactly as prepare_assets.py add_s9 would. Then build.sh's packaging steps make the APK
(tools/repack_apk.sh).
"""
import json
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import prepare_assets as pa  # noqa: E402


def main():
    old, gear, out = sys.argv[1:4]
    web = os.path.join(os.path.dirname(HERE), "web")
    if os.path.exists(out):
        shutil.rmtree(out)
    shutil.copytree(old, out)
    for name in os.listdir(web):
        src, dst = os.path.join(web, name), os.path.join(out, name)
        if os.path.isdir(src):
            shutil.rmtree(dst, ignore_errors=True)
            shutil.copytree(src, dst)
        else:
            shutil.copyfile(src, dst)
    assets = os.path.join(out, "assets")
    mpath = os.path.join(assets, "manifest.json")
    man = json.load(open(mpath, encoding="utf-8"))
    # the old 9차 sheets out
    old_o = [k for k in man["fx"] if k.startswith("o_")]
    for k in old_o:
        man["fx"].pop(k)
        for d, ext in (("fx", ".png"), ("fx", ".webp"), ("icon", ".png")):
            p = os.path.join(assets, d, k + ext)
            if os.path.exists(p):
                os.remove(p)
    man["fxWebp"] = [x for x in man.get("fxWebp", []) if not x.startswith("o_")]
    # today's, as add_s9 makes them (only s9fx: s9yfx stays as it was)
    tmp = tempfile.mkdtemp()
    os.makedirs(os.path.join(tmp, "s9fx"))
    for n in os.listdir(os.path.join(gear, "s9fx")):
        s = os.path.join(gear, "s9fx", n)
        (shutil.copytree if os.path.isdir(s) else shutil.copyfile)(s, os.path.join(tmp, "s9fx", n))
    otmp = tempfile.mkdtemp()
    for d in ("fx", "icon", "skillicon"):
        os.makedirs(os.path.join(otmp, d))
    m = {"fx": {}}
    icon_dirs = pa.add_s9(tmp, otmp, m)
    for fid, v in m["fx"].items():
        man["fx"][fid] = v
        shutil.copyfile(os.path.join(otmp, "fx", fid + ".png"), os.path.join(assets, "fx", fid + ".png"))
        shutil.copyfile(os.path.join(otmp, "icon", fid + ".png"), os.path.join(assets, "icon", fid + ".png"))
    man.setdefault("skillicon", [])
    for idir in icon_dirs:
        for n in sorted(x for x in os.listdir(idir) if x.endswith(".png")):
            shutil.copyfile(os.path.join(idir, n), os.path.join(assets, "skillicon", n))
            if n[:-4] not in man["skillicon"]:
                man["skillicon"].append(n[:-4])
    # 연's 격 made again at their own pixels since that APK (GEAR_DIR/ygyeok_hd/, tools/yeon_gyeok_hd.py), over the old
    # (as .png: out of the webp list)
    hd = os.path.join(gear, "ygyeok_hd")
    if os.path.isfile(os.path.join(hd, "index.json")):
        htmp = tempfile.mkdtemp()
        os.makedirs(os.path.join(htmp, "fx"))
        hm = {"fx": {}}
        pa.add_ygyeok(hd, json.load(open(os.path.join(hd, "index.json"), encoding="utf-8")), htmp, hm)
        for fid, v in hm["fx"].items():
            man["fx"][fid] = v
            for ext in (".png", ".webp"):
                if os.path.exists(os.path.join(assets, "fx", fid + ext)):
                    os.remove(os.path.join(assets, "fx", fid + ext))
            shutil.copyfile(os.path.join(htmp, "fx", fid + ".png"), os.path.join(assets, "fx", fid + ".png"))
        man["fxWebp"] = [x for x in man.get("fxWebp", []) if x not in hm["fx"]]
        print(f"replaced {len(hm['fx'])} 격 pictures from ygyeok_hd")
    # 연's spell sheets made again since that APK (GEAR_DIR/yskill_add/: tools/yeon_skills.py with
    # tools/yeon_skill_add.json — 무형지창's was cut before the renderer knew its shader), over the old k_<id> (as .png)
    ya = os.path.join(gear, "yskill_add")
    if os.path.isfile(os.path.join(ya, "index.json")):
        ytmp = tempfile.mkdtemp()
        for d in ("fx", "icon"):
            os.makedirs(os.path.join(ytmp, d))
        ym = {"fx": {}}
        for fid in pa.add_yskill(ya, ytmp, ym):
            man["fx"][fid] = ym["fx"][fid]
            for ext in (".png", ".webp"):
                if os.path.exists(os.path.join(assets, "fx", fid + ext)):
                    os.remove(os.path.join(assets, "fx", fid + ext))
            shutil.copyfile(os.path.join(ytmp, "fx", fid + ".png"), os.path.join(assets, "fx", fid + ".png"))
            shutil.copyfile(os.path.join(ytmp, "icon", fid + ".png"), os.path.join(assets, "icon", fid + ".png"))
        man["fxWebp"] = [x for x in man.get("fxWebp", []) if x not in ym["fx"]]
        print(f"replaced {len(ym['fx'])} 연 spell sheets from yskill_add")
    # Hunting grounds fought on 연's own map made since that APK (GEAR_DIR/yhunt_add/: tools/yeon_grounds.py
    # arena with YHUNT_OUT=GEAR_DIR/yhunt_add — the 9차 사냥터 지형, every 연 ground but the few too small):
    # their pieces into assets/yhunt and their entries over the manifest's.
    ha = os.path.join(gear, "yhunt_add")
    if os.path.isfile(os.path.join(ha, "index.json")):
        os.makedirs(os.path.join(assets, "yhunt"), exist_ok=True)
        add = json.load(open(os.path.join(ha, "index.json"), encoding="utf-8"))
        for gid in add:
            for n in os.listdir(os.path.join(assets, "yhunt")):
                if n.startswith(gid + "_"):
                    os.remove(os.path.join(assets, "yhunt", n))
        # As webp (ground_webp): the 24 grounds' pieces as png took the APK past what can be sent (429MB, 2026-11-28).
        # The manifest's ext tells hunt.js which.
        from PIL import Image
        for n in sorted(os.listdir(ha)):
            if n.endswith(".png") and n.rsplit("_", 2)[0] in add:
                ground_webp(os.path.join(ha, n), os.path.join(assets, "yhunt", n[:-4] + ".webp"))
        for v in add.values():
            v["ext"] = "webp"
        man.setdefault("yhunt", {}).update(add)
        print(f"{len(add)} hunting-ground maps from yhunt_add")
    # Hunting-ground walk grids made again since that APK (tools/yhunt_walk.json, from
    # tools/yeon_grounds.py arena: 화탕지옥's void and cliffs closed, and every ground's since), over the old ones.
    fix = json.load(open(os.path.join(HERE, "yhunt_walk.json"), encoding="utf-8"))
    for gid, v in fix.items():
        old_g = man.get("yhunt", {}).get(gid)
        if old_g and (old_g["cols"], old_g["rows"]) == (v["cols"], v["rows"]):
            old_g["walk"], old_g["start"] = v["walk"], v["start"]
            print(f"walk grid of {gid} replaced")
    # Looks made since that APK (GEAR_DIR/ycostume_add/: tools/yeon_costume.py's output for a few items, e.g. the
    # 청룡·군주 청룡 심판의낫 치장용 on every class — COSTUME_ALL_CLASSES=1 COSTUME_CAST_BARE=1 COSTUME_IDS=…), merged into
    # the www's ycostume/index.json as prepare_assets.py does (sheets under yhero2/c/).
    costume_adds(gear, assets)
    # The battlefields cut again since that APK (GEAR_DIR/ywar_add/: tools/yeon_war.py's ywar/ output — the wider fields
    # of 2026-11-28): each war's chunks and its index entry (size, walk grid) over the old.
    wa = os.path.join(gear, "ywar_add")
    if os.path.isfile(os.path.join(wa, "index.json")):
        wi = json.load(open(os.path.join(wa, "index.json"), encoding="utf-8"))
        wdir = os.path.join(assets, "ywar")
        os.makedirs(wdir, exist_ok=True)
        for war, v in wi.items():
            for n in os.listdir(wdir):
                if n.startswith(war + "_") and n.rsplit(".", 1)[0][len(war) + 1:].replace("_", "").isdigit():
                    os.remove(os.path.join(wdir, n))
            for n in os.listdir(wa):
                if n.startswith(war + "_") and n.endswith(".png") and n[len(war) + 1:-4].replace("_", "").isdigit():
                    # as webp (ground_webp), as the hunting grounds' above: the APK's size (war.js reads the ext)
                    from PIL import Image
                    ground_webp(os.path.join(wa, n), os.path.join(wdir, n[:-4] + ".webp"))
            v["ext"] = "webp"
            man.setdefault("ywar", {})[war] = v
        print(f"replaced {len(wi)} battlefields from ywar_add")
    yzone_add(gear, assets, man)
    ysfx_add(gear, assets, man)
    ext_sfx(gear, assets, man)
    ysahyung_add(gear, assets, man)
    ybul_add(gear, assets, man)
    ycity_add(gear, assets, man)
    yabyss_add(gear, assets, man)
    yregion_add(gear, assets, man)
    ytop_add(gear, assets, man)
    walk_fixes(man)
    ycape_add(gear, assets, man)
    yhelm_add(gear, assets, man)
    yfx_src_add(gear, assets, man)
    ytown_add(gear, assets, man)
    ymuhan_add(gear, assets, man)
    ymat_add(gear, assets, man)
    yraid_add(gear, assets, man)
    ysetform_add(gear, assets, man)
    ext_props_add(gear, assets, man)
    ywboss_add(gear, assets, man)
    ywbfield_add(gear, assets, man)
    ywarn_add(gear, assets, man)
    ybgm_hq_add(gear, assets, man)
    ymuhancos_add(gear, assets)
    yspellfx_add(gear, assets)
    yatkfx_add(gear, assets)
    floor_calm(assets)
    json.dump(man, open(mpath, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"replaced {len(old_o)} old 9차 sheets with {len(m['fx'])}")
    # The sheets put in here as png (today's 9차, 격 HD) shrunk as the build does (tools/webp_fx.py): the APK past the
    # 400MB that can be sent otherwise (2026-11-28).
    import subprocess
    subprocess.run([sys.executable, os.path.join(HERE, "webp_fx.py"), assets], check=True)



# Add-groups in the ycostume_add format (index.json {items, layers}, s/<sheets>, icons/<id>.png), merged in this order.
# yyeongseom_add (2026-12-06, tools/yeon_look_transplant.py): 환영두로의 영섬 802555, 연이 마도사에만 그린 무기 외형을
# 11직업 모두에 (전사 틀 여덟 직업은 같은 그림, 궁사·무사·격투가는 연의 그림을 그 직업의 손으로 옮김).
COSTUME_ADDS = ("ycostume_add", "yyeongseom_add", "ycollab_look_add")  # (ycollab_look_add: tools/collab_looks.py 콜라보 숨은 코디, 2026-12-10)


def costume_adds(gear, assets):
    """Looks made since that APK, merged into the www's ycostume/index.json as prepare_assets.py does (sheets under
    yhero2/c/; a sheet already there by its name is kept)."""
    cip = os.path.join(assets, "ycostume", "index.json")
    for sub in COSTUME_ADDS:
        add = os.path.join(gear, sub)
        if not (os.path.isfile(os.path.join(add, "index.json")) and os.path.isfile(cip)):
            continue
        ci, ad = json.load(open(cip, encoding="utf-8")), json.load(open(os.path.join(add, "index.json"), encoding="utf-8"))
        fidx = {f[0]: n for n, f in enumerate(ci["files"])}
        for cls_id, kinds in ad["layers"].items():
            for kind, variants in kinds.items():
                for v, meta in variants.items():
                    fn = "c/" + os.path.basename(meta["file"])
                    if fn not in fidx:
                        shutil.copyfile(os.path.join(add, meta["file"]), os.path.join(assets, "yhero2", fn))
                        fidx[fn] = len(ci["files"])
                        ci["files"].append([fn, meta["cols"]] + meta["cell"] + meta["foot"] + ([meta["side"]] if meta.get("side") else []))
                    ci["layers"].setdefault(cls_id, {}).setdefault(kind, {})[v] = fidx[fn]
        for iid, it in ad["items"].items():
            # Its icon (연's item icon, tools/yeon_costume.py icons/<id>.png) with it: merged with no icon the
            # 청룡·군주 청룡 심판의낫 showed an old sprite's cut-out in the smith's window (사용자 2026-11-24).
            ic = os.path.join(assets, "ycostume", "i", f"{iid}.png")
            src = os.path.join(add, it["icon"]) if it.get("icon") else None
            if src and os.path.isfile(src):
                os.makedirs(os.path.dirname(ic), exist_ok=True)
                shutil.copyfile(src, ic)
            ci["items"][iid] = [it["kind"], it["name"], it.get("grade", 1), it.get("set") or "", it.get("whole", 0), 1 if os.path.isfile(ic) else 0]
        json.dump(ci, open(cip, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print(f"merged {len(ad['items'])} looks from {sub}")


# 바닥을 차분하게 (2026-11-30, 사용자 "선계 레이드 바닥이 너무 어지러워"): a floor tile of 연's own (floor/<terrain>.png, from the APK) whose
# pattern is too busy under a crowd and the boss's red tiles, toned down where it stands: its contrast round its own mean colour
# (k), its brightness (gain) and colour (sat) — the same 연 tile, the same seams, only quieter. 선계 (kow_map_cheonsanggyeo): purple
# interlaced swirls and squares in near-black lines, every 64 px; at 0.3 they are a faint carving in a dusky violet, darker
# than before so the white 백두선인 and the red marked tiles stand clear of it.
FLOOR_CALM = {"y_raid_heaven": {"k": 0.3, "gain": 0.88, "sat": 0.8}}


def floor_calm(assets):
    from PIL import Image, ImageEnhance
    import numpy as np
    for t, o in FLOOR_CALM.items():
        p = os.path.join(assets, "floor", t + ".png")
        if not os.path.isfile(p):
            continue
        im = Image.open(p).convert("RGB")
        a = np.asarray(im).astype(float)
        m = a.reshape(-1, 3).mean(0)
        a = (m + (a - m) * o["k"]) * o["gain"]
        im = ImageEnhance.Color(Image.fromarray(np.clip(a.round(), 0, 255).astype(np.uint8))).enhance(o["sat"])
        im.save(p, optimize=True)
        print(f"floor {t} calmed")


def ground_webp(src, dst):
    """A ground's or a battlefield's piece as lossless WebP (화질 2026-11-30). It was lossy (quality 72) to keep the APK
    under what can be sent; but these are 연's pixel-art maps of few colours, where lossless WebP is smaller over all 306
    pieces (26.0 MiB against 27.1 MiB at q72, 88.5 MiB as png) and q72 smeared their single pixels into 8x8 blocks
    (29~37 dB against the png; tools: docs/9cha_rules.md 화질)."""
    from PIL import Image
    Image.open(src).save(dst, "WEBP", lossless=True, quality=80, method=5)


def yzone_add(gear, assets, man, za=None):
    """Grounds and a raid made from 연's maps since that APK (GEAR_DIR/yzone_add/: tools/yeon_grounds.py build
    into it, then arena with YHUNT_OUT=GEAR_DIR/yzone_add/yhunt — 2026-11-28 하월·사휘도 and 신 용궁 탑 레이드):
    its 연 units (as prepare_assets.py gives "own" units: a sheet, a picture and a monster entry), floors,
    props, the grounds' fields (as webp, ground_webp, as yhunt_add) and music (as OGG, as prepare_assets.py)."""
    za = za or os.path.join(gear, "yzone_add")  # (yregion_add: 같은 꼴의 다른 폴더)
    if not os.path.isdir(za):
        return
    from PIL import Image
    ud = os.path.join(za, "yunit")
    if os.path.isfile(os.path.join(ud, "index.json")):
        idx = json.load(open(os.path.join(ud, "index.json"), encoding="utf-8"))
        man.setdefault("yunit", {})
        have = {x["id"] for x in man["monsters"]}
        for mid, u in idx.items():
            sheet, nu = pa.repack_unit(os.path.join(ud, mid + ".png"), u)
            if sheet is None:
                continue
            first = nu["anims"].get("idle_down") or nu["anims"].get("walk_down") or next(iter(nu["anims"].values()))
            cw, ch = nu["cell"]
            pic = sheet.crop((0, first["row"] * ch, cw, (first["row"] + 1) * ch))
            pic = pic.crop(pic.getbbox() or (0, 0, cw, ch))
            pic.save(os.path.join(assets, "mon", mid + ".png"), optimize=True)
            sheet.save(os.path.join(assets, "yunit", mid + ".png"), optimize=True)
            nu["foot_w"] = max(10, pic.width // 2)
            man["yunit"][mid] = nu
            if mid not in have:
                man["monsters"].append({"id": mid, "w": pic.width, "h": pic.height, "pages": [], "name": u.get("name", ""),
                                        "quick": int(float(u.get("move") or 0)) >= 96})
        print(f"{len(idx)} 연 units from yzone_add")
    fd = os.path.join(za, "floor_y")
    if os.path.isdir(fd):
        for n in sorted(x for x in os.listdir(fd) if x.endswith(".png")):
            Image.open(os.path.join(fd, n)).convert("RGB").save(os.path.join(assets, "floor", n), optimize=True)
            if n[:-4] not in man.setdefault("floor", []):
                man["floor"].append(n[:-4])
    pd = os.path.join(za, "prop_y")
    if os.path.isfile(os.path.join(pd, "index.json")):
        for name, meta in json.load(open(os.path.join(pd, "index.json"), encoding="utf-8"))["props"].items():
            src = os.path.join(pd, name + ".png")
            if not os.path.isfile(src):
                continue
            im = Image.open(src).convert("RGBA")
            if im.getchannel("A").getextrema()[0] == 255:
                continue  # (a whole square of ground: a map piece, as prepare_assets.py)
            im.save(os.path.join(assets, "prop", name + ".png"), optimize=True)
            man.setdefault("prop", {})[name] = [im.width, im.height, meta.get("terrain"), meta.get("kind")]
    hd = os.path.join(za, "yhunt")
    if os.path.isfile(os.path.join(hd, "index.json")):
        add = json.load(open(os.path.join(hd, "index.json"), encoding="utf-8"))
        os.makedirs(os.path.join(assets, "yhunt"), exist_ok=True)
        for n in sorted(os.listdir(hd)):
            if n.endswith(".png") and n.rsplit("_", 2)[0] in add:
                ground_webp(os.path.join(hd, n), os.path.join(assets, "yhunt", n[:-4] + ".webp"))
        for v in add.values():
            v["ext"] = "webp"
        man.setdefault("yhunt", {}).update(add)
        print(f"{len(add)} hunting-ground maps from yzone_add")
    # A new material's icon (연's item sprite, tools/fetch_icons.py yeon_mats + normalise): gicon/ "mat:<id>".
    gd = os.path.join(za, "gicon")
    if os.path.isfile(os.path.join(gd, "index.json")):
        os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
        for key, fn in json.load(open(os.path.join(gd, "index.json"), encoding="utf-8")).items():
            shutil.copyfile(os.path.join(gd, fn), os.path.join(assets, "gicon", fn))
            man.setdefault("gicon", {})[key] = fn
    bd = os.path.join(za, "audio", "bgm")
    if os.path.isdir(bd):
        import subprocess
        os.makedirs(os.path.join(assets, "audio", "bgm"), exist_ok=True)
        keys = {b["key"] for b in man["audio"]["bgm"]}
        for n in sorted(os.listdir(bd)):
            key = os.path.splitext(n)[0]
            dst = os.path.join(assets, "audio", "bgm", key + ".ogg")
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", os.path.join(bd, n), "-af", "loudnorm=I=-18:TP=-1.5:LRA=11",
                            "-ac", "1", "-ar", "22050", "-q:a", "1", "-c:a", "libvorbis", dst], check=True)
            if key not in keys:
                man["audio"]["bgm"].append({"key": key, "file": "audio/bgm/" + key + ".ogg"})


def ysahyung_add(gear, assets, man):
    """사흉수 확장 (2026-11-28, GEAR_DIR/ysahyung_add/): tools/sahyung_assets.py units의 몬스터 13종(yunit/<id>.webp 시트,
    mon/<id>.png 카드 그림, 매니페스트 monsters·yunit 항목: ext "webp"), tools/yeon_grounds.py build·arena의 새 땅 여섯
    (floor_y, prop_y, yhunt: 사흉수 사냥터 넷의 지형은 webp, ground_webp), sahyung_assets.py worn의 GM 무기 레이어(worn/ → yhero2/sinsu/,
    영웅 레이어 "s_<piece>"), icons의 원작 아이템 그림(gicon/ → 매니페스트 gicon, 이름으로)."""
    sa = os.path.join(gear, "ysahyung_add")
    if not os.path.isdir(sa):
        return
    from PIL import Image
    ud = os.path.join(sa, "yunit")
    if os.path.isfile(os.path.join(ud, "index.json")):
        idx = json.load(open(os.path.join(ud, "index.json"), encoding="utf-8"))
        man.setdefault("yunit", {})
        have = {x["id"] for x in man["monsters"]}
        for mid, u in idx.items():
            shutil.copyfile(os.path.join(ud, mid + ".webp"), os.path.join(assets, "yunit", mid + ".webp"))
            shutil.copyfile(os.path.join(sa, "mon", mid + ".png"), os.path.join(assets, "mon", mid + ".png"))
            man["yunit"][mid] = {k: u[k] for k in ("cell", "foot", "anims", "cols", "foot_w", "ext", "hd") if k in u}
            if mid not in have:
                man["monsters"].append({"id": mid, "w": u["w"], "h": u["h"], "pages": [], "name": u["name"], "quick": False})
        print(f"{len(idx)} 사흉수 units from ysahyung_add")
    fd = os.path.join(sa, "floor_y")
    if os.path.isdir(fd):
        for n in sorted(x for x in os.listdir(fd) if x.endswith(".png")):
            Image.open(os.path.join(fd, n)).convert("RGB").save(os.path.join(assets, "floor", n), optimize=True)
            if n[:-4] not in man.setdefault("floor", []):
                man["floor"].append(n[:-4])
    pd = os.path.join(sa, "prop_y")
    if os.path.isfile(os.path.join(pd, "index.json")):
        for name, meta in json.load(open(os.path.join(pd, "index.json"), encoding="utf-8"))["props"].items():
            src = os.path.join(pd, name + ".png")
            if not os.path.isfile(src):
                continue
            im = Image.open(src).convert("RGBA")
            if im.getchannel("A").getextrema()[0] == 255:
                continue
            im.save(os.path.join(assets, "prop", name + ".png"), optimize=True)
            man.setdefault("prop", {})[name] = [im.width, im.height, meta.get("terrain"), meta.get("kind")]
    hd = os.path.join(sa, "yhunt")
    if os.path.isfile(os.path.join(hd, "index.json")):
        add = json.load(open(os.path.join(hd, "index.json"), encoding="utf-8"))
        os.makedirs(os.path.join(assets, "yhunt"), exist_ok=True)
        for n in sorted(os.listdir(hd)):
            if n.endswith(".png") and n.rsplit("_", 2)[0] in add:
                ground_webp(os.path.join(hd, n), os.path.join(assets, "yhunt", n[:-4] + ".webp"))
        for v in add.values():
            v["ext"] = "webp"
        man.setdefault("yhunt", {}).update(add)
        print(f"{len(add)} 사흉수 hunting-ground maps from ysahyung_add")
    wd = os.path.join(sa, "worn")
    if os.path.isfile(os.path.join(wd, "index.json")):
        os.makedirs(os.path.join(assets, "yhero2", "sinsu"), exist_ok=True)
        n = 0
        for cls_id, pieces in json.load(open(os.path.join(wd, "index.json"), encoding="utf-8")).items():
            if cls_id not in man.get("yhero2", {}):
                continue
            for piece, meta in pieces.items():
                shutil.copyfile(os.path.join(wd, os.path.basename(meta["file"])), os.path.join(assets, "yhero2", meta["file"]))
                layer = {k: meta[k] for k in ("file", "cols", "cell", "foot", "side")}
                man["yhero2"][cls_id]["layers"].setdefault(meta["kind"], {})[meta.get("variant") or "s_" + piece] = layer
                n += 1
        print(f"{n} 사흉수 weapon layers from ysahyung_add")
    gd = os.path.join(sa, "gicon")
    if os.path.isfile(os.path.join(gd, "index.json")):
        os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
        for key, fn in json.load(open(os.path.join(gd, "index.json"), encoding="utf-8")).items():
            shutil.copyfile(os.path.join(gd, fn), os.path.join(assets, "gicon", fn))
            man.setdefault("gicon", {})[key] = fn


def ybul_add(gear, assets, man):
    """불멸 용무기 셋 다시 (2026-12-05, GEAR_DIR/ybul_add/: tools/bulmyeol_assets.py build): 격투가·도깨비·무사의 불멸 용무기를 그 직업 용무기
    제십을 검게 칠한 그림으로 — 영웅 레이어 weapon·wback의 "s_sh_bulmyeol_<직업>"을 갈아 끼우고(제십에 몸 뒤 그림이 없으면 옛 wback은 뺌),
    아이콘(gicon, 이름 불멸용비권갑·불멸용린퇴·불멸용무창). ysahyung_add 뒤."""
    ba = os.path.join(gear, "ybul_add")
    ip = os.path.join(ba, "worn", "index.json")
    if not os.path.isfile(ip):
        return
    os.makedirs(os.path.join(assets, "yhero2", "sinsu"), exist_ok=True)
    n = 0
    for cls_id, kinds in json.load(open(ip, encoding="utf-8")).items():
        H = man.get("yhero2", {}).get(cls_id)
        if not H:
            continue
        key = "s_sh_bulmyeol_" + cls_id
        for kind in ("weapon", "wback"):
            meta = kinds.get(kind)
            if not meta:
                H["layers"].get(kind, {}).pop(key, None)
                continue
            shutil.copyfile(os.path.join(ba, "worn", os.path.basename(meta["file"])), os.path.join(assets, "yhero2", meta["file"]))
            H["layers"].setdefault(kind, {})[key] = {k: v for k, v in meta.items() if k != "from"}
            n += 1
    gd = os.path.join(ba, "gicon")
    if os.path.isfile(os.path.join(gd, "index.json")):
        os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
        for name, fn in json.load(open(os.path.join(gd, "index.json"), encoding="utf-8")).items():
            shutil.copyfile(os.path.join(gd, fn), os.path.join(assets, "gicon", fn))
            man.setdefault("gicon", {})[name] = fn
    print(f"{n} 불멸 용무기 layers from ybul_add")


def ycity_add(gear, assets, man):
    """이계의 도시 (2026-11-28, GEAR_DIR/ycity_add/: tools/city_assets.py): 땅 넷(yhunt/<id>_base.webp 땅 한 장 + 도심의 _light.webp
    밤 빛 지도 + 매니페스트 yhunt 항목 base·px·걷는 칸·무리터·목표 자리 — tools/city_layout.json의 짜임, 거울 이음 없음), 현대 몬스터 10종(yunit/<id>.webp, mon/<id>.png, monsters·yunit
    항목), 바닥 넷(floor_y → floor), 지도 탭 그림(ui/igye.webp), 현대 무기 레이어(worn/ → yhero2/sinsu, "s_ct_gun_*"), 아이콘(gicon)."""
    ca = os.path.join(gear, "ycity_add")
    if not os.path.isdir(ca):
        return
    from PIL import Image
    n0 = 0
    ud = os.path.join(ca, "yunit")
    if os.path.isfile(os.path.join(ud, "index.json")):
        idx = json.load(open(os.path.join(ud, "index.json"), encoding="utf-8"))
        man.setdefault("yunit", {})
        have = {x["id"] for x in man["monsters"]}
        for mid, u in idx.items():
            shutil.copyfile(os.path.join(ud, mid + ".webp"), os.path.join(assets, "yunit", mid + ".webp"))
            shutil.copyfile(os.path.join(ca, "mon", mid + ".png"), os.path.join(assets, "mon", mid + ".png"))
            man["yunit"][mid] = {k: u[k] for k in ("cell", "foot", "anims", "cols", "foot_w", "ext", "hd") if k in u}
            if mid not in have:
                man["monsters"].append({"id": mid, "w": u["w"], "h": u["h"], "pages": [], "name": u["name"], "quick": False})
        n0 += len(idx)
    fd = os.path.join(ca, "floor_y")
    if os.path.isdir(fd):
        for n in sorted(x for x in os.listdir(fd) if x.endswith(".png")):
            shutil.copyfile(os.path.join(fd, n), os.path.join(assets, "floor", n))
            if n[:-4] not in man.setdefault("floor", []):
                man["floor"].append(n[:-4])
    hd = os.path.join(ca, "yhunt")
    if os.path.isfile(os.path.join(hd, "index.json")):
        add = json.load(open(os.path.join(hd, "index.json"), encoding="utf-8"))
        os.makedirs(os.path.join(assets, "yhunt"), exist_ok=True)
        for gid in add:
            for part in ("_base.webp", "_light.webp"):  # (_light: 밤 땅의 가로등 빛 지도, 도시 땅 다시 짜기)
                if os.path.isfile(os.path.join(hd, gid + part)):
                    shutil.copyfile(os.path.join(hd, gid + part), os.path.join(assets, "yhunt", gid + part))
        man.setdefault("yhunt", {}).update(add)
    ui = os.path.join(ca, "ui", "igye.webp")
    if os.path.isfile(ui):
        shutil.copyfile(ui, os.path.join(assets, "ui", "igye.webp"))
    wd = os.path.join(ca, "worn")
    if os.path.isfile(os.path.join(wd, "index.json")):
        os.makedirs(os.path.join(assets, "yhero2", "sinsu"), exist_ok=True)
        for cls_id, pieces in json.load(open(os.path.join(wd, "index.json"), encoding="utf-8")).items():
            if cls_id not in man.get("yhero2", {}):
                continue
            for piece, meta in pieces.items():
                shutil.copyfile(os.path.join(wd, os.path.basename(meta["file"])), os.path.join(assets, "yhero2", meta["file"]))
                layer = {k: meta[k] for k in ("file", "cols", "cell", "foot", "side")}
                man["yhero2"][cls_id]["layers"].setdefault(meta["kind"], {})[meta.get("variant") or "s_" + piece] = layer
    gd = os.path.join(ca, "gicon")
    if os.path.isfile(os.path.join(gd, "index.json")):
        os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
        for key, fn in json.load(open(os.path.join(gd, "index.json"), encoding="utf-8")).items():
            shutil.copyfile(os.path.join(gd, fn), os.path.join(assets, "gicon", fn))
            man.setdefault("gicon", {})[key] = fn
    print(f"{n0} 이계의 도시 units, {len(man.get('yhunt', {}))} grounds in all, from ycity_add")



def yhelm_add(gear, assets, man):
    """이름난 장비 (2026-12-09, GEAR_DIR/yhelm_add/: tools/helm_assets.py icons): 원작 아이템 렌더 아이콘(gicon, 이름으로)."""
    gd = os.path.join(gear, "yhelm_add", "gicon")
    if not os.path.isfile(os.path.join(gd, "index.json")):
        return
    os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
    idx = json.load(open(os.path.join(gd, "index.json"), encoding="utf-8"))
    for key, fn in idx.items():
        shutil.copyfile(os.path.join(gd, fn), os.path.join(assets, "gicon", fn))
        man.setdefault("gicon", {})[key] = fn
    print(f"{len(idx)} 이름난 장비 icons from yhelm_add")


def ycape_add(gear, assets, man):
    """화려한 망토 (2026-11-29, GEAR_DIR/ycape_add/: tools/cape_assets.py): 원작 스타일룸 등 아이템의 망토 레이어(worn/ → yhero2/sinsu,
    영웅 layers.cape["s_cape_<key>"])와 아이콘(gicon, 이름으로).
    명품의 (2026-12-05, GEAR_DIR/ymp_add/: tools/myeongpum_assets.py): 같은 꼴 — 의상(layers.armor)·등(layers.cape)·머리(layers.helmet)의
    "s_mp_<key>", 그 직업에만.
    서라벌 무기 (2026-12-05, GEAR_DIR/ysr_add/: tools/seorabeol_weapon_assets.py): 같은 꼴 — 유령구미호 무기의 손에 든 레이어
    layers.weapon["s_sr_<직업>_<단>"](2단은 금빛판; 무사는 몸 뒤 wback도 — meta variant)와 1단·2단 아이콘(gicon, 이름으로).
    천축 무기 (2026-12-06, GEAR_DIR/yin_add/: tools/seorabeol_weapon_assets.py --set=in): 같은 꼴 — 원작 브리트라한 6성·9성 무기의
    layers.weapon["s_in_<직업>_<단>"](무사는 wback도)와 아이콘.
    끝판 갈래 무기 (2026-12-15, GEAR_DIR/yroute_add/: tools/route_weapon_assets.py): 같은 꼴 — layers.weapon["s_mp_rt_<갈래>_<직업 키>"]와 아이콘.
    영웅의 무기 줄 (2026-12-15, GEAR_DIR/yhero_wpn_add/: tools/route_weapon_assets.py --set=yw): 같은 꼴 — layers.weapon["s_mp_yw_<직업 키>_<단>"]와 아이콘.
    끝판 갈래 장비 (2026-12-16, GEAR_DIR/yroute_gear_add/: tools/route_gear_assets.py): 같은 꼴 — 투구·의상·망토 layers.helmet·armor·cape
    ["s_mp_rt_<갈래>_<부위>"](hd 장도), 방패 layers.shield["s_mp_rt_<갈래>_shield"](방패 드는 넷)와 아이콘.
    전장 각인 장비·사신수 공용 무기 (2026-12-16, GEAR_DIR/yperk_look_add/: tools/perk_look_assets.py, GEAR_DIR/yperk_wpn_add/:
    tools/seorabeol_weapon_assets.py --set=wp): 같은 꼴 — 투구·현무불괴갑 layers.helmet·armor, 무기 layers.weapon(s_wp_<계열>_<직업>).
    레이드 보스 장비 (2026-12-19, GEAR_DIR/ybossgear_add/: tools/boss_gear_assets.py build): 같은 꼴 — layers.weapon(·wback) "s_bg_<레이드>_<직업>"과
    그 레이어 한 칸의 아이콘(gicon "보스장비:<레이드>:<직업>")."""
    for sub, what in (("ycape_add", "화려한 망토"), ("ymp_add", "명품의"), ("ysr_add", "서라벌 무기"), ("yin_add", "천축 무기"), ("yjh_add", "심연 무기"), ("yeg_add", "이스터에그 무기"), ("ychamp_add", "패자의 황금 한 벌"), ("yroute_add", "끝판 갈래 무기"), ("yhero_wpn_add", "영웅의 무기 줄"), ("yroute_gear_add", "끝판 갈래 장비"), ("yperk_look_add", "전장 각인 장비"), ("yperk_wpn_add", "사신수 공용 무기"), ("ybossgear_add", "레이드 보스 장비")):
        ca = os.path.join(gear, sub)
        if not os.path.isdir(ca):
            continue
        n = 0
        wd = os.path.join(ca, "worn")
        if os.path.isfile(os.path.join(wd, "index.json")):
            os.makedirs(os.path.join(assets, "yhero2", "sinsu"), exist_ok=True)
            for cls_id, pieces in json.load(open(os.path.join(wd, "index.json"), encoding="utf-8")).items():
                if cls_id not in man.get("yhero2", {}):
                    continue
                for piece, meta in pieces.items():
                    shutil.copyfile(os.path.join(wd, os.path.basename(meta["file"])), os.path.join(assets, "yhero2", meta["file"]))
                    layer = {k: meta[k] for k in ("file", "cols", "cell", "foot", "side")}
                    # (화질 2차 2026-12-15, myeongpum_assets.py --hd=2: the piece's second sheet at twice the original's pixels)
                    if meta.get("hd"):
                        shutil.copyfile(os.path.join(wd, os.path.basename(meta["hd"]["file"])), os.path.join(assets, "yhero2", meta["hd"]["file"]))
                        layer["hd"] = meta["hd"]
                    man["yhero2"][cls_id]["layers"].setdefault(meta["kind"], {})[meta.get("variant") or "s_" + piece] = layer
                    n += 1
        gd = os.path.join(ca, "gicon")
        if os.path.isfile(os.path.join(gd, "index.json")):
            os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
            for key, fn in json.load(open(os.path.join(gd, "index.json"), encoding="utf-8")).items():
                shutil.copyfile(os.path.join(gd, fn), os.path.join(assets, "gicon", fn))
                man.setdefault("gicon", {})[key] = fn
        print(f"{n} {what} layers from {sub}")


def ytown_add(gear, assets, man):
    """마을 셋 (2026-12-04, GEAR_DIR/ytown_add/: tools/yeon_towns.py): 부여성·한지 마을의 땅 그림·작은 지도·사람 그림을 assets/ytown에,
    그 areas·folk를 매니페스트 ui.ytown의 것에 더하고 towns(마을마다 사람 자리·문·나가는 길)를 둔다.
    국내성 다시 (2026-12-05): 국내성도 towns.gungnae로(연의 국내성 맵 가운데, 조각 그림 gungnae_<x>_<y>.png와 가게 일곱 gn_*).
    옛 장터(market·smithy·armor·jumak)는 매니페스트에 남아 towns.gungnae가 없는 빌드의 국내성이 된다."""
    ta = os.path.join(gear, "ytown_add")
    ip = os.path.join(ta, "index.json")
    yt = man.get("ui", {}).get("ytown")
    if not os.path.isfile(ip) or not yt:
        return
    add = json.load(open(ip, encoding="utf-8"))
    d = os.path.join(assets, "ytown")
    os.makedirs(d, exist_ok=True)
    n = 0
    for f in sorted(os.listdir(ta)):
        if f.endswith(".png"):
            shutil.copyfile(os.path.join(ta, f), os.path.join(d, f))
            n += 1
    yt["areas"].update(add["areas"])
    yt["folk"].update(add["folk"])
    yt["towns"] = add["towns"]
    print(f"{len(add['towns'])} towns, {len(add['areas'])} areas, {n} pictures from ytown_add")


def ymuhan_add(gear, assets, man):
    """무한장 (2026-12-06, GEAR_DIR/ymuhan_add/: tools/yeon_muhan.py): 로비 땅 그림·작은 지도·건물·무두와 무천 그림을 assets/ytown에,
    로비의 걷는 칸을 매니페스트 ui.ytown.areas에, 사람 그림을 ui.ytown.folk에, 문·사람 자리·건물을 ui.ytown.muhan에; 싸움방 중앙무한장의
    조각(ywar/muhan_mid_*)과 걷는 칸을 ywar에 (ywar_add처럼 webp로). ytown_add 뒤에 (그것이 towns를 새로 둔다)."""
    ma = os.path.join(gear, "ymuhan_add")
    ip = os.path.join(ma, "index.json")
    yt = man.get("ui", {}).get("ytown")
    if not os.path.isfile(ip) or not yt:
        return
    add = json.load(open(ip, encoding="utf-8"))
    d = os.path.join(assets, "ytown")
    os.makedirs(d, exist_ok=True)
    for f in sorted(os.listdir(os.path.join(ma, "ytown"))):
        if f.endswith(".png"):
            shutil.copyfile(os.path.join(ma, "ytown", f), os.path.join(d, f))
    yt["areas"].update(add["areas"])
    yt["folk"].update(add["folk"])
    yt["muhan"] = add["muhan"]
    wa = os.path.join(ma, "ywar")
    wi = json.load(open(os.path.join(wa, "index.json"), encoding="utf-8"))
    wdir = os.path.join(assets, "ywar")
    os.makedirs(wdir, exist_ok=True)
    for war, v in wi.items():
        for n in os.listdir(wa):
            if n.startswith(war + "_") and n.endswith(".png"):
                ground_webp(os.path.join(wa, n), os.path.join(wdir, n[:-4] + ".webp"))
        v["ext"] = "webp"
        man.setdefault("ywar", {})[war] = v
    print(f"무한장: {len(add['areas'])} area, {len(add['folk'])} folk, {len(wi)} room from ymuhan_add")


def ext_props_add(gear, assets, man):
    """부서지는 소품 (2026-12-05, GEAR_DIR/ext_props_add/: tools/ext_props.py): 사용자가 준 세 소품 애니메이션(대장간 야영지·봉인석·보급 천막)을
    연의 픽셀·팔레트로 다듬은 시트를 assets/eprop에, index.json을 매니페스트 ui.eprop에(game.js 부서지는 소품: 사냥터·수련장)."""
    ea = os.path.join(gear, "ext_props_add")
    ip = os.path.join(ea, "index.json")
    if not os.path.isfile(ip):
        return
    add = json.load(open(ip, encoding="utf-8"))
    d = os.path.join(assets, "eprop")
    os.makedirs(d, exist_ok=True)
    for v in add.values():
        shutil.copyfile(os.path.join(ea, v["file"]), os.path.join(d, v["file"]))
    man.setdefault("ui", {})["eprop"] = add
    print(f"{len(add)} breakable props from ext_props_add")


def ywboss_add(gear, assets, man):
    """쟁 월드 보스 (2026-12-05, GEAR_DIR/ywboss_add/: tools/worldboss_assets.py): 사용자가 준 GIF 넷(모래 뱀·흑기사·마수·흑금룡)을
    구간마다 한 장씩 자른 무손실 WebP 시트를 assets/ywboss에, index.json을 매니페스트 wboss에 (web/js/worldboss.js가 그린다)."""
    wa = os.path.join(gear, "ywboss_add")
    ip = os.path.join(wa, "index.json")
    if not os.path.isfile(ip):
        return
    add = json.load(open(ip, encoding="utf-8"))
    d = os.path.join(assets, "ywboss")
    os.makedirs(d, exist_ok=True)
    n = 0
    for info in add.values():
        for e in info["segs"].values():
            shutil.copyfile(os.path.join(wa, e["file"]), os.path.join(d, e["file"]))
            e.pop("src", None)  # (the GIF's frame numbers: the tool's record, not the game's)
            n += 1
    man["wboss"] = add
    print(f"{len(add)} world bosses, {n} sheets from ywboss_add")



def ywarn_add(gear, assets, man):
    """보스 장판을 연의 그림으로 (2026-12-06, GEAR_DIR/ywarn_add/: tools/yeon_warning.py): 연 Warning 번들의 장판 재료(
    테두리 Mob_Gage_Emblem, 차오름 Mob_Gage_Wave, 고리 DragonPalace_circle, 빛 띠 Aurora_Mix)를 흰 그림 그대로 assets/ywarn에,
    index.json을 매니페스트 ui.ywarn에 (web/js/telegraph.js가 한 번 칠해 캐시에 두고 그린다)."""
    wa = os.path.join(gear, "ywarn_add")
    ip = os.path.join(wa, "index.json")
    if not os.path.isfile(ip):
        return
    add = json.load(open(ip, encoding="utf-8"))
    d = os.path.join(assets, "ywarn")
    os.makedirs(d, exist_ok=True)
    for v in add.values():
        shutil.copyfile(os.path.join(wa, v["file"]), os.path.join(d, v["file"]))
        v.pop("src", None)
    man.setdefault("ui", {})["ywarn"] = add
    print(f"{len(add)} warning pictures from ywarn_add")

def ywbfield_add(gear, assets, man):
    """쟁 월드 보스의 땅 (2026-12-06, GEAR_DIR/ywbfield_add/: tools/wb_field.py): 네 모습의 재앙을 위해 새로 그린 '봉인된 재앙의 제단'의
    1024 px 조각(ywar/wb_altar_<cx>_<cy>.png)을 무손실 WebP로 assets/ywar에, 그 항목(크기, 걷는 칸, 보스, 진영, 봉인석, 신단 자리)을
    매니페스트 ywar.wb_altar로 (web/js/war.js WB_FIELD가 그린다; 없으면 화탕지옥)."""
    wa = os.path.join(gear, "ywbfield_add", "ywar")
    ip = os.path.join(wa, "index.json")
    if not os.path.isfile(ip):
        return
    add = json.load(open(ip, encoding="utf-8"))
    d = os.path.join(assets, "ywar")
    os.makedirs(d, exist_ok=True)
    n = 0
    for fid, v in add.items():
        for f in os.listdir(d):
            if f.startswith(fid + "_") and f.rsplit(".", 1)[0][len(fid) + 1:].replace("_", "").isdigit():
                os.remove(os.path.join(d, f))
        for f in sorted(os.listdir(wa)):
            if f.startswith(fid + "_") and f.endswith(".png") and f[len(fid) + 1:-4].replace("_", "").isdigit():
                ground_webp(os.path.join(wa, f), os.path.join(d, f[:-4] + ".webp"))
                n += 1
        v["ext"] = "webp"
        man.setdefault("ywar", {})[fid] = v
    print(f"{len(add)} world-boss field(s), {n} pieces from ywbfield_add")


def ymuhancos_add(gear, assets):
    """무한장 전용 외형의 발밑 빛 (2026-12-07, tools/muhancos_assets.py → GEAR_DIR/ymuhancos_add/): 원작 스타일룸 신발 칸 효과의
    한 장씩과 index.json을 assets/ymhcos/에 (web/js/muhanseason.js가 index.json을 스스로 읽는다; 매니페스트는 그대로)."""
    ma = os.path.join(gear, "ymuhancos_add")
    ip = os.path.join(ma, "index.json")
    if not os.path.isfile(ip):
        return
    idx = json.load(open(ip, encoding="utf-8"))
    out = os.path.join(assets, "ymhcos")
    os.makedirs(out, exist_ok=True)
    for v in idx.values():
        shutil.copyfile(os.path.join(ma, v["file"]), os.path.join(out, v["file"]))
    shutil.copyfile(ip, os.path.join(out, "index.json"))
    print(f"{len(idx)} 무한장 발밑 빛 from ymuhancos_add")



def yatkfx_add(gear, assets):
    """무기·망토의 공격 모션 (2026-12-08): GEAR_DIR/yatkfx_add/ 아래 묶음마다(yeon: tools/yeon_spellfx.py atk — 연 프리팹의 휘두름
    효과, sr: tools/stylroom_atkfx.py — 스타일룸 무기가 내려칠 때의 자국) 그림과 index.json. 묶음의 items와 by[직업][부위]를 합쳐
    assets/yatkfx/index.json 하나로 (web/js/spellfx.js 공격 세트가 읽는다)."""
    root = os.path.join(gear, "yatkfx_add")
    if not os.path.isdir(root):
        return
    out = os.path.join(assets, "yatkfx")
    os.makedirs(out, exist_ok=True)
    res = {"items": {}, "by": {}}
    for sub in sorted(os.listdir(root)):
        ip = os.path.join(root, sub, "index.json")
        if not os.path.isfile(ip):
            continue
        idx = json.load(open(ip, encoding="utf-8"))
        for k, v in idx["items"].items():
            shutil.copyfile(os.path.join(root, sub, v["file"]), os.path.join(out, v["file"]))
            res["items"][k] = v
        for cls, kinds in idx["by"].items():
            for kind, m in kinds.items():
                res["by"].setdefault(cls, {}).setdefault(kind, {}).update(m)
    json.dump(res, open(os.path.join(out, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{len(res['items'])} 공격 모션 from yatkfx_add")


def yspellfx_add(gear, assets):
    """무기의 마법 모션 (2026-12-08, tools/yeon_spellfx.py → GEAR_DIR/yspellfx_add/): 연 무기 프리팹의 시전 효과(Spell, Spell_Back,
    FX 부품) 한 장씩과 index.json을 assets/yspellfx/에 (web/js/spellfx.js가 index.json을 스스로 읽는다; 매니페스트는 그대로)."""
    ma = os.path.join(gear, "yspellfx_add")
    ip = os.path.join(ma, "index.json")
    if not os.path.isfile(ip):
        return
    idx = json.load(open(ip, encoding="utf-8"))
    out = os.path.join(assets, "yspellfx")
    os.makedirs(out, exist_ok=True)
    for v in idx["items"].values():
        shutil.copyfile(os.path.join(ma, v["file"]), os.path.join(out, v["file"]))
    shutil.copyfile(ip, os.path.join(out, "index.json"))
    print(f"{len(idx['items'])} 무기 마법 모션 from yspellfx_add")


def ymat_add(gear, assets, man):
    """바닥 아이템 그림 (2026-12-04, GEAR_DIR/ymat_add/: MATS=… tools/fetch_icons.py GEAR_DIR --yeon-items … --mats-to GEAR_DIR/ymat_add):
    제 그림이 없던 재료(사흉의 혈정·암흑의 결정·이계의 부품: 불씨 단지·거마족 영혼석·순수의 강철과 같은 그림이었다)의 연 아이콘을
    assets/gicon에, 매니페스트 gicon의 "mat:<id>"로."""
    ma = os.path.join(gear, "ymat_add")
    ip = os.path.join(ma, "index.json")
    if not os.path.isfile(ip):
        return
    add = json.load(open(ip, encoding="utf-8"))
    os.makedirs(os.path.join(assets, "gicon"), exist_ok=True)
    for key, fn in add.items():
        shutil.copyfile(os.path.join(ma, fn), os.path.join(assets, "gicon", fn))
        man.setdefault("gicon", {})[key] = fn
    print(f"{len(add)} material icons from ymat_add")


def walk_fixes(man):
    """보이는 것 = 맞는 것 (걷는 칸 점검 2026-11-29, docs/9cha_rules.md '걷는 칸 점검'): 저장소의 손 고침을 GEAR_DIR의 걷는 칸 위에 다시 덮는다
    — 땅 그림을 다시 굽지 않고도(GEAR_DIR은 저장소 밖) 고침이 빌드에 들어가게. 같은 고침을 두 번 덮어도 같다(덮어쓰기 + 닿는 칸만).
    이계의 도시: tools/city_layout.json grounds[id].fix(땅 칸 좌표) — 덮은 뒤 소품·네온 테이프 칸은 다시 벽, 시작 칸에서 닿는 칸만.
    심연: tools/abyss_walk.json [id].fix. 그 밖의 땅(연 땅·사흉수·전장): tools/walk_fix.json [id] = [[open|wall, x0, y0, x1, y1], ...]."""
    def load(name):
        p = os.path.join(HERE, name)
        return json.load(open(p, encoding="utf-8")) if os.path.isfile(p) else {}

    L, ab, other = load("city_layout.json"), load("abyss_walk.json"), load("walk_fix.json")
    jobs = []
    for gid, g in L.get("grounds", {}).items():
        cover = []
        for pr in g.get("props", []):
            tw, th = L["props"][pr[0]]["tiles"]
            if len(pr) > 3 and pr[3] in ("r90", "r270"):
                tw, th = th, tw
            cover.append((pr[1], pr[2], tw, th))
        cover += [(n[1], n[2], n[3], n[4]) for n in g.get("neon", []) if n[6] == "bar"]
        jobs.append(("yhunt", gid, g.get("fix", []), cover))
    jobs += [("yhunt", gid, z.get("fix", []), []) for gid, z in ab.items() if isinstance(z, dict)]
    jobs += [(kind, gid, fx, []) for gid, fx in other.items() if not gid.startswith("_")
             for kind in ("yhunt", "ywar") if gid in man.get(kind, {})]
    for kind, gid, fixes, cover in jobs:
        v = man.get(kind, {}).get(gid)
        if not v or not (fixes or cover):
            continue
        W, H = v["cols"], v["rows"]
        w = [[c == "." for c in row] for row in v["walk"]]
        before = sum(map(sum, w))
        for kind_, x0, y0, x1, y1 in fixes:
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1):
                    w[y][x] = kind_ == "open"
        for tx, ty, tw, th in cover:
            for y in range(ty, ty + th):
                for x in range(tx, tx + tw):
                    w[y][x] = False
        # 시작 칸에서 닿는 칸만 (가장자리는 벽)
        sx, sy = v["start"]
        if not w[sy][sx]:
            raise SystemExit(f"walk_fixes {gid}: start {v['start']} is a wall")
        seen = [[False] * W for _ in range(H)]
        seen[sy][sx], q = True, [(sx, sy)]
        while q:
            x, y = q.pop()
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 < nx < W - 1 and 0 < ny < H - 1 and w[ny][nx] and not seen[ny][nx]:
                    seen[ny][nx] = True
                    q.append((nx, ny))
        v["walk"] = ["".join("." if seen[y][x] else "#" for x in range(W)) for y in range(H)]
        if v.get("camps"):
            v["camps"] = [c for c in v["camps"] if seen[c[1]][c[0]]]
        for k in ("spots", "runes", "seals"):
            for pnt in v.get(k) or []:
                if not seen[pnt[1]][pnt[0]]:
                    raise SystemExit(f"walk_fixes {gid}: {k} {pnt[:2]} is a wall")
        after = sum(map(sum, seen))
        print(f"walk fixes {gid}: {len(fixes)} rects, open {before} -> {after}")


def yregion_add(gear, assets, man):
    """천축과 서라벌 (2026-12-05, GEAR_DIR/yregion_add/): 연 지도로 지은 땅 여섯(tools/yeon_grounds.py build·arena를 이 폴더로 — 연 유닛
    yunit/*.png, floor_y, prop_y, yhunt, audio/bgm: yzone_add와 같은 꼴), 사용자 그림을 연 몬스터 꼴로 가공한 몬스터(tools/region_assets.py
    units: dfunit/<id>.webp 시트 + mon/<id>.png, 매니페스트 monsters·yunit — ysahyung_add와 같은 꼴), 지도 탭 그림(ui/<탭>.webp: mapimg),
    장비 아이콘(gicon: icons)."""
    ra = os.path.join(gear, "yregion_add")
    if not os.path.isdir(ra):
        return
    yzone_add(gear, assets, man, ra)
    ud = os.path.join(ra, "dfunit")
    if os.path.isfile(os.path.join(ud, "index.json")):
        idx = json.load(open(os.path.join(ud, "index.json"), encoding="utf-8"))
        man.setdefault("yunit", {})
        have = {x["id"] for x in man["monsters"]}
        for mid, u in idx.items():
            shutil.copyfile(os.path.join(ud, mid + ".webp"), os.path.join(assets, "yunit", mid + ".webp"))
            shutil.copyfile(os.path.join(ra, "mon", mid + ".png"), os.path.join(assets, "mon", mid + ".png"))
            man["yunit"][mid] = {k: u[k] for k in ("cell", "foot", "anims", "cols", "foot_w", "ext", "hd") if k in u}
            if mid not in have:
                man["monsters"].append({"id": mid, "w": u["w"], "h": u["h"], "pages": [], "name": u["name"], "quick": False})
        print(f"{len(idx)} 천축과 서라벌 monsters from yregion_add")
    for n in sorted(os.listdir(os.path.join(ra, "ui"))) if os.path.isdir(os.path.join(ra, "ui")) else []:
        if n.endswith(".webp"):
            shutil.copyfile(os.path.join(ra, "ui", n), os.path.join(assets, "ui", n))


def ytop_add(gear, assets, man):
    """백귀야행과 두 레이드 (2026-12-09, GEAR_DIR/ytop_add/): 연 지도로 지은 상위 땅 넷(기묘한 숲, 검은 해변, 기괴한 숲, 영혼 바다)과
    레이드 둘(오타케마루, 초우황)의 연 유닛, 바닥, 소품, 지형(yhunt), 음악 (tools/yeon_grounds.py build·arena를 이 폴더로: yzone_add와 같은 꼴),
    지도 탭 그림(ui/baekgwi.webp: tools/region_assets.py mapimg)."""
    ta = os.path.join(gear, "ytop_add")
    if not os.path.isdir(ta):
        return
    yzone_add(gear, assets, man, ta)
    for n in sorted(os.listdir(os.path.join(ta, "ui"))) if os.path.isdir(os.path.join(ta, "ui")) else []:
        if n.endswith(".webp"):
            shutil.copyfile(os.path.join(ta, "ui", n), os.path.join(assets, "ui", n))


def yabyss_add(gear, assets, man):
    """심연 개편 (2026-11-28, GEAR_DIR/yabyss_add/: tools/abyss_assets.py): 땅 넷(yhunt/<id>_base.webp 바탕 하나 + <id>_light.webp 빛 지도 +
    매니페스트 yhunt 항목: 걷는 칸·방·룬·결계·봉인 자리), 바닥 넷(floor_y → floor, 지형을 끈 설정), 지도 탭 그림(ui/simyeon.webp)·
    레이드 카드 초상(ui/ab_crusader.webp)."""
    ab = os.path.join(gear, "yabyss_add")
    if not os.path.isdir(ab):
        return
    hd = os.path.join(ab, "yhunt")
    if os.path.isfile(os.path.join(hd, "index.json")):
        add = json.load(open(os.path.join(hd, "index.json"), encoding="utf-8"))
        os.makedirs(os.path.join(assets, "yhunt"), exist_ok=True)
        for gid in add:
            for kind in ("base", "light"):
                shutil.copyfile(os.path.join(hd, f"{gid}_{kind}.webp"), os.path.join(assets, "yhunt", f"{gid}_{kind}.webp"))
        man.setdefault("yhunt", {}).update(add)
    fd = os.path.join(ab, "floor_y")
    if os.path.isdir(fd):
        for n in sorted(x for x in os.listdir(fd) if x.endswith(".png")):
            shutil.copyfile(os.path.join(fd, n), os.path.join(assets, "floor", n))
            if n[:-4] not in man.setdefault("floor", []):
                man["floor"].append(n[:-4])
    for n in ("simyeon.webp",):
        f = os.path.join(ab, "ui", n)
        if os.path.isfile(f):
            shutil.copyfile(f, os.path.join(assets, "ui", n))
    print(f"심연 개편: {len(man.get('yhunt', {}))} grounds in all, from yabyss_add")


def yfx_src_add(gear, assets, man):
    """The user-approved effect sheets for the new gear's 격 (GEAR_DIR/yfx_src/: tools/fx_src_sheets.py, and yfx_hud/: tools/fx_hud_sheets.py — 2026-11-28
    "신규 장비 격"): fx "gx_*" (png here; webp_fx.py shrinks them with the rest), their entries into the manifest."""
    # (yfx_hud: 현대 방어구 격의 HUD 고리·시간 방벽 돔 — tools/fx_hud_sheets.py, 같은 꼴의 다른 폴더)
    # (ypet_add: 백호환령부 백호의 걷기·숨쉬기 g_pet_baekho_walk — tools/yeon_pet_tiger.py, 2026-11-29)
    # (yfx_ext: 9차 추가 기술의 효과 — 사용자가 허락받아 가져온 효과 GIF를 가공한 시트, tools/fx_ext_sheets.py; 기술 창 아이콘 icon/<id>.png도)
    for sub in ("yfx_src", "yfx_hud", "ypet_add", "yfx_ext"):
        fd = os.path.join(gear, sub)
        if not os.path.isfile(os.path.join(fd, "index.json")):
            continue
        idx = json.load(open(os.path.join(fd, "index.json"), encoding="utf-8"))
        for fid, v in idx.items():
            if not v.get("src"):
                for ext in (".png", ".webp"):
                    if os.path.exists(os.path.join(assets, "fx", fid + ext)):
                        os.remove(os.path.join(assets, "fx", fid + ext))
                shutil.copyfile(os.path.join(fd, fid + ".png"), os.path.join(assets, "fx", fid + ".png"))
            man["fx"][fid] = v
        man["fxWebp"] = [x for x in man.get("fxWebp", []) if x not in idx]
        idir = os.path.join(fd, "icon")
        if os.path.isdir(idir):
            for n in os.listdir(idir):
                shutil.copyfile(os.path.join(idir, n), os.path.join(assets, "icon", n))
        print(f"{len(idx)} 격 sheets from {sub}")


def yraid_add(gear, assets, man):
    """레이드 기믹 (2026-12-05, GEAR_DIR/yraid_add/: tools/raid_ext_assets.py — 사용자 제공, 상호 사용허락을 받은 그림): 보스 기술 그림
    fx "rx_*" (png here; webp_fx.py shrinks them with the rest) and the 이계 레이드의 보스·부하와 선계의 수호천 (yunit/<id>.webp, mon/<id>.png,
    매니페스트 monsters·yunit 항목)."""
    ra = os.path.join(gear, "yraid_add")
    fd = os.path.join(ra, "fx")
    if os.path.isfile(os.path.join(fd, "index.json")):
        idx = json.load(open(os.path.join(fd, "index.json"), encoding="utf-8"))
        for fid, v in idx.items():
            shutil.copyfile(os.path.join(fd, fid + ".png"), os.path.join(assets, "fx", fid + ".png"))
            man["fx"][fid] = v
        man["fxWebp"] = [x for x in man.get("fxWebp", []) if x not in idx]
        print(f"{len(idx)} raid sheets from yraid_add")
    ud = os.path.join(ra, "yunit")
    if os.path.isfile(os.path.join(ud, "index.json")):
        idx = json.load(open(os.path.join(ud, "index.json"), encoding="utf-8"))
        have = {x["id"] for x in man["monsters"]}
        for mid, u in idx.items():
            shutil.copyfile(os.path.join(ud, mid + ".webp"), os.path.join(assets, "yunit", mid + ".webp"))
            shutil.copyfile(os.path.join(ra, "mon", mid + ".png"), os.path.join(assets, "mon", mid + ".png"))
            man.setdefault("yunit", {})[mid] = {k: u[k] for k in ("cell", "foot", "anims", "cols", "foot_w", "ext", "hd") if k in u}
            if mid not in have:
                man["monsters"].append({"id": mid, "w": u["w"], "h": u["h"], "pages": [], "name": u["name"], "quick": False})
        print(f"{len(idx)} raid units from yraid_add")


def ybgm_hq_add(gear, assets, man):
    """연 배경 음악의 높은 음질 (2026-12-05, GEAR_DIR/ybgm_hq/<key>.ogg: tools/bgm_hq.py): 44100 Hz 스테레오 원본이 있는 곡만
    (원본 60 kbps 넘는 20곡), 예전의 22050 Hz 모노 35 kbps 파일 자리에 같은 이름으로. 매니페스트에 있는 곡만 바꾼다."""
    hq = os.path.join(gear, "ybgm_hq")
    if not os.path.isdir(hq):
        return
    n = 0
    for b in man.get("audio", {}).get("bgm", []):
        src = os.path.join(hq, b["key"] + ".ogg")
        if os.path.isfile(src) and b["file"].endswith(".ogg"):
            shutil.copyfile(src, os.path.join(assets, b["file"]))
            n += 1
    print(f"{n} bgm from ybgm_hq")


def ysetform_add(gear, assets, man):
    """세트옷 몬스터 (2026-12-05, GEAR_DIR/ysetform_add/: tools/setform_assets.py units): 원작 스타일룸 세트옷의 변신 모습을 4방향 ×
    서기·걷기·공격·마법(cast 줄)으로 받은 유닛 시트(yunit/<id>.webp — 무손실 WebP), 카드 그림(mon/<id>.png), 매니페스트 monsters·yunit 항목.
    어느 보스가 입는지는 web/js/setform.js (빌드에 시트가 있을 때만)."""
    ud = os.path.join(gear, "ysetform_add", "yunit")
    if not os.path.isfile(os.path.join(ud, "index.json")):
        return
    idx = json.load(open(os.path.join(ud, "index.json"), encoding="utf-8"))
    have = {x["id"]: x for x in man["monsters"]}
    for mid, u in idx.items():
        shutil.copyfile(os.path.join(ud, mid + ".webp"), os.path.join(assets, "yunit", mid + ".webp"))
        shutil.copyfile(os.path.join(gear, "ysetform_add", "mon", mid + ".png"), os.path.join(assets, "mon", mid + ".png"))
        man.setdefault("yunit", {})[mid] = {k: u[k] for k in ("cell", "foot", "anims", "cols", "foot_w", "ext", "hd", "body_h") if k in u}
        if mid in have:
            have[mid].update({"w": u["w"], "h": u["h"], "name": u["name"]})
        else:
            man["monsters"].append({"id": mid, "w": u["w"], "h": u["h"], "pages": [], "name": u["name"], "quick": False})
    print(f"{len(idx)} set-form units from ysetform_add")


def ysfx_add(gear, assets, man):
    """연's sounds the game uses since that APK (GEAR_DIR/ysfx_add/sfx/<clip>.wav: tools/yeon_sounds.py --add — 2026-11-28
    sfx_bat_critical_mon, the hero struck hard): as OGG, as prepare_assets.py makes the sounds (-q:a 3), under their clip
    name (yeon_sounds.js names them)."""
    sd = os.path.join(gear, "ysfx_add", "sfx")
    if not os.path.isdir(sd):
        return
    import subprocess
    os.makedirs(os.path.join(assets, "audio", "sfx"), exist_ok=True)
    n = 0
    for f in sorted(os.listdir(sd)):
        if not f.lower().endswith(".wav"):
            continue
        key = f[:-4]
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", os.path.join(sd, f), "-q:a", "3", "-c:a", "libvorbis",
                        os.path.join(assets, "audio", "sfx", key + ".ogg")], check=True)
        man["audio"]["sfx"][key] = "audio/sfx/" + key + ".ogg"
        n += 1
    print(f"{n} 연 sounds from ysfx_add")


def ext_sfx(gear, assets, man):
    """외부 CC0 효과음 (docs/ext_assets.md '외부 효과음'): GEAR_DIR/ext_sfx/ext_*.ogg, 이미 잘라 맞춘 것을 그대로 넣는다."""
    sd = os.path.join(gear, "ext_sfx")
    if not os.path.isdir(sd):
        return
    os.makedirs(os.path.join(assets, "audio", "sfx"), exist_ok=True)
    n = 0
    for f in sorted(os.listdir(sd)):
        if f.startswith("ext_") and f.endswith(".ogg"):
            shutil.copy(os.path.join(sd, f), os.path.join(assets, "audio", "sfx", f))
            man["audio"]["sfx"][f[:-4]] = "audio/sfx/" + f
            n += 1
    print(f"{n} 외부 효과음 from ext_sfx")


if __name__ == "__main__":
    main()
