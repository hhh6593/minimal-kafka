#!/usr/bin/env python3
"""불멸 용무기 셋 다시 (2026-12-05, 사용자): 원작에 그 무기 종류의 불멸이 없는 세 직업은 엉뚱한 모양의 원작 불멸(격투가 불멸용비겸 — 낫,
도깨비 불멸용설도, 무사 불멸용겸봉)을 빌려 들었다. 이제 그 직업 자신의 용무기 제십 그림을 검게 칠한 것:
  격투가 용비제십권갑 → 불멸용비권갑 (갈퀴 = 붉은·주황 발톱을 검게)
  도깨비 용린제십퇴   → 불멸용린퇴   (붉은 곳을 검게)
  무사   용무제십창   → 불멸용무창   (붉은 곳을 검게)
손에 든 레이어(모든 방향·동작의 칸, 몸 앞 weapon과 몸 뒤 wback 둘 다)와 아이콘에 같은 칠 — 보이는 것 = 때리는 것.

    bulmyeol_assets.py build GEAR_DIR SRC_ASSETS          → GEAR_DIR/ybul_add/ (worn/ 레이어, gicon/ 아이콘, index.json)
    bulmyeol_assets.py sheet GEAR_DIR SRC_ASSETS OUT.png  전후 모아 보기(직업 × 아이콘·서기·걷기·공격, 위 줄 전 / 아래 줄 후)

SRC_ASSETS: 연 영웅 레이어가 있는 www의 assets(매니페스트 yhero2의 용무기 제십 레이어 — 직업 map 'dragon10' — 와 yitemicon의 그 아이콘).

칠(blacken): 불투명(알파 200 이상)하고 채도 0.45 넘고 밝기 0.25 넘는 붉은 픽셀(색조 RED: 340~18도; 격투가는 발톱의 주황까지 340~34도)만, 연 영웅의
살색(sinsu_worn.skin_yeon: 쥔 손)은 빼고. 그 픽셀의 밝기 v를 0.06 + 0.32·v의 거의 검정(살짝 차가운 회흑)으로 — 명암과 하이라이트는 남고, 외곽선(이미
어두움)과 금·흰 장식, 휘두를 때의 반투명 핏빛 자국(알파 200 아래: 불멸의 핏빛 오러와 같은 결)은 그대로.
격투가의 붉은 눈(가운데 구슬)은 발톱이 아니라 남긴다: 흰 하이라이트(밝기 0.85 넘고 채도 0.3 아래)에서 2px 안의 붉은 픽셀은 칠하지 않음.

out: ybul_add/worn/bul_<직업>.webp·bul_<직업>_wb.webp + index.json {직업: {weapon: meta, wback: meta}} (meta: 제십 레이어의 것, file만 sinsu/…),
gicon/<hex>.png(두 배) + index.json {이름: 파일}. tools/repack_from_apk.py ybul_add()가 영웅 레이어 "s_sh_bulmyeol_<직업>"(weapon·wback)과 아이콘을
갈아 끼운다(ysahyung_add 뒤). 이름은 web/js/sahyung.js BULMYEOL_PIC. 그림은 저장소에 넣지 않는다.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sinsu_worn as sw  # noqa: E402

OUT = 'ybul_add'
# 직업: (새 이름 = 아이콘 이름, 붉은 색조 범위 [from, to] 도 — 0을 넘어 감, 구슬 남기기)
CLASSES = {
    'monk': ('불멸용비권갑', (340, 34), True),
    'dokkaebi': ('불멸용린퇴', (340, 18), False),
    'lancer': ('불멸용무창', (340, 18), False),
}


def hsv(a):
    rgb = a[..., :3].astype(float) / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn + 1e-9
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-9), 0)
    return h, s, mx


def mask(a, hr, keep_eye):
    """칠할 픽셀 (설명은 모듈 머리말)."""
    from scipy import ndimage
    h, s, v = hsv(a)
    lo, hi = hr
    inh = (h >= lo) | (h <= hi)
    m = (a[..., 3] >= 200) & inh & (s > 0.45) & (v > 0.25) & ~sw.skin_yeon(a)
    if keep_eye:
        hl = (a[..., 3] >= 200) & (v > 0.85) & (s < 0.3)
        m &= ~ndimage.binary_dilation(hl, iterations=2)
    return m


def blacken(a, hr, keep_eye):
    a = a.copy()
    m = mask(a, hr, keep_eye)
    _, _, v = hsv(a)
    k = 0.06 + 0.32 * v
    for i, t in enumerate((0.92, 0.9, 1.0)):
        a[..., i] = np.where(m, np.clip(k * t * 255, 0, 255), a[..., i]).astype(np.uint8)
    return a, int(m.sum())


def sources(src):
    man = json.load(open(os.path.join(src, 'manifest.json'), encoding='utf-8'))
    out = {}
    for c in CLASSES:
        H = man['yhero2'][c]
        v = H['map']['weapon']['dragon10']
        out[c] = {'H': H, 'layers': {k: H['layers'][k][v] for k in ('weapon', 'wback') if v in H['layers'].get(k, {})},
                  'icon': os.path.join(src, 'yitemicon', man['yitemicon'][c]['weapon']['dragon10'])}
    return out


def build(gear, src):
    dst = os.path.join(gear, OUT)
    for sub in ('worn', 'gicon'):
        os.makedirs(os.path.join(dst, sub), exist_ok=True)
    idx, gi, total = {}, {}, 0
    for c, s in sources(src).items():
        name, hr, eye = CLASSES[c]
        for kind, meta in s['layers'].items():
            a = np.asarray(Image.open(os.path.join(src, 'yhero2', meta['file'])).convert('RGBA'))
            b, n = blacken(a, hr, eye)
            fn = f'bul_{c}' + ('_wb' if kind == 'wback' else '') + '.webp'
            Image.fromarray(b).save(os.path.join(dst, 'worn', fn), 'WEBP', lossless=True, method=6, quality=100)
            size = os.path.getsize(os.path.join(dst, 'worn', fn))
            total += size
            idx.setdefault(c, {})[kind] = {**{k: v for k, v in meta.items() if k != 'name'}, 'file': 'sinsu/' + fn, 'from': meta.get('name')}
            print(c, kind, meta.get('name'), 'pixels blackened', n, 'bytes', size)
        a = np.asarray(Image.open(s['icon']).convert('RGBA'))
        b, n = blacken(a, hr, eye)
        fn = name.encode('utf-8').hex() + '.png'
        # (연 아이콘 32px을 두 배 최근접으로: 다른 불멸·원작 아이콘(64px 틀)과 같은 크기)
        ic = Image.fromarray(b)
        ic.resize((ic.width * 2, ic.height * 2), Image.NEAREST).save(os.path.join(dst, 'gicon', fn), optimize=True)
        gi[name] = fn
        print(c, 'icon', name, 'pixels blackened', n)
    json.dump(idx, open(os.path.join(dst, 'worn', 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(gi, open(os.path.join(dst, 'gicon', 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('total bytes', total)


def sheet(gear, src, outp, scale=4):
    """직업마다 두 줄(전: 제십 그대로, 후: 칠한 것): 아이콘, 서기 앞, 걷기 옆, 공격 앞·옆·뒤 — 연 영웅 몸·머리 위에, 연 순서로."""
    views = [('idle_down', 0), ('walk_side', 1), ('atk_down', 1), ('atk_side', 1), ('atk_side', 2), ('atk_up', 1)]
    CW, CH = 96, 96
    S = sources(src)
    img = Image.new('RGBA', ((len(views) + 1) * CW + 60, len(S) * 2 * CH), (64, 70, 64, 255))
    d = ImageDraw.Draw(img)
    after = json.load(open(os.path.join(gear, OUT, 'worn', 'index.json'), encoding='utf-8'))
    gi = json.load(open(os.path.join(gear, OUT, 'gicon', 'index.json'), encoding='utf-8'))
    for ci, (c, s) in enumerate(S.items()):
        H = s['H']
        for row in (0, 1):
            y = (ci * 2 + row) * CH
            d.text((2, y + 2), c + (' 후' if row else ' 전'), fill=(255, 230, 120))
            ic = Image.open(os.path.join(gear, OUT, 'gicon', gi[CLASSES[c][0]]) if row else s['icon']).convert('RGBA')
            if not row:
                ic = ic.resize((ic.width * 2, ic.height * 2), Image.NEAREST)
            img.alpha_composite(ic, (60 + (CW - ic.width) // 2, y + (CH - ic.height) // 2))
            for vi, (an, f) in enumerate(views):
                a = H['anims'][an]
                f = min(f, a['n'] - 1)
                canvas = Image.new('RGBA', (CW, CH))
                foot = (CW // 2, CH - 14)
                cw, ch = H['cell']
                fx, fy = H['foot']
                for kind in (a.get('z') or [[]])[f]:
                    if kind in ('weapon', 'wback'):
                        if kind not in s['layers']:
                            continue
                        p = os.path.join(gear, OUT, 'worn', os.path.basename(after[c][kind]['file'])) if row else os.path.join(src, 'yhero2', s['layers'][kind]['file'])
                    elif kind in ('body', 'head'):
                        p = os.path.join(src, 'yhero2', H['layers'][kind]['base']['file'])
                    else:
                        continue
                    im = Image.open(p).convert('RGBA')
                    cell = im.crop((f * cw, a['row'] * ch, (f + 1) * cw, (a['row'] + 1) * ch))
                    lay = Image.new('RGBA', (CW, CH))
                    lay.paste(cell, (foot[0] - fx, foot[1] - fy))
                    canvas.alpha_composite(lay)
                img.alpha_composite(canvas, (60 + (vi + 1) * CW, y))
            if row:
                d.line((0, y + CH - 1, img.width, y + CH - 1), fill=(20, 20, 20))
    img = img.resize((img.width * scale // 2, img.height * scale // 2), Image.NEAREST)
    img.save(outp)
    print(outp, img.size)


if __name__ == '__main__':
    {'build': build, 'sheet': sheet}[sys.argv[1]](*sys.argv[2:])
