#!/usr/bin/env python3
"""명품의 (2026-12-05, 사용자 "명품의를 사용해서 각 직업별 의류나 장비를 추가해줘. 각 직업 특색과 일치하는 컨셉을 가진 명품의를 활용할 것")의 그림:
원작 스타일룸의 명품의 의상과 그 한 벌의 등 장식을 직업마다.

    myeongpum_assets.py fetch GEAR_DIR                  원작 착용 렌더(모든 방향·동작) → GEAR_DIR/sinsu_worn/raw (sinsu_worn.fetch)
    myeongpum_assets.py worn GEAR_DIR YHERO2_SRC        → GEAR_DIR/ymp_add/worn/ (레이어 s_mp_<key>, 그 직업에만)
    myeongpum_assets.py icons GEAR_DIR [REF_DIR]        아이템 그림(원작 렌더) → GEAR_DIR/ymp_add/gicon/
    myeongpum_assets.py sheet GEAR_DIR OUT.png          모아 보기(직업 × 앞·뒤·옆 서기, 옆 걷기, 앞 공격; 어두운 바탕)

길은 tools/cape_assets.py worn 그대로(넥슨 아바타 서버의 착용 렌더에서 맨몸 렌더와 다른 픽셀 = 그 아이템의 제 픽셀을 연 영웅 키 비율로 줄여
연 영웅 시트 꼴에): 아이템은 tools/myeongpum_worn.json (key: item, cls, kind, maxw, outline, lift).
  - kind 'cape' (등): cape_assets와 같다 — 앞·옆은 몸 뒤, 뒤에서는 몸 위(연 망토 순서).
  - kind 'armor' (의상): 연 갑옷 자리(레이어 kind 'armor'; 직업의 z 그대로: 몸 위, 머리 아래). 연 갑옷 대신 원작 의상의 제 픽셀을 입는다
    (원작 맨몸의 살색과 같은 곳은 의상이 아니므로 빠지고 연 몸이 그대로 보임). 시전은 원작 마법 동작(mt 4)의 의상을 쓴다(소매가 연의 든 팔을 따름).
    큰 머리 장식이 아닌 옷이라 가슴 기준 추가 축소는 없음.
out: worn/mp_<key>.webp + index.json {직업: {mp_<key>: {kind, file:'sinsu/…', cols, cell, foot, side}}} — tools/repack_from_apk.py ycape_add()가
ycape_add와 같은 꼴로 합친다(레이어 이름 's_' + 키: s_mp_<key>). 게임은 web/js/myeongpum.js의 worn으로 찾는다. 그림은 저장소에 넣지 않는다.
"""
import json
import os
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cape_assets as ca  # noqa: E402
import sinsu_worn as sw  # noqa: E402

CFG = os.path.join(HERE, 'myeongpum_worn.json')
OUT = 'ymp_add'


def hue_keep(a, m, hr):
    """잔혹천사장미활 (2026-12-05 사용자 "캐릭터 이미지가 겹쳐보임"): 원작의 활 공격 렌더는 맨몸 렌더와 자세가 달라 몸(살색, 머리)까지 '다른 픽셀'로
    남았다. 공격 동작만 그 무기의 색조(hr: [from, to] 도, 0을 넘어 감)와 흰 빛, 그 둘레의 어두운 테두리만 남긴다."""
    from scipy import ndimage
    rgb = a[..., :3].astype(float) / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn + 1e-9
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-9), 0)
    lo, hi = hr
    inh = (h >= lo) | (h <= hi) if lo > hi else (h >= lo) & (h <= hi)
    core = m & (((s > 0.25) & inh) | ((mx > 0.85) & (s < 0.25)))
    return m & (core | (ndimage.binary_dilation(core, iterations=1) & (mx < 0.45)))


def pieces():
    return {k: v for k, v in json.load(open(CFG, encoding='utf-8')).items() if not k.startswith('_')}


def fetch(gear):
    os.makedirs(os.path.join(gear, 'sinsu_worn', 'raw'), exist_ok=True)
    cfg = os.path.join(tempfile.mkdtemp(), 'mp.json')
    json.dump({k: {**v, 'mode': 'cape'} for k, v in pieces().items()}, open(cfg, 'w', encoding='utf-8'), ensure_ascii=False)
    sw.fetch(gear, cfg)
    return os.path.join(gear, 'sinsu_worn', 'raw')


def heroes(gear, src):
    h2 = os.path.join(gear, OUT, 'work', 'yhero2')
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


# 모든 직업의 코디 (2026-12-05, 사용자 "명품의 코디는 통합으로 가능하게"): 33부위 모두 11직업 몸에. 크기를 아끼려고 몸틀(애니메이션 줄·프레임 수)과
# 키 비율 k가 같은 직업끼리 한 장을 나눠 쓴다. 몸틀은 셋(격투가, 궁사, 나머지 아홉). 의상은 몸에 딱 맞아야 해 나머지 아홉을 k로 세 무리(큰 0.59: 전사·마도사,
# 가운데 0.56: 도사·차사·무사·천인, 작은 0.52: 도적·주술사·도깨비 — 무리 안의 k 차이 4% 이하, 키 47px에서 2px 아래), 등·머리·무기는 한 무리(k 0.556)로.
# 칸은 그린 곳만큼만(영웅 칸을 품지 않음: 레이어마다 제 칸·발을 가짐).
GROUPS_FIT = {'big': ['warrior', 'magus'], 'mid': ['poet', 'reaper', 'lancer', 'celestial'], 'small': ['rogue', 'mage', 'dokkaebi'],
              'monk': ['monk'], 'archer': ['archer']}
