#!/usr/bin/env python3
"""화려한 망토 (2026-11-29, 사용자 "망토도 화려한 거 좀 추가해봐. 그리고 스타일룸 이용해서")의 그림: 원작 스타일룸의 등 아이템.

    cape_assets.py worn GEAR_DIR YHERO2_SRC [--pieces=a,b] [--hd=2]  원작 착용 렌더 → 연 영웅 11직업의 망토 레이어 → GEAR_DIR/ycape_add/worn/
    cape_assets.py icons GEAR_DIR [REF_DIR]      아이템 그림(원작 렌더) → GEAR_DIR/ycape_add/gicon/
    cape_assets.py sheet GEAR_DIR OUT.png        모아 보기(망토 × 직업 × 앞·뒤·옆, 어두운 바탕)

원작: 넥슨 공식 아바타 서버(스타일룸·코디룸)의 착용 렌더 https://avatar.baram.nexon.com/Coordi/RenderAvatar/M?pi=<아이템>&cd=<방향>&mt=<동작>
(tools/sinsu_worn.py와 같은 주소·캐시 GEAR_DIR/sinsu_worn/raw). 아이템은 tools/cape_worn.json(이름은 tools/item_catalog.json의 원작 이름).

worn: 방향(앞 cd 2·뒤 0·왼쪽 3) × 동작(서기 1·걷기 2·공격 3; 연의 시전은 서기)마다, 아이템을 입은 렌더와 맨몸 렌더가 다른 점(원작 그 아이템의
제 픽셀: sinsu_worn.piece_pixels)을 연 영웅 크기로(발에서 정수리까지의 키 비율 k, sinsu_worn.build와 같은 값) 줄여 연 영웅 시트 꼴(각 직업의
yhero2 클립·프레임)에 놓는다. 원작 렌더에서 몸에 가려 안 보이는 곳은 원작에서도 안 보이는 곳이고, 앞·옆은 몸 뒤, 뒤에서는 몸 위(머리 아래)에
그린다 — 연 망토의 순서(레이어 kind 'cape', side 없음: 직업의 z 그대로). 원작이 움직이는 망토(서기 6프레임)는 연 프레임 수만큼 고르게 골라
그대로 움직인다(따로 그리는 것 없음). 너무 넓은 날개(maxw)는 가슴을 중심으로 더 줄인다. 다듬기는 sinsu_worn.touch_up(3픽셀 아래 점 빼기,
연 식 어두운 테두리 — 가는 빛줄기 오라는 outline:false로 테두리 없이). 칸은 모든 프레임이 그린 곳만큼으로 잘라(폰 메모리) 무손실 WebP(method 4: 6보다 세 배 빠르고 2% 큼)로.
흑염룡의기운처럼 검은 기운은 lift(색 맞춤: 어두운 덩이를 보라 쪽으로 — tools/musin_worn.py 무신의기운과 같은 길)로 어두운 바닥에서도 보이게.
out: worn/cape_<key>_<직업>.webp + index.json {직업: {cape_<key>: {kind:'cape', file:'sinsu/…', cols, cell, foot, side: []}}}.
게임은 items.js의 그 망토 worn {직업: 's_cape_<key>'}로 찾는다(game.js yGearVariants). 그림은 저장소에 넣지 않는다.

icons: tools/sahyung_assets.py icons와 같다(fetch_gear.fetch → fetch_icons.normalise) → gicon/<hex>.png + index.json {이름: 파일}.

tools/repack_from_apk.py의 ycape_add()가 이 폴더를 www에 합친다.
"""
import json
import os
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sinsu_worn as sw  # noqa: E402

CFG = os.path.join(HERE, 'cape_worn.json')
# 연 영웅의 가슴(발에서 키의 이만큼 위): 넓은 날개를 더 줄일 때의 중심
CHEST = 0.6


