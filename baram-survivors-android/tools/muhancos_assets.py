#!/usr/bin/env python3
"""무한장 전용 외형의 발밑 빛 (2026-12-07, 사용자 "무한장 전용 외형 보상 … 스타일룸도 찾아봐"): 원작 스타일룸의 신발 칸 효과 아이템.

    muhancos_assets.py fetch GEAR_DIR      원작 착용 렌더(앞모습 서기, cd 2 mt 1) 와 맨몸 → GEAR_DIR/ymuhancos_add/raw/
    muhancos_assets.py build GEAR_DIR      → GEAR_DIR/ymuhancos_add/<key>.webp (여섯 칸 가로 한 장) + index.json
    muhancos_assets.py sheet GEAR_DIR OUT  모아 보기

원작: https://avatar.baram.nexon.com/Coordi/RenderAvatar/M?pi=<아이템>&cd=2&mt=1&ha=1&bt=0 (tools/sinsu_worn.py와 같은 주소).
아이템은 tools/muhancos.json. 그 아이템을 입은 렌더와 맨몸 렌더가 다른 픽셀 = 그 효과의 제 픽셀(몸에 가린 곳은 원작에서도 가린 곳이라,
게임에서 영웅을 그 위에 그리면 같은 자리가 가려진다). 원작 맨몸의 발바닥 가운데를 발점으로, 연 영웅 키에 맞춰 K배로 줄인다
(tools/myeongpum_assets.pixel_down: 섞지 않는 도트 줄임, 가는 반짝임이 사라지지 않게 COVER를 낮게). 무손실 WebP.
index.json {key: {file, n, w, h, foot: [x, y], ms, item}}. tools/repack_from_apk.py ymuhancos_add()가 assets/ymhcos/에 합친다.
그림은 저장소에 넣지 않는다.
"""
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image, ImageSequence

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

CFG = os.path.join(HERE, 'muhancos.json')
OUT = 'ymuhancos_add'
COORDI = 'https://avatar.baram.nexon.com/Coordi/RenderAvatar/M'
K = 0.56      # 원작 렌더 → 연 영웅 크기 (tools/myeongpum_assets.py 리터치 주석의 연 키 약 0.56배)
COVER = 0.2   # 줄인 한 칸이 이만큼 그려졌으면 불투명 (가는 반짝임까지)
DIFF = 24     # 맨몸과 이만큼(RGB 합) 넘게 다르면 효과의 픽셀


def pieces():
    return {k: v for k, v in json.load(open(CFG, encoding='utf-8')).items() if not k.startswith('_')}


def raw_path(gear, item):
    return os.path.join(gear, OUT, 'raw', (item.encode('utf-8').hex()[:40] if item else 'naked') + '.gif')


def fetch(gear):
    os.makedirs(os.path.join(gear, OUT, 'raw'), exist_ok=True)
    for item in [None] + [c['item'] for c in pieces().values() if c.get('item')]:
        p = raw_path(gear, item)
        if os.path.exists(p):
            continue
        q = '?cd=2&mt=1&ha=1&bt=0' + (f'&pi={urllib.parse.quote(item)}' if item else '')
        for attempt in range(3):
            try:
                with urllib.request.urlopen(COORDI + q, timeout=40) as r:
                    data = r.read()
                if not data.startswith(b'GIF'):
                    raise ValueError('not a GIF')
                break
            except Exception:  # noqa: BLE001 - retried
                if attempt == 2:
                    raise
                time.sleep(2)
        open(p, 'wb').write(data)
        print(p, len(data))


def frames(p):
    return [np.asarray(f.convert('RGBA')) for f in ImageSequence.Iterator(Image.open(p))]


