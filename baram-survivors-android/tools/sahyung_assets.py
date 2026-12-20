#!/usr/bin/env python3
"""사흉수 확장 (2026-11-28)의 그림: 바람의나라 공식 사흉수 소개 페이지의 몬스터 움직임 그림, 원작 아이템 그림.

    sahyung_assets.py units NX_DIR GEAR_DIR            몬스터 14종 중 13종 → GEAR_DIR/ysahyung_add/yunit/
    sahyung_assets.py worn GEAR_DIR YHERO2_SRC [--quick] [--pieces=a,b] [--hd=2]  원작 GM 무기를 연 영웅 손에 → GEAR_DIR/ysahyung_add/worn/
    sahyung_assets.py icons GEAR_DIR [REF_DIR]          무기·방어구 아이템 그림(원작 렌더) → GEAR_DIR/ysahyung_add/gicon/

NX_DIR: https://ssl.nexon.com/s2/game/Baram/2019/event/1219_intro_22B7A45937F57F8D/ 의 움직이는 그림
gif_<s>-<n>.gif (넥슨 공식 게임 속 몬스터 그림, 300 px 캔버스에 원작 픽셀 두 배). 페이지의 이름표:
1-1 단석마괴, 1-2 사령랑, 1-3 신라방패병, 1-4 신라악사, 1-5 조사술사, 1-6·1-7 (이름표는 1-4·1-5를 되풀이 — 그림은
돌 거인과 붉은 심장의 이끼 짐승이라 토우거인·혈목귀라 부름), 2-1 사흉수 혼돈, 2-2 각성한아수라, 2-3 반고(이미 게임에 연의
반고가 있어 쓰지 않음), 2-4 암흑왕, 2-5 사흉수 도철, 2-6 사흉수 궁기, 2-7 사흉수 도올.

units: 각 그림을 프레임으로 풀어, 서 있기(걷기로도 씀)·공격·쓰러짐 줄을 골라(UNITS: 프레임 번호, 눈으로 고름) 게임 속
크기(×0.5)의 자리(칸·발·상자)를 잡고, 연 유닛과 같은 꼴의 시트로 묶는다. (외부 리소스 화질 점검 2026-11-28: 그림은 두 배로 키운
것이 아니라 300 px 캔버스에 그린 제 픽셀이다 — 2×2 블록이 고른 곳은 13~40%뿐. 그래서 시트는 줄이지 않은 원래 픽셀로 두고
매니페스트 hd: 2(시트 px = 게임 px × 2)로 그린다 — 보스(배율 1.5~1.9)가 반으로 줄인 그림을 최근접으로 키운 덩이가 아니라
제 픽셀에 가깝게 보인다. 칸·발·w·h는 게임 px 그대로.)
줄마다 한 동작(아래 방향만 — 그림이 정면뿐이라 위·옆도 그 줄을 씀: game.js yunitRowsOf), 모든 프레임이 같은 발 자리에 선다.
공격·쓰러짐 프레임의 효과는 몸 상자 둘레 반 칸까지만(prepare_assets.py repack_unit과 같은 규칙). 시트는 무손실 WebP.
out: yunit/<id>.webp + index.json {id: {cell, foot, anims, cols, name, ext}}, mon/<id>.png(카드·도감 그림: 첫 프레임).

worn: tools/sahyung_worn.json의 무기를 tools/sinsu_worn.py 그대로(넥슨 아바타 서버의 원작 착용 렌더 → 연 영웅의 손)
GEAR_DIR/ysahyung_add/worn/ 에 만든다. YHERO2_SRC는 연 영웅 레이어가 있는 www의 assets(매니페스트 yhero2와 yhero2/):
sinsu_worn.py가 읽는 GEAR_DIR/yhero2/index.json을 그 매니페스트로 만들고 그림은 링크로 둔다. 레이어는 무손실 WebP로.

icons: 무기(직업별)·방어구의 원작 아이템 그림(https://avatar.baram.nexon.com/Item/Render/<이름>)을 tools/fetch_icons.py의
normalise()로 연 아이콘 틀에 맞춰 gicon/<hex>.png + index.json {이름: 파일} (game.js nameIcon·picture가 이름으로 찾음).
이름은 web/js/items.js sahyungPictures()에서.

tools/repack_from_apk.py의 ysahyung_add()가 이 폴더를 www에 합친다. 그림은 저장소에 넣지 않는다.
"""
import glob
import json
import os
import subprocess
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

