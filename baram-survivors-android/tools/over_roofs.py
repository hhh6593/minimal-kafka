#!/usr/bin/env python3
"""지붕 앞그림 (2026-12-19, 사용자 "모든 컨텐츠던 간에 캐릭터가 대문?을 이동하면 항상 지붕위로 올라가지네"): 마을·전장·레이드의 땅은 한
장의 그림이라 대문·성문·누각·전각의 지붕도 땅과 함께 맨 밑에 깔려, 그 아래나 뒤를 지나는 몸이 늘 지붕 위에 그려졌다. 여기서 연의 맵
칸(위 칸 층)으로 그 구조물의 픽셀과 그 밑동(발치 줄)을 찾아 마스크로 남긴다. 새 그림은 없다: 게임은 이미 불러 둔 땅 그림의 그 자리를
마스크로 오려 몸들 사이에 발치 순서로 한 번 더 그린다(web/js/overroof.js).

    over_roofs.py DEC_DIR MANIFEST [SPEC] [OUT_JS] [--only=key,key --cache=DIR] [--debug=DIR]

DEC_DIR: 연 번들을 푼 곳(tools/yeon_dexor.py). MANIFEST: 빌드의 assets/manifest.json (그림 크기, 크롭, 걷는 칸).
SPEC (기본 tools/over_roofs.json): {"<key>": {"bundle", "map", "off": [x, y] | "crop" | "bbox", "walk": "ywar/<id>" | "ytown/<area>",
  "drop": [[x0, y0, x1, y1], ...]?, "hi": [2, 3, 4]?, "lo": [1]?, "R": 160?, "parts": [{"bundle", "map", "off", "at", "size"}]?}}
  parts: 연 맵 여럿을 한 그림에 놓은 전장(통합 대항전의 성 마당 + 정전): 맵마다 off와 그림 안의 자리 at, 크기 size (px).
  key: 마을 지역 이름, "war:<ywar id>", "hunt:<yhunt id>". off: 게임 그림의 (0, 0)이 연 맵의 몇 px인가("crop": 매니페스트의 crop 칸 × 32,
  "bbox": 칸이 그려진 테두리).

구조물 픽셀 (S): 위 칸 층(hi, 기본 2~4)의 불투명 픽셀, 그리고 막힌 칸(연의 movables) 위의 아래 층(lo, 기본 1) 불투명 픽셀. 반투명(그림자)은
빼고, 걷는 칸 위의 1층(길 가장자리, 풀)도 뺀다.
남북으로 긴 줄(세로 줄기 200 px 넘고 폭의 세 배보다 긴 것: 담, 단의 가장자리)은 줄기가 깊이라 밑동을 그 픽셀 아래 NS_H로 줄인다.
밑동: 그 픽셀에서 아래로 이어진 S 줄기 안의 가장 깊은 막힌 칸 픽셀 바로 아래(그 밑의 걷는 칸 픽셀, 섬돌·다리는 밑동을 늘리지 않고
바닥으로 본다). 그 줄기가 막힌 칸에 닿지 않으면(문 밑 통로 위의 지붕, 누각 기둥 사이) 같은 가로줄 S에서 좌우 R px
안의 밑동을 받는다(기둥, 문설주). 끝내 없으면 바닥 무늬로 보고 뺀다.
몸이 닿는 곳만: 걷는 칸에 선 몸(발이 밑동보다 위, 좌우 HW, 위로 H)이 덮을 수 있는 픽셀만 남긴다.
조각: 256 px 칸마다, 밑동 16 px 단위로 묶어 하나의 [x, y, w, h, foot] (foot = 그 묶음의 가장 깊은 밑동).
OUT_JS (기본 web/js/overroof_data.js): export const OVER_ROOFS = {key: base64(deflate(blob))}
  blob: 조각 수 n (u32), 조각마다 x, y, w, h, foot (u16 다섯, 리틀 엔디언), 그다음 마스크: 조각마다 h줄, 줄마다 ceil(w/8) 바이트
  (높은 비트가 왼쪽), 조각 순서대로 이어 붙임.
"""
import base64
import json
import os
import sys
import zlib

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yeon_maps  # noqa: E402

