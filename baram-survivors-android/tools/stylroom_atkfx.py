#!/usr/bin/env python3
"""스타일룸 무기(사신수 칠지천지환, 사흉수 GM 무기 …)의 공격 모션: 원작이 내려칠 때 그리는 휘두름 자국.

    stylroom_atkfx.py GEAR_DIR ASSETS_DIR OUT_DIR [--pieces=a,b] [--sheet=OUT.png]

(사용자 2026-12-08 "그것도 작업하자": 마법 모션에 이어 공격 모션.) tools/sinsu_worn.py weapon 길은 원작 무기 그림 한 장(canon)을
연 손에 쥐여 칸마다 돌려 그린다: 휘두를 때 원작이 무기와 함께 그리는 큰 자국(불꽃, 핏빛, 검은 초승달 …)은 없다(trail: true인
청룡신검만 빛나는 물결을 두었다). 서라벌·천축·명품의 무기는 원작 렌더를 그대로 써 자국이 이미 있고, 연의 무기는 무기 그림에 자국이 있다.

원작 렌더(GEAR_DIR/sinsu_worn/raw, mt 3 공격: 두 장 — 들어 올림, 내려침)의 내려치는 장에서: 맨몸 렌더와 다른 픽셀(piece_pixels)
가운데 무기 그 자체를 지운다 — 서 있는 그림의 무기(canon)를 각도(6도 간격)·뒤집기마다 겹쳐 보아 가장 많이 겹치는 자리 — 남은 큰
덩이가 자국이다. 연 영웅 키에 맞춰 줄이고(sinsu_worn.build의 k), 몸 위에 그려진 자리가 있으면 몸 앞, 없으면 몸 뒤(위를 볼 때)나 앞.

Output (web/js/spellfx.js 공격 모션과 같은 꼴, tools/yeon_spellfx.py atk): OUT_DIR/sr_<piece>_<cls>.webp(줄: 아래 뒤·앞, 옆 뒤·앞,
위 뒤·앞; 칸: 연 공격 세 장 — 첫 장(들어 올림)은 비고 둘째·셋째에 자국), OUT_DIR/index.json {"items": {...}, "by": {cls: {"weapon":
{"s_<piece>": key}}}}. tools/repack_from_apk.py yatkfx_add가 yeon_spellfx.py atk의 것과 합친다.
"""
import io
import json
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, label, rotate
from scipy.signal import fftconvolve

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sinsu_worn as sw  # noqa: E402

DIRS = ('down', 'side', 'up')
CD = {'down': 2, 'side': 3, 'up': 0}
N, MS = 3, 75          # 연 공격 세 장(0.22초)
SWING_MIN = 200        # 이보다 작으면 자국 없음(무기 지운 찌꺼기, 총의 불꽃 한 점, 활의 화살 조각)
BLOB_MIN = 20


def fit_weapon(mask, tmpl):
    """mask(내려치는 장의 무기+자국) 위에 tmpl(서 있는 무기)을 돌리고 뒤집어 가장 많이 겹치는 자리: 그 자리의 무기 꼴(bool, mask 크기)."""
    best = (0, None)
    mf = mask.astype(np.float32)
    for flip in (False, True):
        t0 = tmpl[:, ::-1] if flip else tmpl
        for ang in range(0, 360, 6):
            r = rotate(t0.astype(np.float32), ang, reshape=True, order=0) > 0.5
            if r.sum() < 10 or r.shape[0] > mask.shape[0] or r.shape[1] > mask.shape[1]:
                continue
            c = fftconvolve(mf, r[::-1, ::-1].astype(np.float32), mode='valid')
            i = int(np.argmax(c))
            v = c.flat[i] / r.sum()
            if v > best[0]:
                y, x = divmod(i, c.shape[1])
                best = (v, (r, y, x))
    if not best[1]:
        return np.zeros_like(mask), 0
    r, y, x = best[1]
    out = np.zeros_like(mask)
    out[y:y + r.shape[0], x:x + r.shape[1]] = r
    return out, best[0]


BODY_MIN = 24


