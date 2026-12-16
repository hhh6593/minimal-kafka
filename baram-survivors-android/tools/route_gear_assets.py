#!/usr/bin/env python3
"""끝판 갈래 장비 (투구·갑옷·방패·망토, web/js/routes.js ROUTES)의 입은 모습 (2026-12-16, 사용자 "끝판 갈래장비는 너무 등급에 비해 조잡한데
외형이 다른 후보군을 찾아보도록해"): 원작 스타일룸의 아이템을 11직업 연 영웅에 (tools/myeongpum_assets.py와 같은 길, 설정만 tools/route_gear.json).
처음 그림은 연의 코디 하나씩(작은 머리 장식, 어깨 각반, 손의 기운)이라 18등급인데 마옥천관(17.4)·패자의 황금(19)·피의 제단 갑주(19)
곁에서 맨몸에 가까워 보였다.

    route_gear_assets.py fetch GEAR_DIR                  원작 착용 렌더 → GEAR_DIR/sinsu_worn/raw (투구는 ha=0으로 다시: champ_assets.fetch,
                                                         방패는 든 모습의 서기 세 방향: baram_shield_worn과 같은 주소)
    route_gear_assets.py worn GEAR_DIR YHERO2_SRC        → GEAR_DIR/yroute_gear_add/worn/ (레이어 s_mp_rt_<갈래>_<부위>, 모든 직업;
                                                         방패는 방패 드는 넷(전사 몸틀)에만)
    route_gear_assets.py icons GEAR_DIR [REF_DIR]        → GEAR_DIR/yroute_gear_add/gicon/ (아이템 그림, 이름으로)
    ... --cfg=FILE --out=SUB                             다른 설정과 나오는 곳 (후보 모아 보기용)

YHERO2_SRC: 게임 www의 assets (manifest.json, yhero2/). 의상·투구·망토는 myeongpum_assets.worn(--hd=2: 두 배 장도) 그대로.
방패(kind 'shield'): myeongpum_assets에 방패 길이 없어 tools/baram_shield_worn.py의 길 — 넥슨 아바타 서버가 그 방패를 든 맨몸에서 맨몸을 빼
방패 조각만, 클래식 사각방패에 대한 자리를 연 사각방패(7202)의 프레임마다 자리에, 몸 앞/뒤는 원작 브리트라한의방패 코디(9991063)의 것을 빌림.
줄이기는 myeongpum_assets.pixel_down(섞지 않는 도트 줄임)과 sinsu_worn.touch_up(연과 같은 1px 외곽선). 그리기 없음.
tools/repack_from_apk.py ycape_add()가 yroute_gear_add를 ymp_add와 같은 꼴로 합친다. 그림은 저장소에 넣지 않는다.
"""
import io
import json
import os
import sys
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import myeongpum_assets as mp  # noqa: E402
import sinsu_worn as sw  # noqa: E402

mp.CFG = os.path.join(HERE, 'route_gear.json')
mp.OUT = 'yroute_gear_add'

SHIELD_CLASSES = ['warrior', 'rogue', 'mage', 'poet']  # 방패 드는 넷 (모두 전사 몸틀)
SHIELD_REF = '사각방패'  # 두 게임에 다 있는 방패: 손 자리의 기준
YEON_REF = '7202'  # 연 전사의 사각방패 레이어
SIDE_PAIR = 'c9991063'  # 몸 앞/뒤를 빌리는 코디 방패 (원작 브리트라한의방패, tools/baram_shield_worn.py)
SHIELD_SCALE = 0.55  # 클래식 몸·사각방패와 연 몸·사각방패의 비 (baram_shield_worn.SCALE)
CD = {'down': 2, 'up': 0, 'side': 3}


def shield_key(name):
    return 'sh_' + ('bare' if not name else ''.join(f'{ord(c):x}' for c in name))


def shield_raw(gear, name, cd):
    return os.path.join(gear, 'sinsu_worn', 'raw', f'{shield_key(name)}_{cd}.png')