def lift(a, hsv):
    """어두운 덩이를 그 빛깔 쪽으로 (tools/musin_worn.py aura_pixel과 같은 색 맞춤): 검은 기운이 어두운 바닥에 묻히지 않게.
    hsv: 목표 [색상, 채도, 밝기] — 어두울수록 더 그쪽으로, 밝은 곳(빛줄기)은 제 색 그대로."""
    import colorsys
    out = a.copy()
    th, ts, tv = hsv
    ys, xs = np.nonzero(a[..., 3] > 0)
    for y, x in zip(ys, xs):
        r, g, b = (a[y, x, :3] / 255.0)
        h, sa, v = colorsys.rgb_to_hsv(r, g, b)
        t = max(0.0, 1 - v / 0.6)
        nh = th if sa < 0.3 else h
        out[y, x, :3] = [round(255 * c) for c in colorsys.hsv_to_rgb(nh, sa + (ts - sa) * t, v + (tv - v) * t)]
    return out


def pieces():
    return {k: v for k, v in json.load(open(CFG, encoding='utf-8')).items() if not k.startswith('_')}


def heroes(gear, src):
    """GEAR_DIR/ycape_add/work/yhero2: www의 영웅 매니페스트와 레이어 링크 (sahyung_assets.worn과 같다)."""
    h2 = os.path.join(gear, 'ycape_add', 'work', 'yhero2')
    os.makedirs(h2, exist_ok=True)
    man = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf-8'))
    json.dump(man['yhero2'], open(os.path.join(h2, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    for H in man['yhero2'].values():
        for vs in H['layers'].values():
            for meta in vs.values():
                p = os.path.join(h2, meta['file'])
                os.makedirs(os.path.dirname(p), exist_ok=True)
                if not os.path.exists(p):
                    os.symlink(os.path.join(src, 'yhero2', meta['file']), p)
    return h2, man['yhero2']


def fetch(gear):
    work = os.path.join(gear, 'ycape_add', 'work')
    os.makedirs(work, exist_ok=True)
    os.makedirs(os.path.join(gear, 'sinsu_worn', 'raw'), exist_ok=True)
    wr = os.path.join(work, 'sinsu_worn')
    if not os.path.exists(wr):
        os.symlink(os.path.join(gear, 'sinsu_worn'), wr)
    cfg = os.path.join(tempfile.mkdtemp(), 'cape.json')
    json.dump({k: {**v, 'mode': 'cape'} for k, v in pieces().items()}, open(cfg, 'w', encoding='utf-8'), ensure_ascii=False)
    sw.fetch(work, cfg)
    return os.path.join(gear, 'sinsu_worn', 'raw')


def hero_scale(h2, H, pc_h):
    """연 영웅의 키(서 있는 앞모습, 발에서 정수리) / 원작 몸의 키 (sinsu_worn.build와 같은 셈)."""
    fx, fy = H['foot']
    ia = H['anims']['idle_down']
    top = None
    for kind in ('body', 'head'):
        meta = H['layers'].get(kind, {}).get('base')
        if not meta:
            continue
        im = np.asarray(Image.open(os.path.join(h2, meta['file'])).convert('RGBA'))
        mcw, mch = meta.get('cell', H['cell'])
        mfy = meta.get('foot', H['foot'])[1]
        bb = sw.bbox(im[ia['row'] * mch:(ia['row'] + 1) * mch, 0:mcw][..., 3] > 30)
        if bb:
            t = bb[1] - mfy
            top = t if top is None else min(top, t)
    return (-top) / pc_h, -top


def worn(gear, src, *argv):
    raw = fetch(gear)
    h2, index = heroes(gear, src)
    only = next((set(a.split('=', 1)[1].split(',')) for a in argv if a.startswith('--pieces=')), None)
    # --hd=2 (화질 2차): 망토마다 원작 픽셀을 두 배로 담은 둘째 장(cape_<key>_<직업>_hd2.webp, index의 'hd')도 — game.js heroLookR
    HD = next((int(a.split('=', 1)[1]) for a in argv if a.startswith('--hd=')), 1)
    hd_bytes = []
    R = {}

    def render(item, cd, mt):
        k = (item, cd, mt)
        if k not in R:
            p = os.path.join(raw, f'{sw.rawkey(item)}_{cd}_{mt}.gif')
            R[k] = sw.frames(p)
        return R[k]

    b0 = sw.bbox(sw.opaque(render(None, 2, 1)[0]))
    pc_h = sw.FEET[1] - b0[1]
    dst = os.path.join(gear, 'ycape_add', 'worn')
    os.makedirs(dst, exist_ok=True)
    ip = os.path.join(dst, 'index.json')
    out = json.load(open(ip, encoding='utf-8')) if only and os.path.exists(ip) else {}
    report = []
    for cls, H in index.items():
        if not isinstance(H, dict) or 'anims' not in H or not H['layers'].get('body'):
            continue
        fx, fy = H['foot']
        k, height = hero_scale(h2, H, pc_h)
        rows = max(a['row'] for a in H['anims'].values()) + 1
        cols = max(a['n'] for a in H['anims'].values())
        for key, conf in pieces().items():
            if only and key not in only:
                continue
            item = conf['item']
            # 넓은 날개: 앞모습 서기의 가장 넓은 프레임이 maxw를 넘으면 그만큼 더 (가슴을 중심으로)
            kk = 1.0
            if conf.get('maxw'):
                w = max((lambda b: b[2] - b[0] + 1 if b else 0)(sw.bbox(sw.piece_pixels(it, ba)[0][..., 3] > 0))
                        for it, ba in zip(render(item, 2, 1), render(None, 2, 1)))
                kk = min(1.0, conf['maxw'] / max(1, w * k))
            cy_o = sw.FEET[1] - CHEST * pc_h  # 원작의 가슴 높이

            def place(hd):
                """(row, f) -> (scaled rgba, x, y) 영웅 발 기준; hd: 시트 px가 게임 px의 hd배인 장(--hd)."""
                cells = {}
                for name, a in H['anims'].items():
                    if name == 'dead':
                        continue
                    motion, d = name.split('_')
                    cd = sw.DIRS[d]
                    mt = sw.MOTIONS['idle'] if motion == 'cast' else sw.MOTIONS[motion]
                    its, bas = render(item, cd, mt), render(None, cd, mt)
                    for f in range(a['n']):
                        j = min(len(its) - 1, f * len(its) // a['n'])
                        if motion == 'atk':
                            j = min(len(its) - 1, f)
                        pp, _ = sw.piece_pixels(its[j], bas[min(j, len(bas) - 1)])
                        bb = sw.bbox(pp[..., 3] > 0)
                        if not bb:
                            continue
                        x0, y0, x1, y1 = bb
                        sc = sw.scaled(pp[y0:y1 + 1, x0:x1 + 1], k * kk * hd)
                        if conf.get('lift'):
                            sc = lift(sc, conf['lift'])
                        if hd > 1:
                            sc = sw.touch_up_hd(sc, 'wings', hd, conf.get('outline', True))
                        elif conf.get('outline', True):
                            sc = sw.touch_up(sc, 'wings')
                        else:  # (테두리 없이: 점만 빼고 한 픽셀 여백은 같게)
                            t = sw.touch_up(sc, 'wings')
                            t[..., 3] = np.where(np.pad(sc[..., 3] > 0, 1) & (t[..., 3] > 0), 255, 0)
                            sc = t
                        # 원작 발 기준 자리 → 연: 가로는 발, 세로는 가슴을 중심으로 kk (연 어깨가 큰 머리 밑이라 2 px 내림 — sinsu_worn과 같음)
                        px = (x0 - sw.FEET[0]) * k * kk
                        py = ((y0 - cy_o) * kk + (cy_o - sw.FEET[1])) * k + 2
                        if hd > 1:
                            cells[(a['row'], f)] = (sc, round(px * hd) - hd, round(py * hd) - hd)
                        else:
                            cells[(a['row'], f)] = (sc, round(px) - 1, round(py) - 1)
                return cells

            def lay_out(cells, hd):
                """칸: 모든 프레임이 그린 곳 (+1 여백), 발 자리는 그 안 → (sheet, cw, ch, L, T) 시트 px (hd: 칸·발은 게임 px 정수)."""
                L = min(v[1] for v in cells.values()) - hd
                T = min(v[2] for v in cells.values()) - hd
                Rr = max(v[1] + v[0].shape[1] for v in cells.values()) + hd
                B = max(v[2] + v[0].shape[0] for v in cells.values()) + hd
                # 연 영웅 칸보다 작게는 안 자름 (발 자리 계산이 같도록 영웅 칸을 품음)
                L, T = min(L, -fx * hd), min(T, -fy * hd)
                Rr, B = max(Rr, (H['cell'][0] - fx) * hd), max(B, (H['cell'][1] - fy) * hd)
                if hd > 1:
                    L, T, Rr, B = L // hd * hd, T // hd * hd, -(-Rr // hd) * hd, -(-B // hd) * hd
                cw, ch = Rr - L, B - T
                sheet = np.zeros((rows * ch, cols * cw, 4), np.uint8)
                for (r, f), (sc, x, y) in cells.items():
                    oy, ox = r * ch + (y - T), f * cw + (x - L)
                    h, w = sc.shape[:2]
                    reg = sheet[oy:oy + h, ox:ox + w]
                    m = sc[..., 3:4] > 0
                    sheet[oy:oy + h, ox:ox + w] = np.where(m, sc, reg)
                return sheet, cw, ch, L, T

            cells = place(1)
            if not cells:
                print('no pixels', cls, key)
                continue
            sheet, cw, ch, L, T = lay_out(cells, 1)
            fn = f'cape_{key}_{cls}.webp'
            Image.fromarray(sheet).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=4, quality=80)
            out.setdefault(cls, {})[f'cape_{key}'] = {'kind': 'cape', 'file': 'sinsu/' + fn, 'cols': cols, 'cell': [cw, ch],
                                                     'foot': [-L, -T], 'side': [], 'k': round(k * kk, 3)}
            if HD > 1:
                # (화질 2차: 원작을 k·HD배로 담은 둘째 장 — tools/myeongpum_assets.py worn --hd와 같은 꼴)
                s2, cw2, ch2, L2, T2 = lay_out(place(HD), HD)
                fn2 = f'cape_{key}_{cls}_hd{HD}.webp'
                Image.fromarray(s2).save(os.path.join(dst, fn2), 'WEBP', lossless=True, method=4, quality=80)
                out[cls][f'cape_{key}']['hd'] = {'file': 'sinsu/' + fn2, 'cols': cols, 'cell': [cw2 // HD, ch2 // HD],
                                                 'foot': [-L2 // HD, -T2 // HD], 'n': HD}
                hd_bytes.append(os.path.getsize(os.path.join(dst, fn2)))
                print(cls, key, 'hd', HD, 'cell', cw2, ch2, 'bytes', hd_bytes[-1])
            missing = [n for n, a in H['anims'].items() if n != 'dead' for f in range(a['n']) if (a['row'], f) not in cells]
            report.append((cls, key, cw, ch, os.path.getsize(os.path.join(dst, fn)), len(missing)))
            print(cls, key, 'cell', cw, ch, 'k', round(k * kk, 3), 'bytes', os.path.getsize(os.path.join(dst, fn)), 'missing', missing[:6])
    json.dump(out, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('layers', sum(len(v) for v in out.values()), 'bytes', sum(r[4] for r in report), 'frames missing', sum(r[5] for r in report))
    if HD > 1:
        print('hd sheets', len(hd_bytes), 'bytes', sum(hd_bytes))


def icons(gear, refdir=None):
    import fetch_gear
    import fetch_icons
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, 'ycape_add', 'gicon')
    os.makedirs(out, exist_ok=True)
    ref = fetch_icons.reference(refdir or gear)
    idx = {}
    for c in pieces().values():
        n = c['item']
        print(n, fetch_gear.fetch(raw, n)[1])
        p = os.path.join(raw, n + '.png')
        if not os.path.exists(p):
            continue
        im = fetch_icons.normalise(Image.open(p).convert('RGBA'), ref)
        fn = n.encode('utf-8').hex() + '.png'
        im.save(os.path.join(out, fn), optimize=True)
        idx[n] = fn
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def sheet(gear, outp, classes='warrior,mage,archer,monk,dokkaebi,reaper', scale=2):
    """망토 × 직업 × (앞·뒤·옆 서기, 옆 걷기 1): 연 영웅(몸·머리·그 직업 첫 갑옷)에 망토를 연 순서대로, 어두운 바탕."""
    h2 = os.path.join(gear, 'ycape_add', 'work', 'yhero2')
    index = json.load(open(os.path.join(h2, 'index.json'), encoding='utf-8'))
    wi = json.load(open(os.path.join(gear, 'ycape_add', 'worn', 'index.json'), encoding='utf-8'))
    keys = list(pieces())
    classes = classes.split(',')
    views = [('idle_down', 0), ('idle_up', 0), ('idle_side', 0), ('walk_side', 2), ('atk_down', 1)]
    CW, CH = 150, 130
    img = Image.new('RGB', (len(classes) * len(views) * CW, len(keys) * CH), (52, 40, 30))
    dr = ImageDraw.Draw(img)
    cache = {}

    def load(p):
        if p not in cache:
            cache[p] = Image.open(p).convert('RGBA')
        return cache[p]
    for i, key in enumerate(keys):
        for ci, cls in enumerate(classes):
            H = index[cls]
            for vi, (an, f) in enumerate(views):
                a = H['anims'][an]
                f = min(f, a['n'] - 1)
                canvas = Image.new('RGBA', (CW, CH))
                foot = (CW // 2, CH - 22)
                z = (a.get('z') or [[]])[f]
                metas = {'body': H['layers']['body']['base'], 'head': H['layers']['head']['base']}
                cm = wi.get(cls, {}).get('cape_' + key)
                for kind in z:
                    if kind == 'cape' and cm:
                        im = load(os.path.join(gear, 'ycape_add', 'worn', os.path.basename(cm['file'])))
                        m = cm
                    elif kind in metas:
                        m = metas[kind]
                        im = load(os.path.join(h2, m['file']))
                    else:
                        continue
                    cw, ch = m.get('cell', H['cell'])
                    mfx, mfy = m.get('foot', H['foot'])
                    cell = im.crop((f * cw, a['row'] * ch, (f + 1) * cw, (a['row'] + 1) * ch))
                    canvas.alpha_composite(cell, (foot[0] - mfx, foot[1] - mfy)) if foot[0] - mfx >= 0 and foot[1] - mfy >= 0 else canvas.paste(cell, (foot[0] - mfx, foot[1] - mfy), cell)
                img.paste(canvas, ((ci * len(views) + vi) * CW, i * CH), canvas)
            dr.text(((ci * len(views)) * CW + 3, i * CH + 2), f'{key} {cls}', fill=(255, 230, 120))
    img = img.resize((img.width * scale // 2, img.height * scale // 2), Image.NEAREST) if scale != 2 else img
    img.save(outp)
    print(outp, img.size)


if __name__ == '__main__':
    {'worn': worn, 'icons': icons, 'sheet': sheet, 'fetch': lambda g: fetch(g)}[sys.argv[1]](*sys.argv[2:])
