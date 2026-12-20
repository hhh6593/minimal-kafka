#!/usr/bin/env python3
"""세트옷 몬스터 (2026-12-05, 사용자 "스타일룸 세트옷을 보면 여러가지 몬스터 형상이랑 좌우앞뒤 공격 마법 모션 정보를 다 가져올 수 있네"):
원작 스타일룸의 세트옷 가운데 입은 사람을 몬스터로 바꾸는 것(괴수의상·탐험 변신·강철의탐 …)을 넥슨 아바타 서버의 착용 렌더
`https://avatar.baram.nexon.com/Coordi/RenderAvatar/M?pi=<세트옷>&cd=<방향>&mt=<동작>`(332×304 GIF, 발 (167, 231))로 받아
연 유닛 꼴 시트로 만든다 — 어색하게 움직이던 보스·우두머리(정면 그림 하나를 좌우로 뒤집거나 눕히던 것)를 갈아입힌다.

    setform_assets.py probe GEAR_DIR [이름 …]     후보 세트옷의 정면 서기 한 장씩 → GEAR_DIR/ysetform_add/work/probe.png (고르기용)
    setform_assets.py catalog GEAR_DIR            tools/setform_forms.json의 모든 후보 × 4방향 × 동작 1~4·6을 받아, 방향·동작마다
                                                  제 프레임이 따로 있는지 살펴 tools/setform_catalog.json (저장소에 넣는 기록)
    setform_assets.py units GEAR_DIR              tools/setform_forms.json "units"의 몬스터 → GEAR_DIR/ysetform_add/yunit/<id>.webp,
                                                  mon/<id>.png, yunit/index.json (repack_from_apk.py ysetform_add()가 합친다)
    setform_assets.py sheets GEAR_DIR OUT_DIR     만든 유닛의 4방향 × 동작 모아 보기 (OUT_DIR/<id>.png)

방향(cd): 0 뒤 · 1 오른쪽 · 2 앞 · 3 왼쪽. 동작(mt): 1 서기 · 2 걷기 · 3 공격 · 4 마법 · 6 줍기(주저앉음: 쓰러짐으로 씀) — 5·7·8은 감정 표현.
시트 줄: walk/idle/atk/cast × down/up/side(왼쪽) [+ right: 오른쪽이 왼쪽의 거울이 아닐 때만], dead. game.js yunitAnim이 cast 줄(마법)을
보스가 기술을 모으는 동안, atk 줄(공격)을 휘두를 때 쓰고, right 줄이 있으면 뒤집지 않고 그 줄을 쓴다.
크기: 괴수의상 소환수·이계 몬스터와 같은 0.62배(게임 px), 시트도 그 크기(hd 1: 큰 몸 × 4방향 × 동작 넷이라 — 풀린 시트 하나가
이미 있는 가장 큰 유닛 시트(이계의 기계 군주 4.4 M px)와 비슷하게). 한 줄 8칸, 긴 마법은 두 줄로 이어 붙인다.
마법·공격의 효과는 몸 상자 둘레 반(옆)·반(위)·1/4(아래)까지만(보이는 것 = 맞는 것: 맞는 몸은 매니페스트 w·h = 서 있는 몸).
받은 렌더는 GEAR_DIR/ysetform_add/raw/ (저장소 밖), 시트는 무손실 WebP.
"""
import hashlib
import json
import os
import sys
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
COORDI = 'https://avatar.baram.nexon.com/Coordi/RenderAvatar/M'
FOOT = (167, 231)
UNIT_K = 0.62
UNIT_HD = 1
COLS = 8  # 시트 한 줄의 칸: 긴 마법(최대 16장)은 두 줄로 이어짐 (game.js drawYunit: row + f / cols)
DIRS = {'down': 2, 'up': 0, 'side': 3, 'right': 1}
MOTIONS = {'idle': 1, 'walk': 2, 'atk': 3, 'cast': 4, 'dead': 6}
FORMS = os.path.join(HERE, 'setform_forms.json')


