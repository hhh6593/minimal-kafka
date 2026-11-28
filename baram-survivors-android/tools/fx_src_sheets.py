#!/usr/bin/env python3
"""The user-approved effect sheets (2026-11-28, "신규 장비 격": sprite sheets on black — effects, not illustrations) cut into
the game's fx sheets for the new gear's 격.

    fx_src_sheets.py SRC_DIR GEAR_DIR        (SRC_DIR: the JPGs; out: GEAR_DIR/yfx_src/<id>.png + index.json)

Each JPG is a grid of ~147 px cells on black. Black is made transparent as 연's added (lighter) 격 sheets were
(tools/yeon_gyeok_hd.py): alpha = the brightest channel, the colour divided back out of it, and the JPG's noise near
black (max channel under NOISE) cut to nothing. Cells left nearly empty at the end of a clip are dropped. The frames
go into a grid of COLS cells (no sheet wider than 2048 px) with each frame's drawn box (bb, as tools/fx_trim.py), drawn
centred (no pivot) by game.js drawFx / fxBlit (cols).

Sheets (id: file, columns, rows, frames, ms a frame):
  gx_star   star_violet.jpg    5 x 6  -> 환영류 (은성·금성뇌)
  gx_arcs   arcs_violet.jpg    5 x 6  -> 환영류의 베기 호 (줄마다 다른 호 다섯 프레임: gx_arc0..5 = f0 + 5)
  gx_fire   fire_burst.jpg     5 x 5  -> 천마류 (천육·천사)
  gx_ring   ring_cyanpink.jpg  5 x 6  (22 frames) -> 용무기 백의 원
  gx_atom   atom_blue.jpg      5 x 2  -> 우주레이저건
Gun sheets (2026-11-28 총기류 격, user-approved too; numpy/scipy cut them by their pieces, not a grid):
  gx_muzzle  gun_muzzle.jpg      five rows of muzzle flash -> smoke (dark ground: alpha from brightness, the brown smoke
                                 kept solid) -> gx_muz0..4, pivot at the muzzle end, the flash pointing right
  gx_ret     gun_crosshair.jpg   5 x 5 red reticles on purple (alpha from red over the purple) -> gx_ret0..24 (one frame)
  gx_holes   gun_bullethole.jpg  the bullet holes on white (page border cropped; alpha from darkness), one a frame,
                                 smallest first, each fitted to an 80 px cell (none blown up) -> gx_hole0..N-1
Assets stay out of git (GEAR_DIR); tools/repack_from_apk.py yfx_src_add() puts them in the build.
"""
import json
import os
import sys

from PIL import Image

NOISE = 14
COLS = 10
SHEETS = {
    "gx_star": ("star_violet.jpg", 5, 6, 30, 45),
    "gx_arcs": ("arcs_violet.jpg", 5, 6, 30, 50),
    "gx_fire": ("fire_burst.jpg", 5, 5, 25, 55),
    "gx_ring": ("ring_cyanpink.jpg", 5, 6, 22, 50),
    "gx_atom": ("atom_blue.jpg", 5, 2, 10, 60),
}