def fetch(gear):
    """myeongpum_assets.fetch for every piece but the shields; the helmets again without ha=1 (as tools/champ_assets.py fetch:
    the server's ha=1 draws the hair over a full helmet); the shields held, standing, three ways (baram_shield_worn's address)."""
    cfg = mp.CFG
    pieces = mp.pieces()
    tmp = os.path.join(gear, mp.OUT, 'work')
    os.makedirs(tmp, exist_ok=True)
    rest = os.path.join(tmp, 'fetch.json')
    json.dump({k: v for k, v in pieces.items() if v['kind'] != 'shield'}, open(rest, 'w', encoding='utf-8'), ensure_ascii=False)
    mp.CFG = rest
    try:
        raw = mp.fetch(gear)
    finally:
        mp.CFG = cfg
    for c in pieces.values():
        if c['kind'] != 'helmet':
            continue
        for cd in range(4):
            for mt in (1, 2, 3, 4):
                p = os.path.join(raw, f"{sw.rawkey(c['item'])}_{cd}_{mt}.gif")
                if os.path.exists(p + '.ha0'):
                    continue
                with urllib.request.urlopen(f"{sw.COORDI}?cd={cd}&mt={mt}&ha=0&bt=0&pi={urllib.parse.quote(c['item'])}", timeout=40) as r:
                    data = r.read()
                if data.startswith(b'GIF'):
                    open(p, 'wb').write(data)
                    open(p + '.ha0', 'wb').close()  # (done: not asked again)
    names = [None, SHIELD_REF] + sorted({c['item'] for c in pieces.values() if c['kind'] == 'shield'})
    for n in names:
        for cd in sorted(set(CD.values())):
            p = shield_raw(gear, n, cd)
            if os.path.exists(p) and os.path.getsize(p):
                continue
            q = f'{sw.COORDI}?sc=&mt=0&bt=0&ha=0&cd={cd}' + (f'&pi={urllib.parse.quote(n)}' if n else '')
            with urllib.request.urlopen(q, timeout=40) as r:
                data = r.read()
            open(p, 'wb').write(data)
            print(p, len(data))


def _cut(a, bare):
    """a의 맨몸과 다른 픽셀만 (든 방패의 제 픽셀)."""
    a, b = np.array(a), np.array(bare)
    m = (np.abs(a.astype(int) - b.astype(int)).sum(-1) > 0) & (a[..., 3] > 0)
    out = np.zeros_like(a)
    out[m] = a[m]
    return Image.fromarray(out)


