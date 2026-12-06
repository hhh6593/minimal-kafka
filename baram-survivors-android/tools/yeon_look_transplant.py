#!/usr/bin/env python3
"""A weapon look that 연 draws on one class only (환영두로의 영섬 802555: the 마도사's), laid on every class's hero.

    yeon_look_transplant.py WWW OUT_DIR [ID [SRC_CLS]]

WWW: a built www (assets/manifest.json, assets/ycostume/index.json, assets/yhero2/...). OUT_DIR: an add-group in the
ycostume_add format (index.json {items, layers}, s/<sheets>, icons/<id>.png), merged by tools/repack_from_apk.py
(COSTUME_ADDS). ID default 802555, SRC_CLS default magus.

연's own pixels only, never redrawn or scaled: the look's sheets (weapon and wback: the main hand's part and the other
hand's) were drawn by tools/yeon_costume.py in the clips of the warrior's rig, the rig the 마도사 shares.
  - The classes on that rig (the same clips: anims of the same names, rows and lengths; 전사·도적·주술사·도사·마도사·
    천인·도깨비·차사) hold it in the very same hand in every frame: they get the same sheets, as yeon_costume.py
    COSTUME_ALL_CLASSES=1 gives a 공용 무기 look.
  - A class on a rig of its own (궁사, 무사, 격투가): frame f of its anim takes the rig's frame of the same anim at the
    same share of its length (as tools/yeon_costume_lend.py), moved whole so that the warrior's hand in that frame
    lands on this class's hand (tools/sinsu_worn.py class_poses: where the class's own weapon layers meet, frame by
    frame, with sinsu_worn.json's _pose corrections). So the look swings with the class's own strike and walk, in
    its own hand. A frame where the class holds nothing (no hand found: a cast) takes its anim's nearest frame's
    hand, else the same direction's stand. The side letters (in front of the body or behind) are the rig frame's.
"""
import json
import math
import os
import shutil
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sinsu_worn as SW  # noqa: E402

RIG = 'warrior'  # the rig the look's sheets were drawn in (their files end in _warrior)


def figure_height(h2, H):
    """Feet to the top of the head, standing facing down (as sinsu_worn.py measures it)."""
    import numpy as np
    cw, ch = H['cell']
    fx, fy = H['foot']
    ia = H['anims']['idle_down']
    top = None
    for meta in [H['layers']['body']['base'], H['layers'].get('head', {}).get('base')]:
        if not meta:
            continue
        im = np.asarray(Image.open(os.path.join(h2, meta['file'])).convert('RGBA'))
        mcw, mch = meta.get('cell', [cw, ch])
        mfy = meta.get('foot', [fx, fy])[1]
        bb = SW.bbox(im[ia['row'] * mch:(ia['row'] + 1) * mch, 0:mcw][..., 3] > 30)
        if bb:
            t = bb[1] - mfy
            top = t if top is None else min(top, t)
    return -top