def unblack(im):
    """RGB on black -> RGBA: alpha the brightest channel (noise cut), colour un-multiplied."""
    px = im.convert("RGB").load()
    w, h = im.size
    out = Image.new("RGBA", (w, h))
    po = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            m = max(r, g, b)
            if m < NOISE:
                po[x, y] = (0, 0, 0, 0)
                continue
            a = min(255, round((m - NOISE) * 255 / (255 - NOISE)))
            po[x, y] = (min(255, r * 255 // m), min(255, g * 255 // m), min(255, b * 255 // m), a)
    return out


def _pack(cells, cw, ch, cols=COLS):
    """Cells (RGBA, cw x ch) into a grid sheet with each frame's drawn box (bb)."""
    n = len(cells)
    gc = min(cols, n)
    sheet = Image.new("RGBA", (gc * cw, ((n + gc - 1) // gc) * ch))
    bb = []
    for i, cell in enumerate(cells):
        sheet.paste(cell, ((i % gc) * cw, (i // gc) * ch))
        box = cell.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        bb += [box[0], box[1], box[2] - box[0], box[3] - box[1]] if box else [0, 0, 0, 0]
    return sheet, gc, bb


def _rgba(rgb, alpha):
    import numpy as np
    a = np.clip(alpha, 0, 255).astype("uint8")
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255).astype("uint8"), a]), "RGBA")


def gun_sheets(src, out, index):
    import numpy as np
    from scipy import ndimage
    # muzzle flashes: dark ground (12~14) -> alpha from the brightest channel, steep (the smoke stays solid)
    rgb = np.asarray(Image.open(os.path.join(src, "gun_muzzle.jpg")).convert("RGB")).astype("float32")
    alpha = (rgb.max(2) - 24) * (255 / 60)
    alpha[rgb.max(2) < 30] = 0  # (the JPG's specks on the dark)
    im = _rgba(rgb, alpha)
    mask = rgb.max(2) > 45
    bands, nb = ndimage.label(ndimage.binary_dilation(mask.any(1), iterations=2))
    frames, clips = [], []
    for b in range(1, nb + 1):
        ys = np.where(bands == b)[0]
        y0, y1 = int(ys[0]), int(ys[-1]) + 1
        if y1 - y0 < 30:
            continue
        segs, ns = ndimage.label(ndimage.binary_dilation(mask[y0:y1].any(0), iterations=2))
        row = []
        for k in range(1, ns + 1):
            xs = np.where(segs == k)[0]
            if xs[-1] - xs[0] > 12:
                row.append((int(xs[0]), int(xs[-1]) + 1))
        # the muzzle's line: the brightest row of the first frame (the flash)
        x0, x1 = row[0]
        fy = int((rgb[y0:y1, x0:x1].sum(2) * mask[y0:y1, x0:x1]).sum(1).argmax())
        clips.append((len(frames), len(row), fy))
        for x0, x1 in row:
            frames.append((im.crop((x0, y0, x1, y1)), fy))
    cw = max(f.width for f, _ in frames)
    ch = 2 * max(max(fy, f.height - fy) for f, fy in frames)
    cells = []
    for f, fy in frames:
        c = Image.new("RGBA", (cw, ch))
        c.paste(f, (0, ch // 2 - fy))
        cells.append(c)
    sheet, gc, bb = _pack(cells, cw, ch)
    sheet.save(os.path.join(out, "gx_muzzle.png"), optimize=True)
    index["gx_muzzle"] = {"w": cw, "h": ch, "n": len(cells), "durs": [60] * len(cells), "add": False, "cls": "gx", "k": 1.0, "cols": gc, "bb": bb}
    for r, (f0, n, fy) in enumerate(clips):
        # (the flash fast, the smoke slower; pivot: the muzzle end, the flash pointing right)
        index[f"gx_muz{r}"] = {"src": "gx_muzzle", "f0": f0, "w": cw, "h": ch, "n": n, "durs": [35, 45] + [70] * (n - 2),
                               "add": False, "cls": "gx", "k": 1.0, "ax": 4, "ay": ch // 2}
    print("gx_muzzle", [c[1] for c in clips], "frames", sheet.size)
    # reticles: red on purple (36,23,40) -> alpha from red over green (the purple has both low)
    rgb = np.asarray(Image.open(os.path.join(src, "gun_crosshair.jpg")).convert("RGB")).astype("float32")
    alpha = (rgb[..., 0] - rgb[..., 1] - 40) * (255 / 110)
    col = np.zeros_like(rgb)
    col[..., 0], col[..., 1], col[..., 2] = 255, 40, 70
    im = _rgba(col, alpha)
    c = im.width // 5
    cells = [im.crop(((i % 5) * c, (i // 5) * c, (i % 5 + 1) * c, (i // 5 + 1) * c)) for i in range(25)]
    sheet, gc, bb = _pack(cells, c, c, 5)
    sheet.save(os.path.join(out, "gx_ret.png"), optimize=True)
    index["gx_ret"] = {"w": c, "h": c, "n": 25, "durs": [100] * 25, "add": False, "cls": "gx", "k": 1.0, "cols": gc, "bb": bb}
    for i in range(25):
        index[f"gx_ret{i}"] = {"src": "gx_ret", "f0": i, "w": c, "h": c, "n": 1, "durs": [100], "add": False, "cls": "gx", "k": 1.0}
    print("gx_ret 25", sheet.size)
    # bullet holes: the page's grey border off, white -> clear (alpha from darkness)
    lum = np.asarray(Image.open(os.path.join(src, "gun_bullethole.jpg")).convert("L")).astype("float32")[96:1104, 6:-6]
    alpha = (232 - lum) * (255 / 150)
    lab, nl = ndimage.label(ndimage.binary_dilation(alpha > 60, iterations=5))
    holes = []
    for k, sl in enumerate(ndimage.find_objects(lab), 1):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        a = alpha[sl] * (lab[sl] == k)
        # (a hole: a dark core and big enough — not a splash's speck)
        if max(w, h) < 28 or lum[sl][lab[sl] == k].min() > 50:
            continue
        v = lum[sl] * 0.55  # (darker on the game's ground)
        holes.append((max(w, h), _rgba(np.dstack([v, v, v]), a)))
    holes.sort(key=lambda x: x[0])
    cs = 80
    cells = []
    for d, hi in holes:
        z = min(1.0, cs / d)  # (each fitted to the cell, never blown up)
        hi = hi.resize((max(1, round(hi.width * z)), max(1, round(hi.height * z))), Image.LANCZOS)
        c = Image.new("RGBA", (cs, cs))
        c.paste(hi, ((cs - hi.width) // 2, (cs - hi.height) // 2))
        cells.append(c)
    sheet, gc, bb = _pack(cells, cs, cs)
    sheet.save(os.path.join(out, "gx_holes.png"), optimize=True)
    index["gx_holes"] = {"w": cs, "h": cs, "n": len(cells), "durs": [100] * len(cells), "add": False, "cls": "gx", "k": 1.0, "cols": gc, "bb": bb}
    for i in range(len(cells)):
        index[f"gx_hole{i}"] = {"src": "gx_holes", "f0": i, "w": cs, "h": cs, "n": 1, "durs": [100], "add": False, "cls": "gx", "k": 1.0}
    print("gx_holes", len(cells), sheet.size)


def main():
    src, gear = sys.argv[1], sys.argv[2]
    out = os.path.join(gear, "yfx_src")
    os.makedirs(out, exist_ok=True)
    index = {}
    for fid, (fn, cols, rows, n, ms) in SHEETS.items():
        im = unblack(Image.open(os.path.join(src, fn)))
        cw, ch = im.width / cols, im.height / rows
        c = round(min(cw, ch))
        cells = []
        for i in range(n):
            x0, y0 = round((i % cols) * cw), round((i // cols) * ch)
            cells.append(im.crop((x0, y0, x0 + c, y0 + c)))
        # the clip's empty tail (a few stray pixels) off
        while len(cells) > 1 and sum(cells[-1].getchannel("A").histogram()[41:]) < 30:
            cells.pop()
        n = len(cells)
        gc = min(COLS, n)
        sheet = Image.new("RGBA", (gc * c, ((n + gc - 1) // gc) * c))
        bb = []
        for i, cell in enumerate(cells):
            sheet.paste(cell, ((i % gc) * c, (i // gc) * c))
            box = cell.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
            bb += [box[0], box[1], box[2] - box[0], box[3] - box[1]] if box else [0, 0, 0, 0]
        sheet.save(os.path.join(out, fid + ".png"), optimize=True)
        index[fid] = {"w": c, "h": c, "n": n, "durs": [ms] * n, "add": False, "cls": "gx", "k": 1.0, "cols": gc, "bb": bb}
        print(fid, fn, n, "frames", sheet.size)
    # the six arcs, each a clip of its own on the one sheet (game.js fxBlit: src, f0)
    a = index["gx_arcs"]
    for r in range(6):
        index[f"gx_arc{r}"] = {"src": "gx_arcs", "f0": r * 5, "w": a["w"], "h": a["h"], "n": 5, "durs": [a["durs"][0]] * 5, "add": False, "cls": "gx", "k": 1.0}
    if os.path.isfile(os.path.join(src, "gun_muzzle.jpg")):
        gun_sheets(src, out, index)
    json.dump(index, open(os.path.join(out, "index.json"), "w", encoding="utf-8"), ensure_ascii=False)


if __name__ == "__main__":
    main()