T = 32
HW, H = 26, 100        # 몸 하나가 덮는 곳(발치 기준): 좌우, 위 (web/js/overroof.js와 같게)
BLOCK, BUCKET = 256, 16
NS_H = 32              # 남북으로 긴 줄의 높이로 치는 px (그 픽셀 아래 이만큼에 발이 있는 몸만 가린다)
_tile_cache = {}


def tile_opaque(atlas_np, key, tid):
    k = (key, tid)
    m = _tile_cache.get(k)
    if m is None:
        cols = atlas_np.shape[1] // T
        x, y = (tid % cols) * T, (tid // cols) * T
        m = atlas_np[y:y + T, x:x + T, 3] >= 250
        _tile_cache[k] = m
    return m


def layer_masks(bundle, name, off, w, h, layers):
    """게임 그림 (w, h) 크기의 불투명 마스크: layers 칸의 합."""
    data, atlas = yeon_maps.load_map(bundle, name)
    an = np.asarray(atlas)
    W, Hh = data['width'], data['height']
    out = np.zeros((h, w), bool)
    ox, oy = off
    tx0, ty0 = ox // T, oy // T
    tx1, ty1 = (ox + w - 1) // T, (oy + h - 1) // T
    for li in layers:
        tiles = data['tileLayers'][li]['tiles']
        for ty in range(max(0, ty0), min(Hh - 1, ty1) + 1):
            for tx in range(max(0, tx0), min(W - 1, tx1) + 1):
                tid = tiles[ty * W + tx]['aioTileID']
                if tid < 0:
                    continue
                m = tile_opaque(an, (bundle, name), tid)
                X, Y = tx * T - ox, ty * T - oy
                a, b, c, d = max(0, X), min(w, X + T), max(0, Y), min(h, Y + T)
                if a < b and c < d:
                    out[c:d, a:b] |= m[c - Y:d - Y, a - X:b - X]
    return out


def blocked_px(bundle, name, off, w, h):
    data, _ = yeon_maps.load_map(bundle, name)
    W, Hh = data['width'], data['height']
    mv = np.array(data['movables'], np.uint8).reshape(Hh, W) == 0
    ox, oy = off
    ys = np.clip((np.arange(h) + oy) // T, 0, Hh - 1)
    xs = np.clip((np.arange(w) + ox) // T, 0, W - 1)
    return mv[np.ix_(ys, xs)]


def ns_lines(S, hmin=200, k=3):
    """남북으로 긴 줄(담, 단의 가장자리, 돌턱): 세로 줄기가 hmin 넘고 가로 폭의 k배보다 긴 S 픽셀. 그 줄기는 높이가 아니라 깊이라
    밑동을 줄기 끝으로 잡으면 곁에 선 몸을 머리까지 세로줄로 가렸다."""
    h, w = S.shape
    yi = np.arange(h, dtype=np.int32)[:, None]
    xi = np.arange(w, dtype=np.int32)[None, :]
    bot = np.minimum.accumulate(np.where(S, h, yi).astype(np.int32)[::-1], axis=0)[::-1]
    top = np.maximum.accumulate(np.where(S, -1, yi).astype(np.int32), axis=0)
    run = bot - top - 1
    del bot, top
    rt = np.minimum.accumulate(np.where(S, w, xi).astype(np.int32)[:, ::-1], axis=1)[:, ::-1]
    lf = np.maximum.accumulate(np.where(S, -1, xi).astype(np.int32), axis=1)
    return S & (run > hmin) & ((rt - lf - 1) * k < run)


def bases(S, B, R):
    """S 픽셀마다 밑동(y, 그 줄 바로 아래), 없으면 -1."""
    h, w = S.shape
    yi = np.arange(h, dtype=np.int32)[:, None]
    # 아래로 첫 빈칸 (= 줄기의 끝)
    gap = np.where(S, h, yi).astype(np.int32)
    bot = np.minimum.accumulate(gap[::-1], axis=0)[::-1]
    # 위로 마지막 빈칸 (줄기의 머리 - 1)
    gap = np.where(S, -1, yi).astype(np.int32)
    top = np.maximum.accumulate(gap, axis=0)
    del gap
    # 줄기 안 가장 깊은 막힌 칸 픽셀 (그 아래의 걷는 칸 픽셀 — 섬돌, 다리 — 은 밑동을 늘리지 않는다)
    prev = np.maximum.accumulate(np.where(S & B, yi, -1).astype(np.int32), axis=0)
    deep = np.take_along_axis(prev, np.maximum(bot - 1, 0), 0)
    del prev
    base = np.where(S & (deep >= yi), deep + 1, -1).astype(np.int32)
    lone = S & (deep <= top)  # (줄기에 막힌 칸이 하나도 없다: 통로 위 지붕, 기둥 사이 처마)
    del bot, top, deep
    # 닿지 않은 줄기: 같은 가로줄 S 안 좌우 R px의 밑동
    xi = np.arange(w, dtype=np.int32)[None, :]
    valid = base >= 0
    need = lone
    if need.any():
        segL = np.maximum.accumulate(np.where(S & ~np.pad(S, ((0, 0), (1, 0)))[:, :-1], xi, -1), axis=1)
        li = np.maximum.accumulate(np.where(valid, xi, -1), axis=1)
        okL = need & (li >= segL) & (li >= 0) & (xi - li <= R)
        bl = np.where(okL, np.take_along_axis(base, np.maximum(li, 0), 1), -1)
        del segL, li, okL
        Sr, vr, br = S[:, ::-1], valid[:, ::-1], base[:, ::-1]
        segR = np.maximum.accumulate(np.where(Sr & ~np.pad(Sr, ((0, 0), (1, 0)))[:, :-1], xi, -1), axis=1)
        ri = np.maximum.accumulate(np.where(vr, xi, -1), axis=1)
        okR = need[:, ::-1] & (ri >= segR) & (ri >= 0) & (xi - ri <= R)
        brr = np.where(okR, np.take_along_axis(br, np.maximum(ri, 0), 1), -1)[:, ::-1]
        del segR, ri, okR
        base = np.where(need, np.maximum(bl, brr), base)
    return base


def reach(base, walk, tw, th):
    """걷는 칸에 선 몸(발이 밑동보다 위)이 덮을 수 있는 S 픽셀."""
    h, w = base.shape
    rows, cols = len(walk), len(walk[0])
    open_ = np.array([[c == '.' for c in r] for r in walk], bool)
    # 칸 줄마다, 그 줄에 발을 둔 몸이 덮는 x
    cov = np.zeros((rows, w), bool)
    for tx in range(cols):
        a, b = int(max(0, tx * tw - HW)), int(min(w, (tx + 1) * tw + HW))
        if a < b:
            cov[open_[:, tx], a:b] = True
    P = np.vstack([np.zeros((1, w), np.int32), np.cumsum(cov, axis=0, dtype=np.int32)])
    out = np.zeros((h, w), bool)
    ys, xs = np.nonzero(base >= 0)
    if not len(ys):
        return out
    bv = base[ys, xs]
    lo = ys + 1
    hi = np.minimum(bv, ys + H) - 1
    ok = hi >= lo
    ta = np.clip((lo / th).astype(np.int64), 0, rows)
    tb = np.clip((hi / th).astype(np.int64) + 1, 0, rows)
    ok &= (P[tb, xs] - P[ta, xs]) > 0
    out[ys[ok], xs[ok]] = True
    return out


def slices(K, base):
    out = []
    h, w = K.shape
    for by in range(0, h, BLOCK):
        for bx in range(0, w, BLOCK):
            k = K[by:by + BLOCK, bx:bx + BLOCK]
            if not k.any():
                continue
            b = base[by:by + BLOCK, bx:bx + BLOCK]
            q = np.where(k, (b + BUCKET - 1) // BUCKET, -1)
            for u in np.unique(q[k]):
                m = q == u
                ys, xs = np.nonzero(m.any(1))[0], np.nonzero(m.any(0))[0]
                y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
                foot = int(b[m].max())
                out.append([bx + int(x0), by + int(y0), int(x1 - x0), int(y1 - y0), foot, np.packbits(m[y0:y1, x0:x1], axis=1).tobytes().hex()])
    return out


def size_walk(man, ref):
    kind, mid = ref.split('/', 1)
    a = man['ui']['ytown']['areas'][mid] if kind == 'ytown' else man[kind][mid]
    tw = a.get('tile') or a['w'] / a['cols']
    th = a.get('tile') or a['h'] / a['rows']
    return a, a['walk'], tw, th


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    opt = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
    dec, manp = args[0], args[1]
    spec_p = args[2] if len(args) > 2 else os.path.join(HERE, 'over_roofs.json')
    out_p = args[3] if len(args) > 3 else os.path.join(HERE, '..', 'web', 'js', 'overroof_data.js')
    only = set(opt['only'].split(',')) if 'only' in opt else None
    dbg = opt.get('debug')
    man = json.load(open(manp))
    spec = json.load(open(spec_p))
    cache = opt.get('cache')  # (--cache=DIR: 맵마다 결과를 두고 --only로 몇 맵만 다시)
    out = {}
    for key, s in spec.items():
        if key.startswith('_'):
            continue
        cp = cache and os.path.join(cache, key.replace(':', '_') + '.json')
        if only and key not in only:
            if cp and os.path.isfile(cp):
                out[key] = json.load(open(cp))
            continue
        a, walk, tw, th = size_walk(man, s['walk'])
        w, h = a['w'], a['h']
        S = np.zeros((h, w), bool)
        B = np.ones((h, w), bool)
        for pt in s.get('parts') or [s]:
            bundle = os.path.join(dec, pt['bundle'])
            off = pt['off']
            if off == 'crop':
                off = [a['crop'][0] * T, a['crop'][1] * T]
            elif off == 'bbox':  # (가게 안: 그려진 칸의 테두리, tools/yeon_towns.py crop_area와 같게)
                bb = yeon_maps.render(bundle, pt['map']).getchannel('A').getbbox()
                off = [bb[0] // T * T, bb[1] // T * T]
            ax, ay = pt.get('at', [0, 0])
            pw, ph = w - ax, h - ay
            if 'size' in pt:
                pw, ph = pt['size']
            sp = layer_masks(bundle, pt['map'], off, pw, ph, s.get('hi', [2, 3, 4]))
            bp = blocked_px(bundle, pt['map'], off, pw, ph)
            lo = s.get('lo', [1])
            if lo:
                sp |= layer_masks(bundle, pt['map'], off, pw, ph, lo) & bp
            S[ay:ay + ph, ax:ax + pw] = sp
            B[ay:ay + ph, ax:ax + pw] = bp
        for x0, y0, x1, y1 in s.get('drop', []):
            S[y0:y1, x0:x1] = False
        base = bases(S, B, s.get('R', 160))
        line = ns_lines(S)
        base = np.where(line & (base >= 0), np.minimum(base, np.arange(h, dtype=np.int32)[:, None] + NS_H), base)
        del line
        K = reach(base, walk, tw, th)
        lst = slices(K, base)
        out[key] = lst
        if cp:
            os.makedirs(cache, exist_ok=True)
            json.dump(lst, open(cp, 'w'))
        print(f'{key}: {len(lst)} 조각, {int(K.sum())} px', flush=True)
        if dbg:
            os.makedirs(dbg, exist_ok=True)
            sc = max(1, max(w, h) // 1600)
            v = np.zeros((h, w, 4), np.uint8)
            v[S] = (90, 90, 255, 110)
            v[K] = (255, 0, 255, 170)
            Image.fromarray(v[::sc, ::sc]).save(os.path.join(dbg, key.replace(':', '_') + '.png'))
    with open(out_p, 'w') as f:
        f.write('// tools/over_roofs.py가 만든 지붕 앞그림 마스크 (손으로 고치지 말 것: tools/over_roofs.json을 고치고 다시 만든다).\n')
        f.write('// 맵마다 base64(deflate(조각 수 u32, 조각마다 x y w h foot u16, 조각들의 1비트 마스크)).\n')
        f.write('export const OVER_ROOFS = {\n')
        for k, lst in out.items():
            hdr = np.array([e[:5] for e in lst], np.uint16).tobytes()
            bits = b''.join(bytes.fromhex(e[5]) for e in lst)
            blob = np.array([len(lst)], np.uint32).tobytes() + hdr + bits
            f.write(f'  {json.dumps(k)}: {json.dumps(base64.b64encode(zlib.compress(blob, 9)).decode())},\n')
        f.write('};\n')
    print(f'{out_p}: {os.path.getsize(out_p)} bytes')


if __name__ == '__main__':
    main()