def sub(gear, *p):
    d = os.path.join(gear, 'ysetform_add', *p)
    os.makedirs(d, exist_ok=True)
    return d


def get(gear, item, cd, mt):
    """The render's frames (cached under GEAR_DIR/ysetform_add/raw)."""
    path = os.path.join(sub(gear, 'raw'), f'{item.encode("utf-8").hex()}_{cd}_{mt}.gif')
    if not os.path.exists(path):
        q = f'?cd={cd}&mt={mt}&pi=' + urllib.parse.quote(item)
        err = None
        for _ in range(3):
            try:
                data = urllib.request.urlopen(COORDI + q, timeout=40).read()
                break
            except Exception as e:  # noqa: BLE001
                err = e
        else:
            raise err
        open(path + f'.{os.getpid()}', 'wb').write(data)
        os.replace(path + f'.{os.getpid()}', path)  # (two runs at once: never a half-written render)
    im = Image.open(path)
    out, durs = [], []
    for i in range(getattr(im, 'n_frames', 1)):
        im.seek(i)
        out.append(im.convert('RGBA').copy())
        durs.append(im.info.get('duration', 180))
    return out, durs


def bbox_of(ims):
    b = None
    for f in ims:
        bb = f.getchannel('A').getbbox()
        if bb:
            b = bb if b is None else (min(b[0], bb[0]), min(b[1], bb[1]), max(b[2], bb[2]), max(b[3], bb[3]))
    return b


def sig(f):
    return hashlib.md5(f.tobytes()).hexdigest()


def mirror_diff(a, b):
    """How unlike a is to b turned left-right about the feet (0: the same picture), the best of a few pixels' shift."""
    A = np.asarray(a)[..., 3] > 0
    B = np.asarray(b.transpose(Image.FLIP_LEFT_RIGHT))[..., 3] > 0
    best = 1.0
    for s in range(-4, 5):
        Bs = np.roll(B, s, axis=1)
        u = np.logical_or(A, Bs).sum()
        if u:
            best = min(best, np.logical_xor(A, Bs).sum() / u)
    return best


def shape_diff(fa, fb):
    A, B = (np.asarray(f)[..., 3] > 0 for f in (fa, fb))
    u = np.logical_or(A, B).sum()
    return np.logical_xor(A, B).sum() / u if u else 0.0