# id: (gif, 이름, 걷기(서 있기 반복), 공격, 쓰러짐, 배율, 걷기 ms, 공격 ms)
UNITS = {
    'sh_danseok': ('1-1', '단석마괴', list(range(0, 8)), [11, 12, 13], [42, 43, 44], 0.5, 150, 110),
    'sh_saryeong': ('1-2', '사령랑', list(range(0, 8)), [11, 12, 13, 14], [27, 28, 31, 33], 0.5, 130, 100),
    'sh_bangpae': ('1-3', '신라방패병', [0, 1, 2, 3], [4, 5, 6, 7], [41, 42], 0.5, 160, 110),
    'sh_aksa': ('1-4', '신라악사', list(range(0, 8)), [47, 48, 49, 50, 51], [71, 73, 75, 77], 0.5, 140, 110),
    'sh_josa': ('1-5', '조사술사', list(range(0, 8)), [10, 11, 12, 13, 14], [27, 28, 29, 30], 0.5, 140, 100),
    'sh_tou': ('1-6', '토우거인', [0, 5, 10, 11], [6, 7, 8], [17, 19, 21, 23], 0.5, 170, 120),
    'sh_hyeolmok': ('1-7', '혈목귀', list(range(0, 8)), [10, 11, 12], [24, 25, 27, 29], 0.5, 140, 110),
    'sh_hondon': ('2-1', '사흉수 혼돈', [0, 1, 2, 3, 4, 5], [6, 7, 8, 9], [13, 14, 15, 16], 0.5, 150, 110),
    'sh_asura': ('2-2', '각성한 아수라', [0, 1, 2, 3], [9, 10, 11, 12, 13], [16, 17, 18, 19], 0.5, 170, 100),
    'sh_amheuk': ('2-4', '암흑왕', [0, 1, 2, 3, 4, 5], [6, 7, 8, 9], [10], 0.5, 160, 110),
    'sh_docheol': ('2-5', '사흉수 도철', [0, 1, 2, 3, 4, 5, 7], [8, 9, 10], [11, 12, 14, 16], 0.5, 150, 110),
    'sh_gungi': ('2-6', '사흉수 궁기', list(range(0, 8)), [10, 11, 12, 13, 14], [30, 31, 32, 34], 0.5, 140, 100),
    'sh_doul': ('2-7', '사흉수 도올', list(range(0, 8)), [11, 12, 13, 14], [24, 25], 0.5, 150, 110),
}


def frames(path):
    im = Image.open(path)
    out, i = [], 0
    try:
        while True:
            out.append(im.convert('RGBA').copy())
            i += 1
            im.seek(i)
    except EOFError:
        pass
    return out


def half(im, k):
    """원작 픽셀로: 두 배로 키운 그림을 k로 줄이고(색은 알파로 미리 곱해 테두리가 검게 번지지 않게), 반투명 가장자리는 0/255로."""
    import numpy as np
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3:4] / 255.0
    pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    chans = [Image.fromarray(pm[..., c]).resize((w, h), Image.BOX) for c in range(4)]
    r = np.stack([np.asarray(c) for c in chans], -1)
    A = r[..., 3:4]
    rgb = np.where(A > 0, r[..., :3] / np.maximum(A, 1e-3) * 255.0, 0)
    alpha = np.where(A[..., 0] >= 110, 255, 0)
    out = np.concatenate([np.clip(rgb, 0, 255), alpha[..., None]], -1).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


HD = 2  # 시트 px / 게임 px (그림의 원래 픽셀 = 게임 크기의 두 배)