GROUPS_LOOSE = {'std': ['warrior', 'magus', 'poet', 'reaper', 'lancer', 'celestial', 'rogue', 'mage', 'dokkaebi'], 'monk': ['monk'], 'archer': ['archer']}


def worn(gear, src, *argv):
    raw = os.path.join(gear, 'sinsu_worn', 'raw')
    h2, index = heroes(gear, src)
    only = next((set(a.split('=', 1)[1].split(',')) for a in argv if a.startswith('--pieces=')), None)
    R = {}

    def render(item, cd, mt):
        k = (item, cd, mt)
        if k not in R:
            R[k] = sw.frames(os.path.join(raw, f'{sw.rawkey(item)}_{cd}_{mt}.gif'))
        return R[k]

    b0 = sw.bbox(sw.opaque(render(None, 2, 1)[0]))
    pc_h = sw.FEET[1] - b0[1]
    dst = os.path.join(gear, OUT, 'worn')
    os.makedirs(dst, exist_ok=True)
    ip = os.path.join(dst, 'index.json')
    out = json.load(open(ip, encoding='utf-8')) if only and os.path.exists(ip) else {}
    if not only:
        for f in os.listdir(dst):
            if f.endswith('.webp'):
                os.remove(os.path.join(dst, f))
    ks = {c: ca.hero_scale(h2, H, pc_h)[0] for c, H in index.items() if isinstance(H, dict) and 'anims' in H and H['layers'].get('body')}
    total = 0
    for key, conf in pieces().items():
        if only and key not in only:
            continue
        kind, item = conf['kind'], conf['item']
        groups = GROUPS_FIT if kind == 'armor' else GROUPS_LOOSE
        kmaxw = None
        for gname, members in groups.items():
            members = [c for c in members if c in ks]
            if not members:
                continue
            H = index[members[0]]
            k = sorted(ks[c] for c in members)[len(members) // 2]
            if conf.get('maxw') and kmaxw is None:
                kmaxw = max((lambda bb: bb[2] - bb[0] + 1 if bb else 0)(sw.bbox(sw.piece_pixels(it, ba)[0][..., 3] > 0))
                            for it, ba in zip(render(item, 2, 1), render(None, 2, 1)))
            got = group_sheet(conf, H, k, render, pc_h, kmaxw)
            if not got:
                print('no pixels', key, gname)
                continue
            sheet, cols, (cw, ch), (L, T), kk = got
            fn = f'mp_{key}_{gname}.webp'
            Image.fromarray(sheet).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=6, quality=100)
            size = os.path.getsize(os.path.join(dst, fn))
            total += size
            for c in members:
                out.setdefault(c, {})[f'mp_{key}'] = {'kind': kind, 'file': 'sinsu/' + fn, 'cols': cols, 'cell': [cw, ch],
                                                      'foot': [-L, -T], 'side': [], 'k': round(kk, 3)}
            print(key, gname, kind, 'cell', cw, ch, 'k', round(kk, 3), 'bytes', size)
    json.dump(out, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('total bytes', total)


def group_sheet(conf, H, k, render, pc_h, kmaxw=None):
    """One sheet of a piece in a body frame's clips (H: a 연 hero's index entry), its pixels scaled by k (the hero's height
    against the original's): (sheet, cols, (cw, ch), (L, T), k') or None — the cells only as big as what is drawn
    (tight), each layer with its own cell and feet. Also used by tools/seorabeol_weapon_assets.py."""
    kind, item = conf['kind'], conf['item']
    rows = max(a['row'] for a in H['anims'].values()) + 1
    cols = max(a['n'] for a in H['anims'].values())
    kk = min(1.0, conf['maxw'] / max(1, kmaxw * k)) if conf.get('maxw') and kmaxw else 1.0
    cy_o = sw.FEET[1] - ca.CHEST * pc_h
    cells = {}
    for name, a in H['anims'].items():
        if name == 'dead':
            continue
        motion, d = name.split('_')
        cd = sw.DIRS[d]
        if motion == 'cast':
            mt = sw.MOTIONS['cast'] if kind in ('armor', 'weapon') else sw.MOTIONS['idle']
        else:
            mt = sw.MOTIONS[motion]
        its, bas = render(item, cd, mt), render(None, cd, mt)
        for f in range(a['n']):
            j = min(len(its) - 1, f * len(its) // a['n'])
            if motion == 'atk':
                j = min(len(its) - 1, f)
            pp, _ = sw.piece_pixels(its[j], bas[min(j, len(bas) - 1)])
            if motion == 'atk' and conf.get('atkHue'):
                pp[..., 3] = np.where(hue_keep(its[j], pp[..., 3] > 0, conf['atkHue']), 255, 0)
            if conf.get('keep'):
                pp[..., 3] = np.where(conf['keep'](its[j], pp[..., 3] > 0, motion), 255, 0)
            bb = sw.bbox(pp[..., 3] > 0)
            if not bb:
                continue
            x0, y0, x1, y1 = bb
            sc = sw.scaled(pp[y0:y1 + 1, x0:x1 + 1], k * kk)
            if conf.get('lift'):
                sc = ca.lift(sc, conf['lift'])
            if conf.get('outline', True):
                sc = sw.touch_up(sc, 'wings')
            else:
                t = sw.touch_up(sc, 'wings')
                t[..., 3] = np.where(np.pad(sc[..., 3] > 0, 1) & (t[..., 3] > 0), 255, 0)
                sc = t
            if not (sc[..., 3] > 0).any():
                continue
            px = (x0 - sw.FEET[0]) * k * kk
            py = ((y0 - cy_o) * kk + (cy_o - sw.FEET[1])) * k + 2
            cells[(a['row'], f)] = (sc, round(px) - 1, round(py) - 1)
    if not cells:
        return None
    # 칸: 그린 곳만큼 (tight)
    L = min(v[1] for v in cells.values())
    T = min(v[2] for v in cells.values())
    Rr = max(v[1] + v[0].shape[1] for v in cells.values())
    B = max(v[2] + v[0].shape[0] for v in cells.values())
    cw, ch = Rr - L, B - T
    sheet = np.zeros((rows * ch, cols * cw, 4), np.uint8)
    for (r, f), (sc, x, y) in cells.items():
        oy, ox = r * ch + (y - T), f * cw + (x - L)
        h, w = sc.shape[:2]
        reg = sheet[oy:oy + h, ox:ox + w]
        sheet[oy:oy + h, ox:ox + w] = np.where(sc[..., 3:4] > 0, sc, reg)
    return sheet, cols, (cw, ch), (L, T), k * kk


def icons(gear, refdir=None):
    import fetch_gear
    import fetch_icons
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, OUT, 'gicon')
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


def sheet(gear, outp, scale=3):
    """직업마다 한 줄: 연 영웅(몸·머리)에 그 직업의 명품의 의상과 등 장식을 연 순서대로 — 앞·뒤·옆 서기, 옆 걷기, 앞 공격, 앞 시전."""
    h2 = os.path.join(gear, OUT, 'work', 'yhero2')
    index = json.load(open(os.path.join(h2, 'index.json'), encoding='utf-8'))
    wi = json.load(open(os.path.join(gear, OUT, 'worn', 'index.json'), encoding='utf-8'))
    views = [('idle_down', 0), ('idle_up', 0), ('idle_side', 0), ('walk_side', 1), ('walk_down', 1), ('atk_down', 1), ('atk_side', 1), ('cast_down', 0)]
    classes = list(wi)
    CW, CH = 110, 110
    img = Image.new('RGB', (len(views) * CW, len(classes) * CH), (52, 40, 30))
    cache = {}

    def load(p):
        if p not in cache:
            cache[p] = Image.open(p).convert('RGBA')
        return cache[p]
    for ci, cls in enumerate(classes):
        H = index[cls]
        mine = {m['kind']: m for m in wi[cls].values()}
        for vi, (an, f) in enumerate(views):
            a = H['anims'][an]
            f = min(f, a['n'] - 1)
            canvas = Image.new('RGBA', (CW, CH))
            foot = (CW // 2, CH - 16)
            z = (a.get('z') or [[]])[f]
            for kind in z:
                m = mine.get(kind)
                if m:
                    im = load(os.path.join(gear, OUT, 'worn', os.path.basename(m['file'])))
                elif kind in ('body', 'head'):
                    m = H['layers'][kind]['base']
                    im = load(os.path.join(h2, m['file']))
                elif kind == 'weapon' and H['layers'].get('weapon'):
                    m = H['layers']['weapon'][sorted(H['layers']['weapon'])[0]]
                    im = load(os.path.join(h2, m['file']))
                else:
                    continue
                cw, ch = m.get('cell', H['cell'])
                mfx, mfy = m.get('foot', H['foot'])
                cell = im.crop((f * cw, a['row'] * ch, (f + 1) * cw, (a['row'] + 1) * ch))
                layer = Image.new('RGBA', (CW, CH))
                layer.paste(cell, (foot[0] - mfx, foot[1] - mfy))
                canvas.alpha_composite(layer)
            img.paste(canvas, (vi * CW, ci * CH), canvas)
        ImageDraw.Draw(img).text((3, ci * CH + 2), cls, fill=(255, 230, 120))
    img = img.resize((img.width * scale // 2, img.height * scale // 2), Image.NEAREST)
    img.save(outp)
    print(outp, img.size)


if __name__ == '__main__':
    {'worn': worn, 'icons': icons, 'sheet': sheet, 'fetch': fetch}[sys.argv[1]](*sys.argv[2:])
