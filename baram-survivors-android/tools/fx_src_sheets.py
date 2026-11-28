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
    json.dump(index, open(os.path.join(out, "index.json"), "w", encoding="utf-8"), ensure_ascii=False)


if __name__ == "__main__":
    main()
