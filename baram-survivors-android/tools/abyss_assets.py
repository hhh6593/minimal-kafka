#!/usr/bin/env python3
"""심연 개편 (2026-11-28, docs/9cha_rules.md "심연 개편")의 그림: 사용자가 권리자에게 메일로 허락을 받았다는 위에서 본 전투 지도 넷으로
심연의 땅 셋(예배당·지하 감옥·용암 대성당)과 최종 레이드 투기장(피의 제단). 이계의 도시(tools/city_assets.py)와 같은 길:

    abyss_assets.py grounds SRC_DIR GEAR_DIR [--base]   땅 넷(그림 + 걷는 칸 + 빛 지도) → GEAR_DIR/yabyss_add/yhunt/
    abyss_assets.py extras SRC_DIR GEAR_DIR             바닥 넷(지형을 끈 설정)·지도 탭 그림(ui/simyeon.webp: 땅 그림으로 짠 섬 지도)

SRC_DIR (저장소 밖): chapel_darkestmaps.jpg(Darkest Maps), dungeon_rooms.jpg, lava_cathedral_czepeku.jpg(Czepeku), blood_altar.jpg,
(레이드 초상 그림은 빼기로: 바깥 그림을 그대로 붙이지 않음). 워터마크(머리·꼬리 줄)는 자르기(ZONES crop)로 뺀다.

grounds:
  1) 그림마다 '원작 픽셀' 크기로(ZONES scale: 바닥 격자 한 칸 ≈ 게임 한 칸(원작 24 px) 안팎 — 작은 그림은 키우고 큰 것은 줄임),
  2) 중앙값 필터로 JPG 잡티를 누르고(3×3) 살짝 날을 세우고,
  3) 넷이 같은 어두운 붉은 팔레트(넷을 섞어 중앙 분할 112색, 디더 없음 — 밝은 불빛 색은 따로 몫을 줘 살림),
  4) 게임에서 원작 픽셀 하나를 화면 2 px로 최근접(매니페스트 yhunt px 2; 거울 이음 없음 — 그림마다 하나뿐인 지도).
  걷는 칸(TILE 48 = 원작 24 px): 색으로 먼저(용암·핏빛 허공·검은 바깥 = 벽) 나누고, tools/abyss_walk.json의 손 고침(사각형)을 덮은 뒤
  시작 칸에서 이어진 칸만 남긴다(갇힌 섬은 벽). 가장자리 한 줄은 늘 벽.
  빛 지도: 그림의 스스로 빛나는 곳(용암·촛불·화로·룬)을 밝기·색으로 골라 흐리게 한 작은 회색 그림(칸 하나 = 4 px) — 게임이 어둠에서
  그만큼을 덜어 낸다(game.js drawAbyss, abyss.js lightMap: 한 번 그리는 drawImage).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from city_assets import keep_reachable, camps, overlay, gridpic, quant, sr_dir, src_img, HX, floor_pic  # noqa: E402

PX = 2
TILE = 48
ART_T = TILE // PX
LIGHT_K = 4  # 빛 지도: 칸 하나 = 4 px

# crop: 원본 px (워터마크 줄 빼기), scale: 원작 픽셀 배율, auto: 색으로 먼저 닫는 것
ZONES = {
    # 의식의 예배당: 나무 예배당, 오각별 의식진(보스 부르는 곳)·긴 의자·제단. 머리 줄 'PATREON | Darkest Maps'를 자름.
    'ab_chapel': {'src': 'chapel_darkestmaps.jpg', 'crop': (0, 62, 736, 1169), 'scale': 0.75, 'auto': 'dark'},
    # 심연의 지하 감옥: 방과 복도(의식 동굴·감옥·서고·원형 방·계단 방), 검은 바깥은 벽.
    'ab_dungeon': {'src': 'dungeon_rooms.jpg', 'crop': None, 'scale': 2.2, 'auto': 'dark', 'cut': 0.55},
    # 용암 대성당: 용암 바다 위 십자 대성당, 붉은 룬 방. 꼬리 줄 'PATREON | CZEPEKU'를 자름.
    'ab_cathedral': {'src': 'lava_cathedral_czepeku.jpg', 'crop': (0, 0, 736, 1150), 'scale': 2.0, 'auto': 'lava'},
    # 피의 제단(레이드): 핏빛 허공 위 떠 있는 십자 제단과 곁 섬, 위의 거대한 모자 쓴 형체.
    'ab_altar': {'src': 'blood_altar.jpg', 'crop': None, 'scale': 1.6, 'auto': 'blood'},
}
PAL_N = 112


def fit(im):
    return im.crop((0, 0, im.width - im.width % ART_T, im.height - im.height % ART_T))


def base(src, zid):
    z = ZONES[zid]
    im = Image.open(os.path.join(src, z['src'])).convert('RGB')
    if z['crop']:
        im = im.crop(z['crop'])
    k = z['scale']
    if k < 1.5:  # (크게 키우는 그림은 Lanczos가 JPG 덩이를 이미 펴므로 중앙값은 줄이는 그림에만 — 키운 뒤의 결이 뭉개지지 않게)
        im = im.filter(ImageFilter.MedianFilter(3))
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS if k > 1 else Image.BOX)
    im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    return fit(im)


def base_hi(src, zid, lo):
    """외부 리소스 화질 점검 (2026-11-28): base()와 같은 그림을 게임 px(HX배)로 — AI 업스케일한 원본(SR_DIR, 네 배)의 같은 자리를
    한 번만 줄여(Lanczos; 지하 감옥 4.4배만 조금 키움) lo의 HX배로 자름. 팔레트로 묶지 않음(JPG 잡티는 SR이 이미 걷어 냄)."""
    z = ZONES[zid]
    s, f = src_img(src, z['src'])
    c = z['crop'] or (0, 0, s.width // f, s.height // f)
    s = s.crop(tuple(v * f for v in c))
    k = z['scale']
    cw, ch = c[2] - c[0], c[3] - c[1]
    im = s.resize((round(cw * k) * HX, round(ch * k) * HX), Image.LANCZOS)
    if f == 1:  # (SR 그림이 없으면: 예전처럼 잡티 누르고 날 세움)
        im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    return im.crop((0, 0, lo.width * HX, lo.height * HX))


def palette(src):
    """넷을 섞은 그림에서 중앙 분할 — 밝은 불빛(용암·촛불)은 따로 한 몫(어두운 그림에서 몇 안 되는 밝은 색이 묻히지 않게)."""
    tiles = []
    for zid in ZONES:
        im = base(src, zid)
        im.thumbnail((420, 420), Image.BOX)
        tiles.append(im)
    w = sum(t.width for t in tiles)
    h = max(t.height for t in tiles)
    mosaic = Image.new('RGB', (w, h))
    x = 0
    for t in tiles:
        mosaic.paste(t, (x, 0))
        x += t.width
    a = np.asarray(mosaic).astype(np.int32)
    bright = a.max(-1) > 170
    hot = Image.fromarray(a[bright].reshape(-1, 1, 3).astype(np.uint8)) if bright.sum() > 64 else None
    main = mosaic.quantize(PAL_N - 24, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    cols = main.getpalette()[:3 * (PAL_N - 24)]
    if hot is not None:
        cols += hot.quantize(24, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).getpalette()[:72]
    pal = Image.new('P', (1, 1))
    pal.putpalette(cols + [0] * (768 - len(cols)))
    return pal


def auto_walk(art, zid):
    """색으로 먼저: 'lava' 밝은 주황·노랑(용암), 'blood' 짙은 붉은 허공, 'dark' 거의 검은 곳(바깥·벽 선) — 닫음. 나머지는 열림."""
    a = np.asarray(art).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = a.mean(-1)
    kind = ZONES[zid]['auto']
    if kind == 'lava':
        # 용암 바다(짙은 붉음 → 밝은 주황): 붉음이 초록·파랑을 크게 앞서거나 밝은 주황
        bad = ((r > 60) & (r > 2.4 * g) & (r > 2.5 * b)) | ((r > 150) & (g > 45) & (b < 90) & (r - b > 110)) | (lum < 14)
    elif kind == 'blood':
        bad = ((r > 70) & (r > 2.0 * g) & (r > 1.8 * b)) | (lum < 16)
    else:
        bad = lum < 24
    H, W = art.height // ART_T, art.width // ART_T
    walk = np.zeros((H, W), bool)
    for ty in range(H):
        for tx in range(W):
            walk[ty, tx] = bad[ty * ART_T:(ty + 1) * ART_T, tx * ART_T:(tx + 1) * ART_T].mean() < ZONES[zid].get('cut', 0.4)
    # 잡티 고르기: 열린 칸에 둘러싸인 외딴 벽 칸(바닥의 어두운 얼룩)은 열고, 벽에 둘러싸인 외딴 열린 칸은 닫음 (두 번)
    from scipy import ndimage
    k = np.ones((3, 3))
    k[1, 1] = 0
    for _ in range(2):
        n = ndimage.convolve(walk.astype(int), k, mode='constant')
        walk = np.where(~walk & (n >= 6), True, np.where(walk & (n <= 1), False, walk))
    return walk


def apply_fix(walk, fixes):
    for kind, x0, y0, x1, y1 in fixes:
        walk[y0:y1 + 1, x0:x1 + 1] = kind == 'open'
    return walk


def light_map(art, zid):
    """스스로 빛나는 곳: 밝고 따뜻한 색(용암·촛불·화로·붉은 룬). 흐리게 펴서 칸 하나 = LIGHT_K px의 회색(0~255)."""
    a = np.asarray(art).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1)
    warm = (r > 140) & (r >= g) & (g >= b * 0.8) & (r - b > 60)
    glow = np.clip((mx - 120) / 120, 0, 1) * warm
    # 붉은 룬(채도 높은 붉은 빛)
    rune = ((r > 150) & (g < 70) & (b < 80)).astype(np.float32) * 0.8
    e = np.maximum(glow, rune)
    im = Image.fromarray((e * 255).astype(np.uint8))
    W, H = art.width // ART_T * LIGHT_K, art.height // ART_T * LIGHT_K
    im = im.resize((W, H), Image.BOX)
    big = im.filter(ImageFilter.GaussianBlur(5))
    small = im.filter(ImageFilter.GaussianBlur(1.5))
    out = np.maximum(np.asarray(big).astype(np.float32) * 2.2, np.asarray(small).astype(np.float32) * 1.4)
    if zid == 'ab_cathedral':  # 용암 바다는 넓게 빛나니 조금 덜(어둠이 남게)
        out *= 0.8
    # 불씨 하나하나(촛불·화로·횃불·룬): 밝은 덩이마다 둥근 빛 웅덩이(반지름 1.6~3.6칸, 가운데가 밝고 가장자리로 0)
    from scipy import ndimage
    lab, n = ndimage.label(e > 0.45)
    pools = []
    if n:
        idx = np.arange(1, n + 1)
        area = ndimage.sum(np.ones_like(e), lab, idx)
        cy, cx = np.array(ndimage.center_of_mass(np.ones_like(e), lab, idx)).T
        yy, xx = np.mgrid[0:H, 0:W]
        disc = np.zeros((H, W), np.float32)
        for a, x, y in zip(area, cx, cy):
            if a < 6 or a > 4000:  # (점 잡티·넓은 용암 바다는 빼고)
                continue
            r = (1.6 + min(2.0, np.sqrt(a) / 8)) * LIGHT_K
            px, py = x / ART_T * LIGHT_K, y / ART_T * LIGHT_K
            d = np.hypot(xx - px, yy - py) / r
            disc = np.maximum(disc, np.clip(1 - d, 0, 1) ** 0.8 * 235)
            pools.append([round(x / ART_T, 1), round(y / ART_T, 1), round(r / LIGHT_K, 1)])
        out = np.maximum(out, disc)
    light_map.pools = pools
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def grounds(src, gear, *argv):
    root = os.path.join(gear, 'yabyss_add')
    out = os.path.join(root, 'yhunt')
    work = os.path.join(root, 'work')
    os.makedirs(out, exist_ok=True)
    os.makedirs(work, exist_ok=True)
    pal = palette(src)
    pal.save(os.path.join(work, 'palette.png'))
    spec = json.load(open(os.path.join(HERE, 'abyss_walk.json'), encoding='utf-8'))
    idx = {}
    only = [a for a in argv if a in ZONES]
    for zid in ZONES:
        if only and zid not in only:
            continue
        raw = base(src, zid)
        art = quant(raw, pal)
        art.save(os.path.join(work, zid + '_art.png'))
        fz = spec.get(zid, {})
        walk = auto_walk(raw, zid) if fz.get('base', 'auto') == 'auto' else np.full((art.height // ART_T, art.width // ART_T), fz['base'] == 'open')
        walk = apply_fix(walk, fz.get('fix', []))
        if '--base' in argv:
            gridpic(art, os.path.join(work, zid + '_grid.jpg'))
        start = fz.get('start')
        if start is None:
            ys, xs = np.nonzero(walk)
            start = [int(xs[len(xs) // 2]), int(ys[len(ys) // 2])]
        walk = keep_reachable(walk, start)
        cp = camps(walk, n=12, r=2)
        overlay(art, walk, os.path.join(work, zid + '_walk.jpg'), cp)
        H, W = walk.shape
        px, shown = PX, art
        if sr_dir():  # (화질 점검: 게임 px 그대로 — 걷는 칸·빛 지도는 위의 원작 픽셀 그림 raw에서 예전 그대로)
            shown = base_hi(src, zid, raw)
            shown.save(os.path.join(work, zid + '_art_hi.png'))
            px = PX // HX
        if shown is art:
            # (무손실 2026-12-13: 손실 78은 APK 크기 때문 — 크기 한도 없음)
            art.save(os.path.join(out, f'{zid}_base.webp'), 'WEBP', lossless=True, method=6, quality=100)
        else:  # (이계·심연 땅 픽셀 결 2026-11-30: 연의 픽셀 결, 무손실 — tools/ground_pixel.py)
            from ground_pixel import save_base
            save_base(shown, os.path.join(out, f'{zid}_base.webp'), zid)
        lm = light_map(raw, zid)
        # (빛의 세기는 알파로: 게임이 destination-out으로 어둠을 그 알파만큼 덜어 냄)
        z0 = Image.new('L', lm.size, 0)
        Image.merge('RGBA', (z0, z0, z0, lm)).save(os.path.join(out, f'{zid}_light.webp'), 'WEBP', lossless=True, method=6, quality=100)  # (무손실 2026-12-13; 전엔 80/알파 70)
        lm.save(os.path.join(work, f'{zid}_light.png'))
        meta = {k: fz[k] for k in ('rooms', 'runes', 'gate', 'boss', 'seals', 'camp', 'lair', 'spots') if k in fz}
        for k, v in meta.items():  # 손으로 적은 자리는 열린 칸이어야 (문은 열릴 칸이라 예외)
            if k == 'gate':
                continue
            pts = v if isinstance(v, list) and v and isinstance(v[0], (list, dict)) else [v]
            for pnt in pts:
                xy = (pnt['at'] if isinstance(pnt, dict) else pnt)[:2]
                if not walk[xy[1], xy[0]]:
                    raise SystemExit(f'{zid} {k} {xy} is a wall')
        if fz.get('gate') and fz.get('boss'):
            # 문이 닫힌 동안: 보스 방에는 못 들어가고(문 말고 새는 길 없음), 룬·방은 모두 닿아야
            shut = walk.copy()
            for a0, b0, a1, b1 in fz['gate']:
                shut[b0:b1 + 1, a0:a1 + 1] = False
            seen = keep_reachable(shut.copy(), start)
            bx, by = fz['boss']
            if seen[by, bx]:
                raise SystemExit(f'{zid}: boss room reachable with the gate shut')
            for xy in fz.get('runes', []):
                if not seen[xy[1], xy[0]]:
                    raise SystemExit(f'{zid}: rune {xy} unreachable with the gate shut')
            inside = walk & ~seen
            for a0, b0, a1, b1 in fz['gate']:
                inside[b0:b1 + 1, a0:a1 + 1] = False
            print(f'  {zid}: gate shut → boss room {int(inside.sum())} tiles sealed')
            # 무리터: 보스 방 밖(문이 닫힌 동안 닿는 곳)만
            cp = [c for c in cp if seen[c[1], c[0]]]
        if fz.get('rooms'):
            # 영역형 무리의 무리터(hunt.js campSpot: 매니페스트 camps): 방마다 하나(보스 방 빼고) + 방에서 먼 넓은 곳
            rp = [[r['at'][0], r['at'][1], r['role']] for r in fz['rooms'] if r['role'] not in ('boss', 'camp')]
            cp = rp + [c for c in cp if all(max(abs(c[0] - a), abs(c[1] - b)) > 6 for a, b, _ in rp)]
        idx[zid] = {'w': W * TILE, 'h': H * TILE, 'chunk': 1024, 'cols': W, 'rows': H, 'px': px, 'ext': 'webp',
                    'base': [shown.width, shown.height], 'tile': [1, 1, 0], 'camps': cp, 'light': LIGHT_K, 'pools': len(light_map.pools), 'grow': False,
                    'walk': [''.join('.' if walk[y, x] else '#' for x in range(W)) for y in range(H)], 'start': start, **meta}
        size = sum(os.path.getsize(os.path.join(out, n)) for n in os.listdir(out) if n.startswith(zid + '_'))
        print(zid, art.size, f'{W}x{H} tiles', f'open {walk.mean():.0%}', f'{size / 1024:.0f} KB')
    old = os.path.join(out, 'index.json')
    if only and os.path.isfile(old):
        prev = json.load(open(old, encoding='utf-8'))
        prev.update(idx)
        idx = prev
    json.dump(idx, open(old, 'w', encoding='utf-8'), ensure_ascii=False)


def extras(src, gear):
    """바닥 넷(지형을 끈 설정의 256 px 바닥: 시작 칸 둘레 한 조각, 2배)·지도 탭 그림(땅 셋의 그림으로 짠 섬 지도, ui/simyeon.webp)."""
    root = os.path.join(gear, 'yabyss_add')
    fl = os.path.join(root, 'floor_y')
    ui = os.path.join(root, 'ui')
    os.makedirs(fl, exist_ok=True)
    os.makedirs(ui, exist_ok=True)
    pal = Image.open(os.path.join(root, 'work', 'palette.png'))
    idx = json.load(open(os.path.join(root, 'yhunt', 'index.json'), encoding='utf-8'))
    for zid, m in idx.items():
        art = Image.open(os.path.join(root, 'work', zid + '_art.png')).convert('RGB')
        sx, sy = m['start']
        x0 = max(0, min(art.width - 128, sx * ART_T - 52))
        y0 = max(0, min(art.height - 128, sy * ART_T - 52))
        floor_pic(root, zid, art, x0, y0, pal).save(os.path.join(fl, f'y_{zid}.png'), optimize=True)
    print('floor', len(idx))
    # 지도 탭 그림: 바깥 그림(dungeon_rooms)을 줄여 붙이지 않고, 심연의 땅 셋의 그림으로 짠 섬 지도 (city_assets.overview, 2026-11-28)
    from city_assets import overview
    overview(gear, 'simyeon')


if __name__ == '__main__':
    {'grounds': grounds, 'extras': extras}[sys.argv[1]](*sys.argv[2:])