def body_palette(render):
    """맨몸 렌더의 색 전부(모든 방향·동작): 살·머리·속옷 (seorabeol_weapon_assets.body_palette와 같음)."""
    pal = set()
    for cd in range(4):
        for mt in (1, 2, 3, 4):
            for f in render(None, cd, mt):
                pal |= set(map(tuple, f[f[..., 3] > 0][:, :3].tolist()))
    return pal


def swing_of(item, render, conf, bpal):
    """방향마다 (자국 RGBA를 원작 px로 자른 것, 그 왼위 모서리의 발에서의 자리, 몸 앞?) 또는 None."""
    pp, g, t, _ = sw.canon(item, render, conf)
    solid = pp[..., 3] > 0
    # 무기의 색(서 있는 그림의 무기에만 있고 맨몸에는 없는 색): 내려치는 장에서 무기를 찾는 데 쓴다 — 자국 덩이에 끌려가지 않게
    wpal = set(map(tuple, pp[solid][:, :3].tolist())) - bpal
    bb = sw.bbox(solid)
    if not bb:
        return {}
    tmpl = solid[bb[1]:bb[3] + 1, bb[0]:bb[2] + 1]
    out = {}
    for d in DIRS:
        its, bas = render(item, CD[d], 3), render(None, CD[d], 3)
        if len(its) < 2:
            continue
        it, ba = its[-1], bas[min(len(its) - 1, len(bas) - 1)]
        piece, ob = sw.piece_pixels(it, ba)
        own = sw.in_palette(it, sw.skin_palette(ba)) & (it[..., 3] > 0)
        m = (piece[..., 3] > 0) & ~own
        # 맨몸 색으로 된 큰 덩이(팔·머리카락이 움직여 생긴 차이)는 몸
        lab, n = label(sw.in_palette(it, bpal) & m)
        if n:
            sizes = np.bincount(lab.ravel())
            m &= ~np.isin(lab, [i for i in range(1, n + 1) if sizes[i] > BODY_MIN])
        wm = m & sw.in_palette(it, wpal)
        wmask, score = fit_weapon(wm if wm.sum() >= 10 else m, tmpl)
        near = binary_dilation(wmask, iterations=2)
        # 맞춘 자리 둘레의 무기 색도 무기(돌려 겹친 꼴이 한두 px 어긋난 것)
        sw_m = m & ~near & ~(wm & binary_dilation(wmask, iterations=3))
        lab, n = label(sw_m)
        if n:
            sizes = np.bincount(lab.ravel())
            sw_m = np.isin(lab, [i for i in range(1, n + 1) if sizes[i] >= BLOB_MIN])
        if sw_m.sum() < SWING_MIN:
            continue
        b = sw.bbox(sw_m)
        x0, y0, x1, y1 = b
        cut = it[y0:y1 + 1, x0:x1 + 1].copy()
        cut[..., 3] = np.where(sw_m[y0:y1 + 1, x0:x1 + 1], 255, 0)
        front = int((sw_m & ob).sum()) > 30 or d != 'up'
        out[d] = (cut, x0 - sw.FEET[0], y0 - sw.FEET[1], front, round(float(score), 2), int(sw_m.sum()))
    return out


def class_k(assets, H, pc_h):
    """sinsu_worn.build와 같은 k: 연 영웅 키(발에서 머리 꼭대기, 아래를 보고 섬) / 원작 키."""
    cw, ch = H['cell']
    fx, fy = H['foot']
    ia = H['anims']['idle_down']
    top = None
    for kind in ('body', 'head'):
        meta = H['layers'].get(kind, {}).get('base')
        if not meta:
            continue
        im = np.asarray(Image.open(os.path.join(assets, 'yhero2', meta['file'])).convert('RGBA'))
        mcw, mch = meta.get('cell', [cw, ch])
        mfy = meta.get('foot', [fx, fy])[1]
        cell = im[ia['row'] * mch:(ia['row'] + 1) * mch, 0:mcw]
        b = sw.bbox(cell[..., 3] > 30)
        if b:
            t = b[1] - mfy
            top = t if top is None else min(top, t)
    return (-top) / pc_h


