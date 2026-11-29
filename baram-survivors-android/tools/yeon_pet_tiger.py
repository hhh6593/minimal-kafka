#!/usr/bin/env python3
"""백호환령부's tiger walking: 연's own white tiger's walk and idle, in three directions.

    yeon_pet_tiger.py UNITS_BUNDLE OUT_DIR [OLD_SHEET_PNG_OR_WEBP OLD_W]

UNITS_BUNDLE: Units.unity3d from 연's resources, un-XORed (tools/yeon_dexor.py).

The pet's first sheet (fx g_pet_baekho) is 사신수 백호's only clip, Sinsu_Roar (Units Sinsu_WhiteTiger: its
Walk/Idle are Monster_0001's placeholders), so it walked on four prowl frames and turned by a mirror.
연's 백호수호령 (Units_siege 141051, prefab Monster_141051, 백호성 공성전) is the same white tiger in the same
art and has the monster set: Walk_Side/Down/Up (7 frames, 0.5 s) and Idle_Side/Down/Up (7, 1.0 s). Those six
clips are drawn here, the feet (the sprite's own pivot) at one point of every cell, a clip a row of 7.

Output: OUT_DIR/g_pet_baekho_walk.png and OUT_DIR/index.json, an fx entry (as tools/fx_src_sheets.py's):
    {"g_pet_baekho_walk": {"w", "h", "n", "cols", "durs", "ax", "ay", "k", "add", "cls", "rows": {clip: row}}}
"k" sizes it to the old sheet's side tiger (the prowl frame's area) when OLD_SHEET is given,
so the walking tiger and the leaping/roaring one (still g_pet_baekho) are one beast.
tools/repack_from_apk.py takes OUT_DIR as GEAR_DIR/ypet_add.
"""
import json
import os
import sys

import UnityPy
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yeon_units as U  # noqa: E402

PREFAB = 'Monster_141051'
ROWS = ['walk_side', 'walk_down', 'walk_up', 'idle_side', 'idle_down', 'idle_up']


def animator(go):
    for c in go.m_Components:
        if c.type.name == 'Animator':
            return c.read()
        if c.type.name in ('Transform', 'RectTransform'):
            for ch in c.read().m_Children:
                a = animator(ch.read().m_GameObject.read())
                if a:
                    return a
    return None


def main():
    bundle, out = sys.argv[1:3]
    os.makedirs(out, exist_ok=True)
    env = UnityPy.load(bundle)
    go = next(o.read() for o in env.objects if o.type.name == 'GameObject' and o.peek_name() == PREFAB)
    chosen = U.pick(U.controller_clips(animator(go)), PREFAB)
    rows = []
    for key in ROWS:
        sprites, ms = U.frames_of(chosen[key])
        pics = []
        for s in sprites:
            im = s.image.convert('RGBA')
            r = s.m_Rect
            pics.append((im, s.m_Pivot.x * r.width, (1 - s.m_Pivot.y) * r.height))
        rows.append((key, pics, ms))
    box = lambda im: im.getbbox() or (0, 0, 0, 0)  # noqa: E731
    x0 = min(-px + box(im)[0] for _, ps, _ in rows for im, px, _ in ps)
    y0 = min(-py + box(im)[1] for _, ps, _ in rows for im, _, py in ps)
    x1 = max(-px + box(im)[2] for _, ps, _ in rows for im, px, _ in ps)
    y1 = max(-py + box(im)[3] for _, ps, _ in rows for im, _, py in ps)
    ax, ay = int(round(-x0)), int(round(-y0))
    cw, ch = int(round(x1 - x0)) + 1, int(round(y1 - y0)) + 1
    cols = max(len(ps) for _, ps, _ in rows)
    sheet = Image.new('RGBA', (cw * cols, ch * len(rows)))
    durs, meta = [], {}
    for ri, (key, ps, ms) in enumerate(rows):
        for ci in range(cols):
            if ci < len(ps):
                im, px, py = ps[ci]
                sheet.alpha_composite(im, (ci * cw + int(round(ax - px)), ri * ch + int(round(ay - py))))
            durs.append(ms)
        meta[key] = ri
    # Sized to the old sheet's prowl (the side tiger) by area: the geometric mean of the length and height ratios
    # (the old one crouches, tail up, so by length alone the new long-tailed one came out slight, by height too big).
    side_w = max(box(im)[2] - box(im)[0] for im, _, _ in rows[0][1])
    side_h = max(box(im)[3] - box(im)[1] for im, _, _ in rows[0][1])
    k = 1.0
    if len(sys.argv) > 4:
        old = Image.open(sys.argv[3]).convert('RGBA')
        ow = int(sys.argv[4])
        prowl = [old.crop((i * ow, 0, (i + 1) * ow, old.height)) for i in range(4)]
        old_w = max(box(p)[2] - box(p)[0] for p in prowl)
        old_h = max(box(p)[3] - box(p)[1] for p in prowl)
        k = round(((old_w / side_w) * (old_h / side_h)) ** 0.5, 3)
    sheet.save(os.path.join(out, 'g_pet_baekho_walk.png'), optimize=True)
    idx = {'g_pet_baekho_walk': {'w': cw, 'h': ch, 'n': cols * len(rows), 'cols': cols, 'durs': durs,
                                 'add': False, 'cls': 'yeon', 'k': k, 'ax': ax, 'ay': ay, 'rows': meta}}
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w'), ensure_ascii=False)
    print('cell', cw, ch, 'foot', ax, ay, 'side body', side_w, 'k', k, {key: (len(ps), ms) for key, ps, ms in rows})


if __name__ == '__main__':
    main()
