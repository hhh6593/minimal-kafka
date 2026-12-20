#!/usr/bin/env python3
"""천축과 서라벌 (2026-12-05, docs/9cha_rules.md "천축과 서라벌")의 그림: 사용자가 가져온 몬스터 움직임 그림(상호 사용허락)을 연 몬스터 꼴로,
새 장비의 원작 아이템 그림, 지도 탭 그림.

    region_assets.py units EXT_DIR GEAR_DIR        몬스터 아홉 → GEAR_DIR/yregion_add/dfunit/ · mon/ (+ work/units_all.png 한눈 그림)
    region_assets.py icons GEAR_DIR [REF_DIR]      천축·서라벌 무기·방어구 아이콘(원작 렌더) → GEAR_DIR/yregion_add/gicon/
    region_assets.py mapimg GEAR_DIR TAB           지도 탭 그림(그 탭 땅들의 그림으로 짠 섬 지도) → GEAR_DIR/yregion_add/ui/<TAB>.webp

EXT_DIR (사용자 제공, 저장소 밖: scratchpad hg/gear/ext_df): mon/m1~m7.gif(털망토 무당·붉은 두건 창병·깃털 갑주 무장·푸른 도끼 오우거 앞뒤·
붉은 띠 멧돼지 장수), igye/i3·i4.gif(이계의 칼날 여전사·사이버 추적자), hell/h8·h9.gif(금빛 날개 천사·여섯 날개 천사).

units — 바깥 그림은 가공한 재료로만 (그대로 붙이지 않음):
  1) 프레임으로 풀어 줄마다 한 동작(서 있기·걷기·공격·쓰러짐)을 고름(UNITS: 눈으로 고른 번호). 서 있는 그림이 한두 장뿐이면 걷기는 그 그림을
     한두 px 오르내리게(숨 쉬듯) 만든 넷, 쓰러짐이 없으면 어두워지며 가라앉아 사라지는 넷을 만든다.
  2) 게임 크기로: 몸(서 있는 그림의 상자) 높이를 UNITS의 게임 px로 맞춘 배율 하나(시트는 게임 px의 HD배 = 연 유닛 hd 시트, 사흉수와 같은 2배),
     색은 알파로 미리 곱해 줄여 테두리가 검게 번지지 않게, 반투명 가장자리는 0/255.
  3) 연의 결에 맞춤: 그 땅의 빛(TONE: 천축 따뜻하게, 서라벌 차분하게, 이계 푸르게, 하늘 사원 밝게)으로 채도·대비·색 기울기를 고르고, 한 유닛에
     48색(중앙 분할, 디더 없음)으로 묶어 픽셀 덩이로, 둘레에 연 몬스터 같은 짙은 테 한 px.
  4) 방향: 연 유닛처럼 옆 줄은 왼쪽을 보는 그림(게임이 오른쪽으로 갈 때 뒤집어 그림 — game.js drawYunit) — 오른쪽을 보는 공격(가루다)은 뒤집어 넣고,
     등 뒤 그림이 있는 것(오우거 m6)은 위 줄(walk_up·atk_up)로.
  5) 공격·쓰러짐 프레임의 효과는 몸 상자 둘레 반 칸(창병의 찌르기는 한 칸 반)까지만, 모든 프레임이 같은 발 자리에 선다.
  out: dfunit/<id>.webp(무손실) + index.json {id: {cell, foot, anims, cols, foot_w, ext, hd, w, h, name}}, mon/<id>.png(카드·도감: 첫 그림 —
  맞는 상자 w·h = 그린 몸 크기, game px).

tools/repack_from_apk.py의 yregion_add()가 이 폴더를 www에 합친다. 그림은 저장소에 넣지 않는다.
"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
HD = 2

# id: (gif, 이름, 걷기/서 있기, 공격, 쓰러짐(None: 만듦), 위 줄 (gif, 서 있기, 공격) 또는 None, 몸 높이 game px, 걷기 ms, 공격 ms, 빛, 옵션)
UNITS = {
    'df_shaman': ('mon/m7', '해골 지팡이 무당', [0, 1], [2, 3, 4, 5, 6, 7, 8], None, None, 62, 170, 100, 'silla', {}),
    'df_spear': ('mon/m2', '붉은 두건 창병', [0], [1, 2, 3, 4, 5, 6, 7], None, None, 56, 160, 95, 'india', {'reach': 1.6}),
    'df_feather': ('mon/m3', '깃털 갑주 뇌신병', [0], [1, 2, 3, 4, 5], None, None, 70, 170, 105, 'deva', {'down': 0.9}),
    'df_ogre': ('mon/m4', '푸른 도끼 나찰', [0], [1, 2, 3, 4, 5, 6], None, ('mon/m6', [0], [1, 2, 3, 4, 5, 6]), 70, 170, 90, 'india', {}),
    'df_pig': ('mon/m5', '붉은 띠 멧돼지 장수', [0, 1, 5], [2, 3, 4], None, None, 64, 150, 100, 'silla', {}),
    'df_garuda': ('hell/h8', '금빛 가루다 사도', [0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], [36, 38, 40, 42, 44], None, 60, 120, 95, 'deva', {}),
    'df_seraph': ('hell/h9', '여섯 날개 데바', [8, 9, 10, 11, 12, 13], [15, 16, 17, 18], [27, 28, 29, 30, 31], None, 66, 120, 100, 'deva', {'align': True}),
    'df_blade': ('igye/i3', '이계 칼날 처형자', [12, 14, 16, 18, 20], [30, 31, 32, 33, 34, 35, 36, 37, 38], None, None, 58, 140, 80, 'igye', {'align': True}),
    'df_cyber': ('igye/i4', '이계 사이버 추적자', [14, 16, 18, 20, 22, 24, 26, 28], [6, 7, 8, 9, 10, 11, 12, 13], None, None, 54, 110, 95, 'igye', {'align': True}),
    # 천축 깊은 곳 (2026-12-09): 털망토 해골 무당(m1, 서 있는 그림 하나 + 지팡이 휘두름)과 푸른 망토 검객(h2, 큰 렌더).
    'df_sadhu': ('mon/m1', '해골 지팡이 고행승', [0], [1, 2, 3, 4, 5], None, None, 60, 170, 100, 'india', {}),
    'df_asura': ('hell/h2', '푸른 망토 아수라', [48, 52, 56, 60, 64, 68], [124, 128, 132, 136, 140], [252, 256, 260, 264], None, 70, 120, 90, 'india', {'align': True}),
}
# 땅의 빛: (채도, 대비, 밝기, 색 곱 RGB)
TONE = {
    'india': (0.92, 1.06, 1.02, (1.04, 1.0, 0.94)),
    'silla': (0.88, 1.05, 0.98, (0.98, 1.0, 1.03)),
    'deva': (0.9, 1.04, 1.04, (1.03, 1.01, 0.97)),
    'igye': (0.95, 1.08, 1.0, (0.96, 1.0, 1.06)),
}
PAL = 48


def frames(path):
    im = Image.open(path)
    out = []
    for i in range(getattr(im, 'n_frames', 1)):
        im.seek(i)
        out.append(im.convert('RGBA').copy())
    return out


def bbox_union(ims):
    b = None
    for f in ims:
        bb = f.getchannel('A').point(lambda v: 255 if v >= 110 else 0).getbbox()
        if bb:
            b = bb if b is None else (min(b[0], bb[0]), min(b[1], bb[1]), max(b[2], bb[2]), max(b[3], bb[3]))
    return b


def shrink(im, k):
    """k배로 (색은 알파로 미리 곱해 줄여 테가 검게 번지지 않게), 반투명 가장자리는 0/255."""
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3:4] / 255.0
    pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    filt = Image.BOX if k < 1 else Image.LANCZOS
    r = np.stack([np.asarray(Image.fromarray(pm[..., c]).resize((w, h), filt)) for c in range(4)], -1)
    A = r[..., 3:4]
    rgb = np.where(A > 0, r[..., :3] / np.maximum(A, 1e-3) * 255.0, 0)
    alpha = np.where(A[..., 0] >= 110, 255, 0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), alpha[..., None]], -1).astype(np.uint8), 'RGBA')


def tone(im, t):
    sat, con, bri, mul = TONE[t]
    rgb = im.convert('RGB')
    rgb = ImageEnhance.Color(rgb).enhance(sat)
    rgb = ImageEnhance.Contrast(rgb).enhance(con)
    rgb = ImageEnhance.Brightness(rgb).enhance(bri)
    a = np.asarray(rgb).astype(np.float32) * np.array(mul, np.float32)
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGBA')
    out.putalpha(im.getchannel('A'))
    return out


def outline(im, color):
    """둘레에 짙은 테 한 px (알파 밖 이웃 칸)."""
    a = np.asarray(im.getchannel('A')) > 0
    n = np.zeros_like(a)
    n[1:] |= a[:-1]
    n[:-1] |= a[1:]
    n[:, 1:] |= a[:, :-1]
    n[:, :-1] |= a[:, 1:]
    ring = n & ~a
    out = np.asarray(im).copy()
    out[ring] = list(color) + [255]
    return Image.fromarray(out, 'RGBA')


def quantize_all(ims, n=PAL):
    """한 유닛의 모든 프레임을 한 팔레트로 (중앙 분할, 디더 없음)."""
    W = sum(i.width for i in ims)
    H = max(i.height for i in ims)
    strip = Image.new('RGB', (W, H), (0, 0, 0))
    x = 0
    for i in ims:
        bg = Image.new('RGB', i.size, (0, 0, 0))
        strip.paste(i.convert('RGB'), (x, 0), i.getchannel('A'))
        x += i.width
    # (투명 칸의 검정이 팔레트 한 자리를 먹지 않게: 보이는 픽셀만 모아 팔레트를 정함)
    vis = np.concatenate([np.asarray(i.convert('RGB'))[np.asarray(i.getchannel('A')) > 0] for i in ims])
    side = int(np.ceil(np.sqrt(len(vis))))
    pad = np.zeros((side * side, 3), np.uint8)
    pad[:len(vis)] = vis
    pad[len(vis):] = vis[0]
    pal_img = Image.fromarray(pad.reshape(side, side, 3)).quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = []
    for i in ims:
        q = i.convert('RGB').quantize(palette=pal_img, dither=Image.Dither.NONE).convert('RGBA')
        q.putalpha(i.getchannel('A'))
        out.append(q)
    darkest = min((tuple(c) for c in np.asarray(pal_img.convert('RGB')).reshape(-1, 3)), key=lambda c: int(c[0]) + int(c[1]) + int(c[2]))
    return out, tuple(int(v * 0.55) for v in darkest)


def align(fs):
    b0 = fs[0].getchannel('A').point(lambda v: 255 if v >= 110 else 0).getbbox()
    out = []
    for f in fs:
        b = f.getchannel('A').point(lambda v: 255 if v >= 110 else 0).getbbox() or b0
        g = Image.new('RGBA', f.size)
        g.paste(f, (round((b0[0] + b0[2]) / 2 - (b[0] + b[2]) / 2), b0[3] - b[3]))
        out.append(g)
    return out


def breathe(f, n=4):
    """서 있는 그림 한 장 → 숨 쉬는 네 장 (몸이 0, 1, 2, 1 px 내려앉음: 아래쪽만 눌림)."""
    out = []
    for d in [0, 1, 2, 1][:n]:
        if d == 0:
            out.append(f)
            continue
        w, h = f.size
        g = Image.new('RGBA', (w, h))
        bb = f.getbbox() or (0, 0, w, h)
        body = f.crop((0, bb[1], w, bb[3])).resize((w, bb[3] - bb[1] - d), Image.NEAREST)
        g.paste(body, (0, bb[1] + d))
        out.append(g)
    return out


def fall(f, n=4):
    """쓰러짐이 없는 그림: 어두워지며 가라앉아 사라지는 넷."""
    out = []
    for i in range(1, n + 1):
        t = i / n
        a = np.asarray(f).astype(np.float32)
        a[..., :3] *= 1 - 0.55 * t
        w, h = f.size
        g = Image.fromarray(a.astype(np.uint8), 'RGBA')
        bb = f.getbbox() or (0, 0, w, h)
        squash = max(2, round((bb[3] - bb[1]) * (1 - 0.35 * t)))
        body = g.crop((0, bb[1], w, bb[3])).resize((w, squash), Image.NEAREST)
        al = np.asarray(body.getchannel('A')).astype(np.float32) * (1 - 0.7 * t)
        body.putalpha(Image.fromarray(np.where(al >= 110, 255, 0).astype(np.uint8)))
        o = Image.new('RGBA', (w, h))
        o.paste(body, (0, bb[3] - squash))
        out.append(o)
    return out


def units(ext, gear):
    root = os.path.join(gear, 'yregion_add')
    out, mon, work = (os.path.join(root, d) for d in ('dfunit', 'mon', 'work'))
    for d in (out, mon, work):
        os.makedirs(d, exist_ok=True)
    idx = {}
    shots = []
    for uid, (g, name, walk, atk, dead, up, body_h, wms, ams, tn, opt) in UNITS.items():
        fr = frames(os.path.join(ext, g + '.gif'))
        flip = opt.get('flip_atk')
        src = {'walk': [fr[i] for i in walk], 'atk': [fr[i] for i in atk], 'dead': [fr[i] for i in dead] if dead else None}
        if flip:
            src['atk'] = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in src['atk']]
        if opt.get('align'):  # (걸으며 캔버스를 건너가는 그림: 프레임마다 몸의 아래 가운데를 첫 프레임의 자리로)
            src['walk'] = align(src['walk'])
        upsrc = None
        if up:
            fu = frames(os.path.join(ext, up[0] + '.gif'))
            upsrc = {'walk': [fu[i] for i in up[1]], 'atk': [fu[i] for i in up[2]]}
        # 몸: 서 있기의 상자 (원본 px), 배율: 그 높이를 게임 px body_h로 (시트 px = 게임 px × HD)
        body = bbox_union(src['walk'])
        k = body_h * HD / (body[3] - body[1])
        allb = bbox_union(src['walk'] + src['atk'] + (src['dead'] or []) + (upsrc['walk'] + upsrc['atk'] if upsrc else []))
        bw, bh = body[2] - body[0], body[3] - body[1]
        reach = opt.get('reach', 0.5)
        lim = (body[0] - bw * reach, body[1] - bh * 0.5, body[2] + bw * reach, body[3] + bh * opt.get('down', 0.25))
        x0, y0 = max(allb[0], lim[0], 0), max(allb[1], lim[1], 0)
        x1, y1 = min(allb[2], lim[2]), min(allb[3], lim[3])
        box = tuple(int(round(v)) for v in (x0, y0, x1, y1))

        def prep(f):
            return tone(shrink(f.crop(box), k), tn)
        rows = {}
        w0 = [prep(f) for f in src['walk']]
        rows['walk_down'] = breathe(w0[0]) if len(w0) < 3 else w0
        rows['idle_down'] = w0[:1]
        rows['atk_down'] = [prep(f) for f in src['atk']]
        rows['dead'] = [prep(f) for f in src['dead']] if src['dead'] else fall(w0[0])
        if upsrc:
            u0 = [prep(f) for f in upsrc['walk']]
            rows['walk_up'] = breathe(u0[0]) if len(u0) < 3 else u0
            rows['idle_up'] = u0[:1]
            rows['atk_up'] = [prep(f) for f in upsrc['atk']]
        flat = [f for v in rows.values() for f in v]
        q, edge = quantize_all(flat)
        q = [outline(f, edge) for f in q]
        it = iter(q)
        rows = {kk: [next(it) for _ in v] for kk, v in rows.items()}
        cw, ch = rows['idle_down'][0].size
        # (시트 px로 그린 것: 칸·발은 게임 px로 — 칸 = 시트 칸 / HD; 그림이 홀수면 한 px 넓힘)
        cw2, ch2 = -(-cw // HD) * HD, -(-ch // HD) * HD
        cols = max(len(v) for v in rows.values())
        sheet = Image.new('RGBA', (cols * cw2, len(rows) * ch2))
        anims = {}
        ms = {'walk': wms, 'idle': 1001, 'atk': ams, 'dead': 200}
        for r, (an, ims) in enumerate(rows.items()):
            for c, f in enumerate(ims):
                sheet.paste(f, (c * cw2, r * ch2))
            anims[an] = {'row': r, 'n': len(ims), 'ms': ms[an.split('_')[0]]}
        sheet.save(os.path.join(out, uid + '.webp'), 'WEBP', lossless=True, method=6)
        # 발: 서 있는 몸의 아래 가운데 (게임 px)
        bx0, by0 = (body[0] - box[0]) * k, (body[1] - box[1]) * k
        bx1, by1 = (body[2] - box[0]) * k, (body[3] - box[1]) * k
        foot = [round((bx0 + bx1) / 2 / HD), round(by1 / HD) - 1]
        pic = rows['idle_down'][0].crop(tuple(int(round(v)) for v in (bx0, by0, bx1, by1)))
        pic.save(os.path.join(mon, uid + '.png'), optimize=True)
        gw, gh = round(pic.width / HD), round(pic.height / HD)
        idx[uid] = {'cell': [cw2 // HD, ch2 // HD], 'foot': foot, 'anims': anims, 'cols': cols, 'name': name, 'ext': 'webp', 'hd': HD,
                    'foot_w': max(10, gw // 2), 'w': gw, 'h': gh, 'src': g + '.gif'}
        shots.append(sheet)
        print(uid, name, 'cell', idx[uid]['cell'], 'body', (gw, gh), 'k', round(k, 3), os.path.getsize(os.path.join(out, uid + '.webp')) // 1024, 'KB')
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    W = max(s.width for s in shots)
    allp = Image.new('RGBA', (W, sum(s.height for s in shots)), (70, 70, 80, 255))
    y = 0
    for s in shots:
        allp.alpha_composite(s, (0, y))
        y += s.height
    allp.save(os.path.join(work, 'units_all.png'))


def icons(gear, refdir=None):
    """무기(직업별)·방어구의 원작 아이템 그림(https://avatar.baram.nexon.com/Item/Render/<이름>)을 tools/fetch_icons.py의 normalise()로
    연 아이콘 틀에 맞춰 yregion_add/gicon/<hex>.png + index.json {이름: 파일} (game.js가 이름으로 찾음; repack_from_apk.py yzone_add 꼴로 합침).
    이름은 web/js/items.js regionPictures()에서."""
    import fetch_gear
    import fetch_icons
    js = "import('./web/js/items.js').then(m => console.log(JSON.stringify(m.regionPictures())))"
    names = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, 'yregion_add', 'gicon')
    os.makedirs(out, exist_ok=True)
    ref = fetch_icons.reference(refdir or gear)
    idx = {}
    for n in names:
        fetch_gear.fetch(raw, n)
        p = os.path.join(raw, n + '.png')
        if not os.path.exists(p):
            print('no picture:', n)
            continue
        im = fetch_icons.normalise(Image.open(p).convert('RGBA'), ref)
        fn = n.encode('utf-8').hex() + '.png'
        im.save(os.path.join(out, fn), optimize=True)
        idx[n] = fn
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('icons', len(idx), '/', len(names))


# 지도 탭 그림: 그 탭 땅들의 연 지도 그림(yhunt 조각을 이어 줄인 것)을 섬처럼 놓은 지도 (tools/city_assets.py overview와 같은 짜임)
MAPIMG = {
    'cheonchuk': {'root': 'yregion_add', 'size': (720, 560), 'k': 0.29, 'bg': (40, 26, 12), 'bg2': (96, 66, 30), 'rim': (255, 206, 110), 'n': None},
    'seorabeol': {'root': 'yregion_add', 'size': (720, 560), 'k': 0.34, 'bg': (14, 22, 30), 'bg2': (42, 62, 70), 'rim': (240, 214, 140), 'n': None},
    # (백귀야행 2026-12-09: 상위 땅 넷, ytop_add)
    'baekgwi': {'root': 'ytop_add', 'size': (720, 560), 'k': 0.3, 'bg': (18, 8, 20), 'bg2': (60, 26, 52), 'rim': (255, 150, 190), 'n': None},
}


def mapimg(gear, tab):
    import city_assets
    root = os.path.join(gear, MAPIMG[tab]['root'])
    # (천축 깊은 곳 2026-12-09: 한 탭의 땅이 두 폴더에 — 앞 셋은 yregion_add, 뒤 셋은 ytop_add. 땅마다 그 그림이 있는 폴더에서)
    roots = [root] + [os.path.join(gear, r) for r in ('yregion_add', 'ytop_add') if os.path.join(gear, r) != root]
    idxs = [(r, json.load(open(os.path.join(r, 'yhunt', 'index.json'), encoding='utf-8'))) for r in roots if os.path.isfile(os.path.join(r, 'yhunt', 'index.json'))]
    work = os.path.join(root, 'work')
    os.makedirs(work, exist_ok=True)
    for gid, _x, _y in city_assets.stage_pins(tab):
        r, idx = next((r, i) for r, i in idxs if gid in i)
        v = idx[gid]
        im = Image.new('RGB', (v['w'], v['h']))
        for cy in range(-(-v['h'] // v['chunk'])):
            for cx in range(-(-v['w'] // v['chunk'])):
                im.paste(Image.open(os.path.join(r, 'yhunt', f'{gid}_{cx}_{cy}.png')).convert('RGB'), (cx * v['chunk'], cy * v['chunk']))
        im.thumbnail((900, 900), Image.LANCZOS)
        im.save(os.path.join(work, gid + '_art.png'))
    city_assets.MAPIMG[tab] = MAPIMG[tab]
    city_assets.overview(gear, tab)


if __name__ == '__main__':
    {'units': units, 'icons': icons, 'mapimg': mapimg}[sys.argv[1]](*sys.argv[2:])