def _center(bb):
    return ((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2)


def _shrink(im):
    a = mp.pixel_down(np.array(im.convert('RGBA')), SHIELD_SCALE)
    return Image.fromarray(sw.touch_up(a, 'wings'))


def shields(gear, src, only=None):
    """The shield pieces: worn/mp_<key>_shield.webp and their index entries for the four shield classes."""
    man = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf-8'))
    ci = json.load(open(os.path.join(src, 'ycostume', 'index.json'), encoding='utf-8'))
    H = man['yhero2']['warrior']
    cw, ch = H['cell']
    fx, fy = H['foot']
    pside = ci['files'][ci['layers']['warrior']['shield'][SIDE_PAIR]][6]
    rim = Image.open(os.path.join(src, 'yhero2', H['layers']['shield'][YEON_REF]['file'])).convert('RGBA')
    hand = {}
    for name, a in H['anims'].items():
        for f in range(a['n']):
            bb = rim.crop((f * cw, a['row'] * ch, (f + 1) * cw, (a['row'] + 1) * ch)).getbbox()
            if bb:
                hand[(name, f)] = _center(bb)
    for name, a in H['anims'].items():
        d = name.split('_')[-1]
        for f in range(a['n']):
            if (name, f) not in hand and f'walk_{d}' in H['anims']:
                hand[(name, f)] = hand.get((f'walk_{d}', 0))
    img = lambda n, cd: Image.open(shield_raw(gear, n, cd)).convert('RGBA')  # noqa: E731
    ref_c = {cd: _center(_cut(img(SHIELD_REF, cd), img(None, cd)).getbbox()) for cd in set(CD.values())}
    rows = sorted(H['anims'], key=lambda k: H['anims'][k]['row'])
    nrow = max(H['anims'][k]['row'] for k in rows) + 1
    ncol = max(H['anims'][k]['n'] for k in rows)
    dst = os.path.join(gear, mp.OUT, 'worn')
    os.makedirs(dst, exist_ok=True)
    ip = os.path.join(dst, 'index.json')
    out = json.load(open(ip, encoding='utf-8')) if os.path.exists(ip) else {}
    for key, conf in mp.pieces().items():
        if conf['kind'] != 'shield' or (only and key not in only):
            continue
        piece = {}
        for d, cd in CD.items():
            c = _cut(img(conf['item'], cd), img(None, cd))
            bb = c.getbbox()
            cx, cy = _center(bb)
            rx, ry = ref_c[cd]
            piece[d] = (_shrink(c.crop(bb)), (cx - rx) * SHIELD_SCALE, (cy - ry) * SHIELD_SCALE)
        placed, side = {}, [''] * nrow
        for name in rows:
            a = H['anims'][name]
            d = name.split('_')[-1]
            s = ''
            for f in range(a['n']):
                code = pside[a['row']][f] if a['row'] < len(pside) and f < len(pside[a['row']]) else '.'
                if code not in 'fb' or d not in piece or not hand.get((name, f)):
                    s += '.'
                    continue
                im, ox, oy = piece[d]
                hx, hy = hand[(name, f)]
                placed[(name, f)] = (im, round(hx + ox - im.width / 2 - fx), round(hy + oy - im.height / 2 - fy))
                s += code
            side[a['row']] = s
        allp = list(placed.values())
        x0 = min(x for _, x, _ in allp)
        y0 = min(y for _, _, y in allp)
        x1 = max(x + im.width for im, x, _ in allp)
        y1 = max(y + im.height for im, _, y in allp)
        W, Hh = x1 - x0, y1 - y0
        sheet = Image.new('RGBA', (W * ncol, Hh * nrow))
        for (name, f), (im, x, y) in placed.items():
            sheet.alpha_composite(im, (f * W + x - x0, H['anims'][name]['row'] * Hh + y - y0))
        fn = f'mp_{key}_shield.webp'
        buf = io.BytesIO()
        sheet.save(buf, 'WEBP', lossless=True, method=6, quality=100)
        open(os.path.join(dst, fn), 'wb').write(buf.getvalue())
        for cls in SHIELD_CLASSES:
            out.setdefault(cls, {})[f'mp_{key}'] = {'kind': 'shield', 'file': 'sinsu/' + fn, 'cols': ncol, 'cell': [W, Hh],
                                                    'foot': [-x0, -y0], 'side': side}
        print(key, 'shield cell', W, Hh, 'bytes', len(buf.getvalue()))
    json.dump(out, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def worn(gear, src, *argv):
    """myeongpum_assets.worn (--hd=2) for the costume, head and back pieces, then the shields (their index entries merged)."""
    only = next((set(a.split('=', 1)[1].split(',')) for a in argv if a.startswith('--pieces=')), None)
    keys = [k for k, c in mp.pieces().items() if c['kind'] != 'shield' and (not only or k in only)]
    if keys:
        mp.worn(gear, src, '--hd=2', '--pieces=' + ','.join(keys))
    shields(gear, src, only)


if __name__ == '__main__':
    args = [a for a in sys.argv if not a.startswith(('--cfg=', '--out='))]
    for a in sys.argv:
        if a.startswith('--cfg='):
            mp.CFG = os.path.abspath(a.split('=', 1)[1])
        if a.startswith('--out='):
            mp.OUT = a.split('=', 1)[1]
    if len(args) < 3 or args[1] not in ('fetch', 'worn', 'icons', 'sheet'):
        sys.exit(__doc__)
    {'worn': worn, 'icons': mp.icons, 'sheet': mp.sheet, 'fetch': fetch}[args[1]](*args[2:])