def ext_strip(gear, c):
    """CC0 외부 오라(GEAR_DIR/ext_cc0/<팩>/…, 출처와 라이선스는 docs/ext_assets.md): 격자 한 장(grid 칸 크기, n 칸)을 모든 칸의
    그린 곳을 합친 상자로 잘라 띠로. 발점 foot은 원래 칸 기준 → 자른 칸 기준."""
    im = np.asarray(Image.open(os.path.join(gear, 'ext_cc0', c['ext'])).convert('RGBA'))
    g, n = int(c['grid']), int(c['n'])
    cols = im.shape[1] // g
    fr = [im[(i // cols) * g:(i // cols + 1) * g, (i % cols) * g:(i % cols + 1) * g] for i in range(n)]
    on = np.any([f[..., 3] > 8 for f in fr], 0)
    ys, xs = np.nonzero(on)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    w, h = x1 - x0, y1 - y0
    strip = Image.new('RGBA', (w * n, h))
    for i, f in enumerate(fr):
        strip.paste(Image.fromarray(np.ascontiguousarray(f[y0:y1, x0:x1])), (i * w, 0))
    ft = c.get('foot', [g // 2, g])
    return {'cell': [w, h], 'n': n, 'ms': int(c.get('ms', 60)), 'add': False, 'anchor': [ft[0] - x0, ft[1] - y0]}, strip


def yeon_piece(gear, key, c):
    """연 원본의 발밑 오라(2026-12-10, 사용자 "안쓴 오라 같은건 그 무한장 꾸미기 발밑에 뜨는 오라중에 … 대체해도 좋을듯"):
    tools/yeon_skills.py가 FXs.unity3d의 프리팹(tools/yeon_auras.json)을 그린 띠(GEAR_DIR/ext_yeon_aura/<이름>.png + index.json)를
    k배로 줄이거나 늘려 같은 꼴(여러 칸 가로 한 장)로. 가산 효과(검은 바탕)는 밝기를 알파로 바꿔 두고 add: 게임이 더해 그린다."""
    if c.get('ext'):
        meta, im = ext_strip(gear, c)
    else:
        src = os.path.join(gear, 'ext_yeon_aura')
        meta = json.load(open(os.path.join(src, 'index.json'), encoding='utf-8'))[c['yeon']]
        im = Image.open(os.path.join(src, c['yeon'] + '.png')).convert('RGBA')
    if c.get('foot') and not c.get('ext'):  # (연 프리팹의 원점이 발이 아닌 것: 문파전 승리 버프는 원점이 고리 위)
        meta = {**meta, 'anchor': c['foot']}
    (cw, ch), n, k = meta['cell'], meta['n'], float(c.get('k', 1))
    a = np.asarray(im).astype(np.float32)
    if meta['add']:
        m = a[..., :3].max(-1)
        a[..., 3] = m
        a[..., :3] = np.where(m[..., None] > 0, a[..., :3] * 255 / np.maximum(m[..., None], 1), 0)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
    w, h = max(1, round(cw * k)), max(1, round(ch * k))
    sheet = Image.new('RGBA', (w * n, h))
    for i in range(n):
        sheet.paste(im.crop((i * cw, 0, (i + 1) * cw, ch)).resize((w, h), Image.LANCZOS), (i * w, 0))
    fn = f'{key}.webp'
    sheet.save(os.path.join(gear, OUT, fn), 'WEBP', lossless=True, method=4)
    print(key, c.get('yeon') or c['ext'], w, h, n)
    return {'file': fn, 'n': n, 'w': w, 'h': h, 'foot': [round(meta['anchor'][0] * k), round(meta['anchor'][1] * k)],
            'ms': int(c.get('ms', meta['ms'])), 'item': c.get('name', c.get('yeon')), 'add': bool(meta['add'])}


def build(gear):
    import myeongpum_assets as mp
    naked = frames(raw_path(gear, None))
    op = naked[0][..., 3] > 0
    ys, xs = np.nonzero(op)
    foot = (int(round(xs.mean())), int(ys.max()))  # 원작 맨몸의 발바닥 가운데
    idx = {}
    for key, c in pieces().items():
        if c.get('yeon') or c.get('ext'):
            idx[key] = yeon_piece(gear, key, c)
            continue
        fr = frames(raw_path(gear, c['item']))
        cut = []
        for i, f in enumerate(fr):
            b = naked[i % len(naked)]
            d = np.abs(f[..., :3].astype(int) - b[..., :3].astype(int)).sum(-1)
            m = (f[..., 3] > 0) & ((b[..., 3] == 0) | (d > DIFF))
            a = f.copy()
            a[~m] = 0
            cut.append(a)
        on = np.any([a[..., 3] > 0 for a in cut], 0)
        ys, xs = np.nonzero(on)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        small = [mp.pixel_down(np.ascontiguousarray(a[y0:y1, x0:x1]), K, cover=COVER) for a in cut]
        h, w = small[0].shape[:2]
        sheet = np.zeros((h, w * len(small), 4), np.uint8)
        for i, s in enumerate(small):
            sheet[:, i * w:(i + 1) * w] = s
        fn = f'{key}.webp'
        Image.fromarray(sheet).save(os.path.join(gear, OUT, fn), 'WEBP', lossless=True, method=4)
        idx[key] = {'file': fn, 'n': len(small), 'w': w, 'h': h, 'foot': [round((foot[0] - x0) * K), round((foot[1] - y0) * K)], 'ms': 180, 'item': c['item']}
        print(key, c['item'], w, h, len(small))
    json.dump(idx, open(os.path.join(gear, OUT, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def sheet(gear, outp, scale=3):
    idx = json.load(open(os.path.join(gear, OUT, 'index.json'), encoding='utf-8'))
    W = sum(v['w'] + 8 for v in idx.values())
    H = max(v['h'] for v in idx.values())
    out = Image.new('RGBA', (W, H), (40, 34, 30, 255))
    x = 0
    for v in idx.values():
        im = Image.open(os.path.join(gear, OUT, v['file'])).crop((0, 0, v['w'], v['h']))
        out.paste(im, (x, H - v['h']), im)
        x += v['w'] + 8
    out.resize((W * scale, H * scale), Image.NEAREST).save(outp)


if __name__ == '__main__':
    {'fetch': fetch, 'build': build, 'sheet': sheet}[sys.argv[1]](*sys.argv[2:])