def body_boxes(h2, H):
    """The body's drawn box from the feet in every frame: the rig's clips, as the pictures show them."""
    import numpy as np
    m = H['layers']['body']['base']
    cw, ch = m.get('cell', H['cell'])
    fx, fy = m.get('foot', H['foot'])
    cols = m.get('cols', 10 ** 9)
    im = np.asarray(Image.open(os.path.join(h2, m['file'])).convert('RGBA'))[..., 3] > 100
    out = {}
    for name, a in H['anims'].items():
        for f in range(a['n']):
            r0, c0 = (a['row'] + f // cols) * ch, (f % cols) * cw
            bb = SW.bbox(im[r0:r0 + ch, c0:c0 + cw])
            out[(name, f)] = bb and (bb[0] - fx, bb[1] - fy, bb[2] - fx, bb[3] - fy)
    return out


def same_rig(h2, A, B):
    """The same clips (the anims' names, rows and lengths) and the same body in every frame (within a pixel: the
    무사 has the warrior's rows but its own spear clips)."""
    if {k: (a['row'], a['n']) for k, a in A['anims'].items()} != {k: (a['row'], a['n']) for k, a in B['anims'].items()}:
        return False
    ba, bb = body_boxes(h2, A), body_boxes(h2, B)
    return all((ba[k] is None) == (bb[k] is None) and (ba[k] is None or max(abs(x - y) for x, y in zip(ba[k], bb[k])) <= 1) for k in ba)


def arm_ends(h2, H, side_of):
    """{(row, f): (gx, gy)} from the feet: the end of 연's arm (the body's skin farthest from the chest) on the side the
    look's main part is held on in that frame (side_of[(anim, f)]: -1 left on the screen, 1 right). The same measure on
    the rig and on the class, so its error is the same on both and the move between them is the arm's own."""
    import numpy as np
    height = figure_height(h2, H)
    body = H['layers']['body']['base']
    yy = np.mgrid[0:SW.PH, 0:SW.PW][0]
    out = {}
    for name, a in H['anims'].items():
        for f in range(a['n']):
            sd = side_of.get((name, f))
            if not sd:
                continue
            b = SW.layer_cell(h2, H, body, a['row'], f)
            sk = SW.skin_yeon(b) & (b[..., 3] > 100) & (yy > SW.POY - 0.68 * height)
            ys, xs = np.nonzero(sk)
            if len(xs) < 3:
                continue
            m = np.sign(xs - SW.POX) == sd
            if m.sum() >= 3:
                xs, ys = xs[m], ys[m]
            dd = np.hypot(xs - SW.POX, ys - (SW.POY - 0.45 * height))
            far = dd >= np.quantile(dd, 0.8)
            out[(a['row'], f)] = (float(xs[far].mean()) - SW.POX, float(ys[far].mean()) - SW.POY)
    return out


def hands(h2, H, fix):
    """{(row, f): (gx, gy)} from the feet: the class's hand in each frame it holds a weapon in."""
    poses, _ = SW.class_poses(h2, H, figure_height(h2, H), fix)
    return {k: (p['gx'], p['gy']) for k, p in poses.items()}


def hand_at(hd, H, name, f):
    """The hand in frame f of anim name, else its anim's nearest frame's, else the same direction's stand."""
    a = H['anims'][name]
    if (a['row'], f) in hd:
        return hd[(a['row'], f)]
    near = sorted((abs(g - f), g) for g in range(a['n']) if (a['row'], g) in hd)
    if near:
        return hd[(a['row'], near[0][1])]
    d = name.split('_')[-1]
    for alt in (f'idle_{d}', f'walk_{d}'):
        b = H['anims'].get(alt)
        if b:
            for g in range(b['n']):
                if (b['row'], g) in hd:
                    return hd[(b['row'], g)]
    return None


def main():
    www, out = sys.argv[1], sys.argv[2]
    iid = sys.argv[3] if len(sys.argv) > 3 else '802555'
    src = sys.argv[4] if len(sys.argv) > 4 else 'magus'
    assets = os.path.join(www, 'assets')
    h2 = os.path.join(assets, 'yhero2')
    man = json.load(open(os.path.join(assets, 'manifest.json'), encoding='utf-8'))
    ci = json.load(open(os.path.join(assets, 'ycostume', 'index.json'), encoding='utf-8'))
    Y = {c: H for c, H in man['yhero2'].items() if isinstance(H, dict) and 'anims' in H}
    fixes = json.load(open(os.path.join(HERE, 'sinsu_worn.json'), encoding='utf-8')).get('_pose', {})

    def meta_of(i):
        f = ci['files'][i]
        m = {'file': f[0], 'cols': f[1], 'cell': f[2:4], 'foot': f[4:6]}
        if len(f) > 6 and f[6]:
            m['side'] = f[6]
        return m
    srcl = {k: meta_of(v['c' + iid]) for k, v in ci['layers'][src].items() if k in ('weapon', 'wback') and 'c' + iid in v}
    if 'weapon' not in srcl:
        sys.exit(f'{src} has no weapon layer c{iid}')
    os.makedirs(os.path.join(out, 's'), exist_ok=True)
    os.makedirs(os.path.join(out, 'icons'), exist_ok=True)
    ip = os.path.join(out, 'index.json')
    ad = json.load(open(ip, encoding='utf-8')) if os.path.isfile(ip) else {'items': {}, 'layers': {}}
    it = ci['items'][iid]
    entry = {'kind': it[0], 'name': it[1], 'grade': it[2], 'classes': []}
    if it[3]:
        entry['set'] = it[3]
    ic = os.path.join(assets, 'ycostume', 'i', f'{iid}.png')
    if os.path.isfile(ic):
        shutil.copyfile(ic, os.path.join(out, 'icons', f'{iid}.png'))
        entry['icon'] = f'icons/{iid}.png'
    sheets = {k: Image.open(os.path.join(h2, m['file'])).convert('RGBA') for k, m in srcl.items()}
    rig_hands = None
    report = {}
    for cls, H in Y.items():
        if same_rig(h2, H, Y[RIG]):
            # the rig's own frames: the same sheets (kept under their name; the merge finds them already in the www)
            for k, m in srcl.items():
                fn = 's/' + os.path.basename(m['file'])
                if not os.path.isfile(os.path.join(out, fn)):
                    shutil.copyfile(os.path.join(h2, m['file']), os.path.join(out, fn))
                ad['layers'].setdefault(cls, {}).setdefault(k, {})['c' + iid] = dict(m, file=fn)
            entry['classes'].append(cls)
            report[cls] = 'shared'
            continue
        WA = Y[RIG]['anims']
        if rig_hands is None:
            # the side of the body the look's main part is on, frame by frame (its pixels' middle against the feet)
            m = srcl['weapon']
            cw, ch = m['cell']
            rig_side = {}
            for name, w in WA.items():
                for g in range(w['n']):
                    x, y = (g % m['cols']) * cw, (w['row'] + g // m['cols']) * ch
                    bb = sheets['weapon'].crop((x, y, x + cw, y + ch)).getbbox()
                    if bb:
                        c = (bb[0] + bb[2]) / 2 - m['foot'][0]
                        rig_side[(name, g)] = 1 if c >= 0 else -1
            rig_hands = arm_ends(h2, Y[RIG], rig_side)
        side_t = {}
        for name, a in H['anims'].items():
            w = WA.get(name)
            if not w:
                continue
            for f in range(a['n']):
                g = min(w['n'] - 1, f * w['n'] // a['n'])
                if (name, g) in rig_side:
                    side_t[(name, f)] = rig_side[(name, g)]
        mine = arm_ends(h2, H, side_t)
        nrow = max(a['row'] for a in H['anims'].values()) + 1
        ncol = max(a['n'] for a in H['anims'].values())
        # the moves, frame by frame: (anim, f) -> (rig anim frame g, dx, dy)
        moves = {}
        for name, a in H['anims'].items():
            w = WA.get(name)
            if not w:
                continue
            for f in range(a['n']):
                g = min(w['n'] - 1, f * w['n'] // a['n'])
                p, q = hand_at(rig_hands, Y[RIG], name, g), hand_at(mine, H, name, f)
                d = (round(q[0] - p[0]), round(q[1] - p[1])) if p and q else (0, 0)
                moves[(name, f)] = (w, g, d)
        M = max([1] + [max(abs(dx), abs(dy)) for _, _, (dx, dy) in moves.values()])
        for k, m in srcl.items():
            cw, ch = m['cell']
            scol = m['cols']
            W, Hh = cw + 2 * M, ch + 2 * M
            sheet = Image.new('RGBA', (W * ncol, Hh * nrow))
            side = [''] * nrow
            for name, a in H['anims'].items():
                s = ''
                for f in range(a['n']):
                    if (name, f) not in moves:
                        s += '.'
                        continue
                    w, g, (dx, dy) = moves[(name, f)]
                    x, y = (g % scol) * cw, (w['row'] + g // scol) * ch
                    sheet.alpha_composite(sheets[k].crop((x, y, x + cw, y + ch)), (f * W + M + dx, a['row'] * Hh + M + dy))
                    ss = m['side'][w['row']] if m.get('side') else ''
                    s += ss[g] if g < len(ss) else '.'
                side[a['row']] = s
            fn = f's/{k}_{iid}_ys_{cls}.webp'
            sheet.save(os.path.join(out, fn), 'WEBP', lossless=True, quality=80, method=4)
            meta = {'file': fn, 'cols': ncol, 'cell': [W, Hh], 'foot': [m['foot'][0] + M, m['foot'][1] + M]}
            if m.get('side'):
                meta['side'] = side
            ad['layers'].setdefault(cls, {}).setdefault(k, {})['c' + iid] = meta
        entry['classes'].append(cls)
        report[cls] = {f'{n}:{f}': d for (n, f), (_, _, d) in sorted(moves.items()) if n.startswith(('idle', 'walk', 'atk')) and f == 0}
    ad['items'][iid] = entry
    json.dump(ad, open(ip, 'w', encoding='utf-8'), ensure_ascii=False)
    for cls, r in report.items():
        print(cls, r)


if __name__ == '__main__':
    main()