def full(im):
    """원래 픽셀 그대로, 반투명 가장자리만 0/255로 (half와 같은 규칙)."""
    a = im.getchannel('A').point(lambda v: 255 if v >= 110 else 0)
    out = im.copy()
    out.putalpha(a)
    return out


def bbox_union(ims):
    b = None
    for f in ims:
        bb = f.getchannel('A').getbbox()
        if bb:
            b = bb if b is None else (min(b[0], bb[0]), min(b[1], bb[1]), max(b[2], bb[2]), max(b[3], bb[3]))
    return b


def units(nx, gear):
    out = os.path.join(gear, 'ysahyung_add', 'yunit')
    mon = os.path.join(gear, 'ysahyung_add', 'mon')
    os.makedirs(out, exist_ok=True)
    os.makedirs(mon, exist_ok=True)
    idx = {}
    for uid, (g, name, walk, atk, dead, k, wms, ams) in UNITS.items():
        fr = frames(os.path.join(nx, f'gif_{g}.gif'))
        small = {i: half(fr[i], k) for i in sorted(set(walk + atk + dead))}
        rows = {'walk_down': walk, 'idle_down': walk[:1], 'atk_down': atk, 'dead': dead}
        body = bbox_union([small[i] for i in walk])
        allb = bbox_union([small[i] for i in walk + atk + dead])
        bw, bh = body[2] - body[0], body[3] - body[1]
        lim = (body[0] - bw // 2, body[1] - bh // 2, body[2] + bw // 2, body[3] + bh // 4)
        x0, y0 = max(allb[0], lim[0], 0), max(allb[1], lim[1], 0)
        x1, y1 = min(allb[2], lim[2]) + 1, min(allb[3], lim[3]) + 1
        cw, ch = x1 - x0, y1 - y0
        # 발: 서 있는 몸의 아래 가운데 (모든 프레임이 그 점에 선다)
        foot = [(body[0] + body[2]) // 2 - x0, body[3] - y0 - 2]
        cols = max(len(v) for v in rows.values())
        # (시트는 원래 픽셀: 칸 하나 = 게임 칸 × HD, 자르는 상자도 × HD — 게임 px의 자리와 꼭 맞음)
        sheet = Image.new('RGBA', (cols * cw * HD, len(rows) * ch * HD))
        anims = {}
        for r, (an, ids) in enumerate(rows.items()):
            for c, i in enumerate(ids):
                sheet.paste(full(fr[i]).crop((x0 * HD, y0 * HD, x1 * HD, y1 * HD)), (c * cw * HD, r * ch * HD))
            anims[an] = {'row': r, 'n': len(ids), 'ms': {'walk_down': wms, 'idle_down': 1001, 'atk_down': ams, 'dead': 220}[an]}
        sheet.save(os.path.join(out, uid + '.webp'), 'WEBP', lossless=True, method=6)
        pic = small[walk[0]].crop(body)
        # 카드·도감 그림도 원래 픽셀(CSS가 크기를 정함: max-height·contain)
        full(fr[walk[0]]).crop(tuple(v * HD for v in body)).save(os.path.join(mon, uid + '.png'), optimize=True)
        idx[uid] = {'cell': [cw, ch], 'foot': foot, 'anims': anims, 'cols': cols, 'name': name, 'ext': 'webp', 'hd': HD,
                    'foot_w': max(10, pic.width // 2), 'w': pic.width, 'h': pic.height, 'src': f'gif_{g}.gif'}
        print(uid, name, 'cell', cw, ch, 'pic', pic.size, os.path.getsize(os.path.join(out, uid + '.webp')))
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def worn(gear, src, *argv):
    """sinsu_worn.py로 tools/sahyung_worn.json의 무기를 연 영웅에 (fetch → build), 그 레이어를 무손실 WebP로."""
    import sinsu_worn
    work = os.path.join(gear, 'ysahyung_add', 'work')
    h2 = os.path.join(work, 'yhero2')
    os.makedirs(h2, exist_ok=True)
    man = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf-8'))
    json.dump(man['yhero2'], open(os.path.join(h2, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    for cls, H in man['yhero2'].items():
        for kind, vs in H['layers'].items():
            for v, meta in vs.items():
                d = os.path.join(h2, os.path.dirname(meta['file']))
                os.makedirs(d, exist_ok=True)
                p = os.path.join(h2, meta['file'])
                if not os.path.exists(p):
                    os.symlink(os.path.join(src, 'yhero2', meta['file']), p)
    cfg = os.path.join(HERE, 'sahyung_worn.json')
    # (원작 렌더 캐시는 GEAR_DIR/sinsu_worn/raw와 같이 씀: 이미 받은 것은 다시 받지 않는다)
    raw = os.path.join(gear, 'sinsu_worn', 'raw')
    os.makedirs(raw, exist_ok=True)
    wr = os.path.join(work, 'sinsu_worn')
    if not os.path.exists(wr):
        os.symlink(os.path.join(gear, 'sinsu_worn'), wr)
    # --pieces=a,b: 그 무기만 받고(빠른 받기 없이도 다른 113개를 다시 받지 않게: 걸러 낸 설정으로) 그것만 다시 만든다
    want = next((set(a.split('=', 1)[1].split(',')) for a in argv if a.startswith('--pieces=')), None)
    if want:
        allc = json.load(open(cfg, encoding='utf-8'))
        cfg = os.path.join(work, 'pieces.json')
        json.dump({k: v for k, v in allc.items() if k in want or k.startswith('_')}, open(cfg, 'w', encoding='utf-8'), ensure_ascii=False)
    sinsu_worn.fetch(work, cfg, *[a for a in argv if a == '--quick'])
    outd = os.path.join(work, 'built')
    # (--hd=2, 화질 2차: sinsu_worn.build의 두 배 장도 — index 항목의 'hd', 파일은 같은 이름 _hd2)
    sinsu_worn.build(work, cfg, outd, *[a for a in argv if a.startswith(('--pieces=', '--hd='))])
    dst = os.path.join(gear, 'ysahyung_add', 'worn')
    os.makedirs(dst, exist_ok=True)
    idx = json.load(open(os.path.join(outd, 'index.json'), encoding='utf-8'))
    for cls, ps in idx.items():
        for piece, meta in ps.items():
            fn = os.path.basename(meta['file'])
            web = fn[:-4] + '.webp'
            Image.open(os.path.join(outd, fn)).save(os.path.join(dst, web), 'WEBP', lossless=True, method=6)
            meta['file'] = 'sinsu/' + web
            if meta.get('hd'):
                fn2 = os.path.basename(meta['hd']['file'])
                web2 = fn2[:-4] + '.webp'
                Image.open(os.path.join(outd, fn2)).save(os.path.join(dst, web2), 'WEBP', lossless=True, method=6)
                meta['hd']['file'] = 'sinsu/' + web2
    json.dump(idx, open(os.path.join(dst, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('worn layers', sum(len(v) for v in idx.values()))


def icons(gear, refdir=None):
    import fetch_gear
    import fetch_icons
    js = "import('./web/js/items.js').then(m => console.log(JSON.stringify(m.sahyungPictures())))"
    names = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, 'ysahyung_add', 'gicon')
    os.makedirs(out, exist_ok=True)
    # (연 아이콘의 밝기·테두리 기준: REF_DIR — yitemicon/이 있는 www assets — 없으면 GEAR_DIR)
    ref = fetch_icons.reference(refdir or gear)
    idx = {}
    for n in names:
        print(n, fetch_gear.fetch(raw, n)[1])
        p = os.path.join(raw, n + '.png')
        if not os.path.exists(p):
            continue
        im = fetch_icons.normalise(Image.open(p).convert('RGBA'), ref)
        fn = n.encode('utf-8').hex() + '.png'
        im.save(os.path.join(out, fn), optimize=True)
        idx[n] = fn
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('icons', len(idx), '/', len(names))


if __name__ == '__main__':
    {'units': units, 'worn': worn, 'icons': icons}[sys.argv[1]](*sys.argv[2:])