# ---------------------------------------------------------------- probe
def probe(gear, *names):
    forms = json.load(open(FORMS, encoding='utf-8'))
    names = list(names) or forms['candidates']
    tiles = []
    for n in names:
        try:
            fr, _ = get(gear, n, 2, 1)
        except Exception as e:  # noqa: BLE001
            print(n, 'failed', e)
            continue
        f = fr[0]
        bb = f.getchannel('A').getbbox() or (0, 0, 1, 1)
        tiles.append((n, f.crop((max(0, bb[0] - 4), max(0, bb[1] - 4), bb[2] + 4, bb[3] + 4)), bb[3] - bb[1]))
    cw = max(t[1].width for t in tiles)
    ch = max(t[1].height for t in tiles) + 14
    cols = 10
    out = Image.new('RGBA', (cols * cw, ((len(tiles) + cols - 1) // cols) * ch), (70, 80, 70, 255))
    d = ImageDraw.Draw(out)
    for i, (n, t, h) in enumerate(tiles):
        x, y = (i % cols) * cw, (i // cols) * ch
        out.alpha_composite(t, (x + (cw - t.width) // 2, y + ch - 14 - t.height))
        d.text((x + 2, y + ch - 12), f'{i}:{h}', fill=(255, 255, 255))
    p = os.path.join(sub(gear, 'work'), 'probe.png')
    out.save(p)
    print(p, out.size)
    for i, (n, _, h) in enumerate(tiles):
        print(i, n, h)


# ---------------------------------------------------------------- catalog
def look(gear, item):
    """Which directions and motions draw their own frames."""
    R = {}
    for dn, cd in DIRS.items():
        for mn, mt in MOTIONS.items():
            R[(dn, mn)] = get(gear, item, cd, mt)[0]
    idle_d = R[('down', 'idle')]
    body = bbox_of(idle_d)
    rec = {'h': body[3] - body[1], 'w': body[2] - body[0], 'motions': {}, 'dirs': {}}
    for mn in MOTIONS:
        fr = R[('down', mn)]
        uniq = len({sig(f) for f in fr})
        own = mn == 'idle' or min(shape_diff(f, idle_d[0]) for f in fr[:1]) > 0 or any(shape_diff(f, idle_d[0]) > 0.04 for f in fr)
        rec['motions'][mn] = {'frames': len(fr), 'distinct': uniq, 'own': bool(own)}
    # up: its own back (not the front again); side: its own; right: a mirror of left or its own
    rec['dirs']['up'] = round(float(shape_diff(R[('up', 'idle')][0], idle_d[0])) + float(np.mean(np.abs(
        np.asarray(R[('up', 'idle')][0], np.int16) - np.asarray(idle_d[0], np.int16)))) / 1, 3)
    rec['dirs']['side'] = round(float(shape_diff(R[('side', 'idle')][0], idle_d[0])), 3)
    rec['dirs']['right_vs_left'] = round(float(np.mean([mirror_diff(R[('right', mn)][0], R[('side', mn)][0]) for mn in ('idle', 'walk', 'atk', 'cast')])), 3)
    rec['dirs']['back_same_as_front'] = all(sig(a) == sig(b) for a, b in zip(R[('up', 'idle')], idle_d))
    # how far the magic and attack reach out of the standing body (effects)
    for mn in ('atk', 'cast'):
        bb = bbox_of(R[('down', mn)] + R[('side', mn)])
        rec['motions'][mn]['reach'] = [body[0] - bb[0], body[1] - bb[1], bb[2] - body[2], bb[3] - body[3]]
    return rec


def catalog(gear):
    forms = json.load(open(FORMS, encoding='utf-8'))
    out = {}
    import concurrent.futures as cf

    def one(n):
        try:
            return n, look(gear, n)
        except Exception as e:  # noqa: BLE001
            return n, {'error': str(e)}
    with cf.ThreadPoolExecutor(6) as ex:
        for n, rec in ex.map(one, forms['forms']):
            out[n] = rec
            print(n, json.dumps(rec, ensure_ascii=False))
    json.dump(out, open(os.path.join(HERE, 'setform_catalog.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


# ---------------------------------------------------------------- units
def shrink(im, k):
    """알파를 미리 곱해 박스로 줄이고 가장자리는 0/255 (city_assets.shrink와 같은 규칙)."""
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3:4] / 255.0
    pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    ch = [np.asarray(Image.fromarray(pm[..., c]).resize((w, h), Image.BOX)) for c in range(4)]
    r = np.stack(ch, -1)
    A_ = r[..., 3:4]
    rgb = np.where(A_ > 0, r[..., :3] / np.maximum(A_, 1e-3) * 255.0, 0)
    alpha = np.where(A_[..., 0] >= 110, 255, 0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), alpha[..., None]], -1).astype(np.uint8), 'RGBA')


def pick(fr, durs, n, keep=None, run=False):
    """At most n of the frames, evenly over the motion (keep: their indexes, chosen by eye; run: the first n as they come — a long
    magic's gathering and first burst at its own pace, game.js loops its second half while the cast holds); with each its ms."""
    if run and keep is None and len(fr) > n:
        return fr[:n], max(60, round(sum(durs[:n]) / n))
    idx = keep if keep is not None else (list(range(len(fr))) if len(fr) <= n else [round(i * (len(fr) - 1) / (n - 1)) for i in range(n)])
    total = sum(durs)
    return [fr[i] for i in idx], max(60, round(total / len(idx)))


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


def edge_fade(w, h, band=0.14):
    """A keep-mask for a cell: 1 inside, thinning out in an ordered dither over the outer band (the alpha stays 0/255)."""
    yy, xx = np.mgrid[0:h, 0:w]
    bx, by = max(2, w * band), max(2, h * band)
    k = np.minimum.reduce([xx / bx, (w - 1 - xx) / bx, yy / by, (h - 1 - yy) / by, np.ones((h, w))])
    k = np.clip(k, 0, 1)
    return k > BAYER[yy % 4, xx % 4]


def faded(cell, keep):
    """A magic's or a swing's effect cut by the cell's box: thinned out toward the box's edge instead of a straight cut."""
    a = np.asarray(cell).copy()
    a[..., 3] = np.where(keep, a[..., 3], 0)
    return Image.fromarray(a, 'RGBA')


def units(gear, *only):
    forms = json.load(open(FORMS, encoding='utf-8'))
    out, mon = sub(gear, 'yunit'), sub(gear, 'mon')
    ip = os.path.join(out, 'index.json')
    idx = json.load(open(ip, encoding='utf-8')) if os.path.isfile(ip) and only else {}
    for uid, U in forms['units'].items():
        if only and uid not in only:
            continue
        item, k = U['item'], UNIT_K * U.get('k', 1)
        dirs = ['down', 'up', 'side'] + (['right'] if U.get('right') else [])
        rows, ms = {}, {}
        for dn in dirs:
            for mn in ('walk', 'idle', 'atk', 'cast'):
                fr, durs = get(gear, item, DIRS[dn], MOTIONS[mn])
                keep = (U.get('frames') or {}).get(mn)
                sel, m = pick(fr, durs, {'walk': 8, 'idle': 6, 'atk': 8, 'cast': 16}[mn], keep, run=mn == 'cast')
                rows[f'{mn}_{dn}'] = sel
                ms[f'{mn}_{dn}'] = round(m * U.get('ms', {}).get(mn, 1))
        fr, durs = get(gear, item, 2, MOTIONS['dead'])
        rows['dead'] = fr[-2:] if len(fr) > 1 else fr
        ms['dead'] = 220
        lo = {kk: [shrink(f, k) for f in v] for kk, v in rows.items()}
        H_ = U.get('hd', UNIT_HD)
        hi = {kk: [shrink(f, k * H_) for f in v] for kk, v in rows.items()} if H_ != 1 else lo
        body = bbox_of(lo['idle_down'] + lo['idle_side'] + lo['idle_up'] + lo['walk_down'] + lo['walk_side'] + lo['walk_up'])
        allb = bbox_of([f for v in lo.values() for f in v])
        bw, bh = body[2] - body[0], body[3] - body[1]
        # (효과는 옆으로 몸 폭의 반, 위로 몸 키의 0.35, 아래로 0.2까지: 마법의 큰 폭발도 몸 둘레에서 끊김)
        lim = (body[0] - bw // 2, body[1] - round(bh * 0.35), body[2] + bw // 2, body[3] + round(bh * 0.2))
        x0, y0 = max(allb[0], lim[0], 0), max(allb[1], lim[1], 0)
        x1, y1 = min(allb[2], lim[2]) + 1, min(allb[3], lim[3]) + 1
        # (칸·자르는 자리는 4의 배수: hd 1.25배 시트의 칸이 온 px)
        x0, y0 = x0 - x0 % 4, y0 - y0 % 4
        x1 += -(x1 - x0) % 4
        y1 += -(y1 - y0) % 4
        cw, ch = x1 - x0, y1 - y0
        fx, fy = round(FOOT[0] * k) - x0, round(FOOT[1] * k) - y0
        cols = min(COLS, max(len(v) for v in lo.values()))
        nrow = sum((len(v) + cols - 1) // cols for v in lo.values())
        sheet = Image.new('RGBA', (int(cols * cw * H_), int(nrow * ch * H_)))
        anims, r = {}, 0
        fade = edge_fade(int(cw * H_), int(ch * H_))
        # (the standing body itself never thinned: wings to the cell's edge stay whole as they swing)
        bx0, by0, bx1, by1 = (int((v - o) * H_) for v, o in zip(body, (x0, y0, x0, y0)))
        fade[max(0, by0):max(0, by1), max(0, bx0):max(0, bx1)] = True
        for an, fr in hi.items():
            for c, f in enumerate(fr):
                cell = f.crop((int(x0 * H_), int(y0 * H_), int(x0 * H_) + int(cw * H_), int(y0 * H_) + int(ch * H_)))
                if an.startswith(('atk', 'cast')):
                    cell = faded(cell, fade)
                sheet.paste(cell, (int((c % cols) * cw * H_), int((r + c // cols) * ch * H_)))
            anims[an] = {'row': r, 'n': len(fr), 'ms': ms[an]}
            r += (len(fr) + cols - 1) // cols
        anims['idle_down']['ms'] = max(anims['idle_down']['ms'], 160)
        sheet.save(os.path.join(out, uid + '.webp'), 'WEBP', lossless=True, method=6)
        st = lo['idle_down'][0]
        sb = st.getbbox()
        hp = hi['idle_down'][0]
        hp.crop(hp.getbbox()).save(os.path.join(mon, uid + '.png'), optimize=True)
        # body_h: the standing body's height above the feet (game px) — game.js sizes a raid boss by it, not by the cell's room for the magic
        idx[uid] = {'cell': [cw, ch], 'foot': [fx, fy], 'anims': anims, 'cols': cols, 'name': U['name'], 'ext': 'webp', 'hd': H_,
                    'foot_w': max(10, bw // 2), 'w': sb[2] - sb[0], 'h': sb[3] - sb[1], 'body_h': fy + y0 - body[1], 'item': item,
                    'px': sheet.width * sheet.height}
        print(uid, U['name'], item, 'cell', cw, ch, 'body', sb[2] - sb[0], sb[3] - sb[1], 'sheet', sheet.size,
              os.path.getsize(os.path.join(out, uid + '.webp')) // 1024, 'KB')
    json.dump(idx, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def sheets(gear, outdir):
    """Each unit's rows, a frame a column, at game size × 2: the 4 ways × idle/walk/atk/cast (contact sheet)."""
    os.makedirs(outdir, exist_ok=True)
    d = os.path.join(gear, 'ysetform_add', 'yunit')
    idx = json.load(open(os.path.join(d, 'index.json'), encoding='utf-8'))
    for uid, u in idx.items():
        im = Image.open(os.path.join(d, uid + '.webp'))
        cw, ch = [round(v * u['hd']) for v in u['cell']]
        names = [a for a in u['anims']]
        cols = max(a['n'] for a in u['anims'].values())
        K = 1.5 / u['hd']
        tw, th = round(cw * K), round(ch * K)
        out = Image.new('RGBA', (90 + cols * tw, len(names) * th), (64, 72, 64, 255))
        dr = ImageDraw.Draw(out)
        for r, an in enumerate(names):
            a = u['anims'][an]
            dr.text((2, r * th + 2), f'{an} {a["n"]}f {a["ms"]}ms', fill=(255, 255, 255))
            for c in range(a['n']):
                X, Y = (c % u['cols']) * cw, (a['row'] + c // u['cols']) * ch
                cell = im.crop((X, Y, X + cw, Y + ch)).resize((tw, th), Image.NEAREST)
                out.alpha_composite(cell, (90 + c * tw, r * th))
        out.save(os.path.join(outdir, uid + '.png'))
        print(os.path.join(outdir, uid + '.png'), out.size)


if __name__ == '__main__':
    cmd, gear = sys.argv[1], sys.argv[2]
    {'probe': probe, 'catalog': catalog, 'units': units, 'sheets': sheets}[cmd](gear, *sys.argv[3:])