def main():
    gear, assets, out = sys.argv[1:4]
    only = next((set(a.split('=', 1)[1].split(',')) for a in sys.argv if a.startswith('--pieces=')), None)
    sheet_png = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--sheet=')), None)
    os.makedirs(out, exist_ok=True)
    raw = os.path.join(gear, 'sinsu_worn', 'raw')
    man = json.load(open(os.path.join(assets, 'manifest.json'), encoding='utf-8'))['yhero2']
    R = {}

    def render(item, cd, mt):
        k = (item, cd, mt)
        if k not in R:
            p = os.path.join(raw, f'{sw.rawkey(item)}_{cd}_{mt}.gif')
            R[k] = sw.frames(p) if os.path.exists(p) else []
        return R[k]

    b0 = sw.bbox(sw.opaque(render(None, 2, 1)[0]))
    pc_h = sw.FEET[1] - b0[1]
    ks = {cls: class_k(assets, H, pc_h) for cls, H in man.items()}
    pieces = {}
    for f in ('sinsu_worn.json', 'sahyung_worn.json'):
        for k, v in json.load(open(os.path.join(HERE, f), encoding='utf-8')).items():
            if isinstance(v, dict) and v.get('mode') == 'weapon' and not v.get('trail') and (not only or k in only):
                pieces[k] = v
    bpal = body_palette(render)
    res = {'items': {}, 'by': {}}
    shots = []
    for piece, conf in pieces.items():
        try:
            sws = swing_of(conf['item'], render, conf, bpal)
        except Exception as e:
            import traceback
            print(piece, 'skip', repr(e), traceback.format_exc().strip().splitlines()[-3])
            continue
        print(piece, conf['item'], {d: v[3:] for d, v in sws.items()}, flush=True)
        if not sws:
            continue
        for cls in (conf.get('classes') or list(man)):
            if f's_{piece}' not in man.get(cls, {}).get('layers', {}).get('weapon', {}):
                continue
            k = ks[cls]
            cuts = {d: (sw.scaled(c, k), round(x * k), round(y * k), fr) for d, (c, x, y, fr, _, _) in sws.items()}
            x0 = min(x for _, x, _, _ in cuts.values())
            y0 = min(y for _, _, y, _ in cuts.values())
            x1 = max(x + c.shape[1] for c, x, _, _ in cuts.values())
            y1 = max(y + c.shape[0] for c, _, y, _ in cuts.values())
            W, Hh = x1 - x0, y1 - y0
            sheet = Image.new('RGBA', (W * N, Hh * 6))
            dirs = {}
            for di, d in enumerate(DIRS):
                if d not in cuts:
                    continue
                c, x, y, fr = cuts[d]
                im = Image.fromarray(c)
                side = 1 if fr else 0
                for i in (1, 2):
                    sheet.alpha_composite(im, (i * W + x - x0, (di * 2 + side) * Hh + y - y0))
                dirs[d] = [N, MS, 0 if fr else 1, 1 if fr else 0]
            key = f'sr_{piece}_{cls}' if not piece.endswith(cls) else f'sr_{piece}'
            buf = io.BytesIO()
            sheet.save(buf, 'WEBP', lossless=True, quality=80, method=4)
            open(os.path.join(out, key + '.webp'), 'wb').write(buf.getvalue())
            res['items'][key] = {'file': key + '.webp', 'cell': [W, Hh], 'foot': [-x0, -y0], 'cols': N, 'dirs': dirs}
            res['by'].setdefault(cls, {}).setdefault('weapon', {})[f's_{piece}'] = key
            if sheet_png and len(shots) < 40:
                shots.append(sheet.crop((W, 0, 2 * W, Hh * 6)))
    json.dump(res, open(os.path.join(out, 'index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('items', len(res['items']))
    if sheet_png and shots:
        w = max(s.width for s in shots)
        h = max(s.height for s in shots)
        o = Image.new('RGBA', (w * len(shots), h), (60, 80, 60, 255))
        for i, s in enumerate(shots):
            o.alpha_composite(s, (i * w, 0))
        o.save(sheet_png)


if __name__ == '__main__':
    main()
