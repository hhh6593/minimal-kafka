#!/usr/bin/env python3
"""쟁 월드 보스 (2026-12-05, 사용자 "쟁 월드 보스는 이런 게 더 쟁 같아 … 쟁 월드 보스 전투를 페이즈로 나눠"): 사용자가 준 애니메이션 GIF 넷을
네 단계 월드 보스의 스프라이트 시트로 만든다 (web/js/worldboss.js가 그린다, repack_from_apk.py ywboss_add가 빌드에 넣는다).

    worldboss_assets.py GEAR_DIR SAND.gif KNIGHT.gif DEMON.gif DRAGON.gif
        → GEAR_DIR/ywboss_add/<boss>_<seg>.webp (무손실 WebP) + index.json
    worldboss_assets.py --peek GEAR_DIR OUT.png     만든 시트의 각 구간 첫 장·가운데 장을 모아 보기 (확인용)

GIF 넷 (밖에서 받은 그림: 이 도구가 PIL로 읽어 가공만 한다):
  모래 뱀   103312b3….gif  850×600, 119장, 100 ms, 초록(0,255,0) 바탕 — 모래 속 마디 → 솟음 → 꼬리치기·모래 휩쓸기·소용돌이
  흑기사    88745c19….gif  900×900, 113장, 110 ms, 초록 바탕 — 꽂힌 창 하나(등장) → 자세 → 찌르기·회전 베기·내려찍기·돌진 → 무릎
  마수      12f1b67a….gif  800×500, 160장,  80 ms, 회색(155,161,154) 바탕 — 날개 달린 뿔 마수, 그림자에서 솟음·날개 폭풍·급강하
  흑금룡    2d88af9f….gif 1000×1000, 102장, 80 ms, 초록 바탕 — 멀리서 날아옴(작게) → 내려앉음(화면 가득) → 포효·숨결·돌진
바탕은 GIF 팔레트의 한 색 그대로(섞인 가장자리 0: 확인함) — 그 색이 아닌 곳이 몸이다. 다만
  · 초록 바탕의 가장자리에 남는 초록 기운(spill: G가 R·B보다 큰 만큼)은 G를 max(R, B)+8로 누르고, 아주 초록인 점은 투명 쪽으로,
  · 계단 진 가장자리는 1 px 남짓 부드럽게(마스크의 흐림을 몸 안쪽으로만),
  · 몇 점짜리 부스러기(GIF 최적화의 찌꺼기)는 지우고,
  · 화면 끝에서 잘린 몸(흑금룡의 꼬리·날개, 모래 뱀의 휩쓸기)은 끝 80 px에 걸쳐 투명해지게(잘린 선이 보이지 않게).
구간(segment): 아래 SEGS — 장 번호(GIF의 0부터)를 눈으로 골랐다(작업 중 장마다 모아 본 그림으로). 한 구간 = 시트 한 장, 칸은 그 구간
모든 장의 몸을 담는 상자(움직임은 그림 안에 그대로: 돌진·도약이 제자리에서 흔들리지 않게 GIF 한 장의 같은 자리 = 같은 칸 자리), 발
(anchor)은 보스마다 하나(서기 구간 몸의 아래 가운데)를 칸 좌표로 옮긴 것.
크기: TALL = 서 있는 몸의 게임 px 키. 레이드 보스가 200~340(game.js raidBossTall), 지금의 쟁 보스가 150 — 월드 보스는 그보다 크게,
흑금룡이 가장 크게. 시트는 원본 픽셀을 넘지 않게(모래 뱀·흑기사·마수는 원본 그대로, 흑금룡만 줄임): k = 시트 1 px의 게임 px.
index.json: {boss: {name, src, tall, k, foot_w, body: [w, h] (게임 px, 서기의 몸), segs: {seg: {file, cell: [w, h], anchor: [x, y],
  n, cols, ms, loop, fx, k?, src: [GIF 장 번호]}}}} — 칸·발은 시트 px, 그릴 때 × k (seg.k가 있으면 그것).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter, ImageSequence
from scipy import ndimage

R = lambda a, b: list(range(a, b + 1))  # (끝 포함)

# boss: (GIF 인자 순서, 이름, 바탕, 서기 몸 키 게임 px, 시트 배율 상한)
BOSSES = {
    'wb_sand': (0, '모래 뱀', 'green', 230),
    'wb_knight': (1, '흑기사', 'green', 270),
    'wb_demon': (2, '마수', 'flat', 290),
    'wb_dragon': (3, '흑금룡', 'green', 430),
}
# 시트 배율 상한(원본 px 대비): 흑금룡은 원본이 크다(서기 783 px) — 게임 키 430에 맞춰 줄이고, 끝은 그려질 때 조금 키운다(크기·메모리)
SHEET_MAX = {'wb_dragon': 0.5}
# 구간: seg → (장 번호, 반복?, 효과만?, 따로 배율) — 장 번호를 고른 까닭은 옆에
SEGS = {
    'wb_sand': {
        'burrow': (R(0, 4), True, False, None),        # 모래 위로 등 마디만 (숨어 있음)
        'appear': (R(5, 12), False, False, None),      # 모래가 부풀고 가면 든 뱀이 솟음
        'idle': (R(12, 19), True, False, None),        # 솟은 채 숨쉬기
        'tail': (R(20, 30), False, False, None),       # 꼬리로 왼쪽을 쓸어침
        'dive': (R(38, 49), False, False, None),       # 모래 기둥이 감싸며 가라앉음 (잠수)
        'swirl': (R(57, 69), False, False, None),      # 몸을 틀며 모래 회오리 두름
        'sweep': (R(69, 77), False, False, None),      # 큰 모래 낫 휩쓸기 (반쪽 베기)
        'spit': (R(83, 91), False, False, None),       # 고개를 들어 모래 숨결
        'vortex': (R(108, 118), False, False, None),   # 모래 소용돌이 속에서 솟구침 (큰 원)
        'death': (R(97, 107), False, False, None),     # 기어 나가며 모래로 흩어짐
        'fx_burst': (R(53, 56), False, True, None),    # (효과만) 뱀이 빠진 뒤 무너지는 모래 기둥
    },
    'wb_knight': {
        'appear': ([0, 0, 0, 1, 2, 3, 4] + R(14, 20), False, False, None),  # 꽂힌 창 → 그 곁에 선 기사 → 창 뽑아 듦 (5~13은 4와 같은 장)
        'idle': (R(21, 28), True, False, None),        # 창 끝을 앞으로 겨눈 자세
        'thrust': (R(29, 37), False, False, None),     # 한 걸음 찌르기
        'vanish': (R(41, 51), False, False, None),     # 검은 망토 회오리로 사라짐 (그림자 이동)
        'sweep': (R(57, 76), False, False, None),      # 창을 돌려 세우고 크게 가로 베기
        'slam': (R(77, 85), False, False, None),       # 뛰어올라 창을 땅에 내리꽂음
        'lunge': (R(86, 97), False, False, None),      # 낮게 숙여 길게 내지르는 돌진 찌르기
        'death': (R(98, 107), False, False, None),     # 무릎 꿇음
        'fx_swirl': (R(46, 51), False, True, None),    # (효과만) 기사가 빠진 그림자 소용돌이
    },
    'wb_demon': {
        'appear': (R(110, 122), False, False, None),   # 그림자 덩어리에서 뿔·몸이 솟음 (거꾸로 틀면 쓰러짐)
        'idle': (R(0, 12), True, False, None),         # 꼬리 흔들며 서기
        'roar': (R(13, 25), False, False, None),       # 웅크렸다 날개 펴고 포효
        'claw': (R(26, 37), False, False, None),       # 붉은 발톱 내려 긋기
        'combo': (R(38, 51), False, False, None),      # 발톱 연타·발차기
        'whirl': (R(52, 75), False, False, None),      # 날개를 펴고 돌며 날개 폭풍
        'dash': (R(76, 87), False, False, None),       # 낮게 날개 베며 내달림
        'tail': (R(131, 137), False, False, None),     # 꼬리 후려치기
        'takeoff': (R(138, 152), False, False, None),  # 날개 펴 떠오름, 공중에 떠 있음
        'dive': (R(153, 159), False, False, None),     # 오른쪽 아래로 내리꽂는 급강하
    },
    'wb_dragon': {
        'approach': (R(0, 24), False, False, 1.0),     # 멀리서 날아옴 (원본에서도 작다: 시트는 원본 px 그대로)
        'land': (R(25, 35), False, False, None),       # 내려앉아 날개 접음 (원본의 갑작스런 확대 장면)
        'roar': (R(36, 55), False, False, None),       # 몸을 일으켰다 고개 숙여 포효
        'breath': (R(56, 75), False, False, None),     # 고개를 앞으로 뻗음 (숨결)
        'charge': (R(76, 93), False, False, None),     # 낮게 엎드려 밀고 나감 (끝 84~93: 쓰러짐에도)
        'idle': (R(94, 101), True, False, None),       # 날개 반쯤 편 채 서기
    },
}
IDLE = 'idle'
EDGE_FADE = 80     # 화면 끝에서 잘린 몸: 이만큼(원본 px)에 걸쳐 투명해짐
SPECK = 4          # 이보다 작은 덩어리는 부스러기
MAX_W = 4096       # 시트 한 변 (폰 텍스처)


def frames_of(path):
    im = Image.open(path)
    out = [np.asarray(f.convert('RGB')).astype(np.int16) for f in ImageSequence.Iterator(im)]
    return out, im.info.get('duration', 100)


def key(rgb, mode):
    """RGBA float (0~1) of one frame: the background colour out, the edges softened, specks gone, cut edges faded."""
    bg = rgb[0, 0].copy()
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mask = np.any(rgb != bg, axis=2)
    a = mask.astype(np.float32)
    rgb = rgb.astype(np.float32)
    if mode == 'green':
        spill = g.astype(np.float32) - np.maximum(r, b)
        a *= np.clip(1 - (spill - 60) / 120, 0, 1)  # (very green: mostly the key)
        rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) + 8)
    # specks: components smaller than SPECK px
    lab, n = ndimage.label(mask)
    if n:
        size = ndimage.sum(mask, lab, index=np.arange(1, n + 1))
        small = np.zeros(n + 1, bool)
        small[1:] = size < SPECK
        a[small[lab]] = 0
    # edges: the binary mask's blur, only inward (never grows)
    soft = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), np.float32) / 255
    a = np.where(a > 0, np.minimum(a, np.clip(soft * 1.6, 0, 1)), 0)
    # cut at the canvas edge: fade in over EDGE_FADE
    h, w = a.shape
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)).astype(np.float32)
    a *= np.clip(d / EDGE_FADE, 0, 1) ** 0.8
    return np.dstack([np.clip(rgb, 0, 255) / 255, a])


def bbox(a, thr=0.02):
    ys, xs = np.nonzero(a > thr)
    if not len(xs):
        return None
    return [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]


def union(bs):
    bs = [b for b in bs if b]
    return [min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)]


def shrink(rgba, s):
    """Premultiplied LANCZOS resize to scale s (no dark fringes)."""
    if abs(s - 1) < 1e-6:
        return rgba
    h, w = rgba.shape[:2]
    W_, H_ = max(1, round(w * s)), max(1, round(h * s))
    pm = np.dstack([rgba[..., :3] * rgba[..., 3:4], rgba[..., 3]])
    out = np.dstack([np.asarray(Image.fromarray(pm[..., c].astype(np.float32), 'F').resize((W_, H_), Image.LANCZOS)) for c in range(4)])
    out = np.clip(out, 0, 1)
    a = out[..., 3:4]
    rgb = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
    return np.dstack([np.clip(rgb, 0, 1), a])


def to_img(rgba, quant=False):
    a = rgba[..., 3]
    q = (rgba * 255 + 0.5).astype(np.uint8)
    q[a < 1.5 / 255] = 0  # (clear pixels all zero: compresses better)
    im = Image.fromarray(q, 'RGBA')
    if quant:
        # (a shrunk sheet: LANCZOS made every pixel a colour of its own — 2.4 MB a sheet of the dragon. Back to 256 colours as the
        # GIF had, no dither: a quarter of the bytes, the same look)
        im = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert('RGBA')
    return im


def build(gear, gifs):
    out = os.path.join(gear, 'ywboss_add')
    os.makedirs(out, exist_ok=True)
    index, total = {}, 0
    for boss, (gi, name, mode, tall) in BOSSES.items():
        frames, ms = frames_of(gifs[gi])
        segs = SEGS[boss]
        need = sorted({i for v in segs.values() for i in v[0]})
        keyed = {i: key(frames[i], mode) for i in need}
        # the foot: the idle frames' body, its bottom and the middle of its lowest sixteenth (the feet, not the spear's low tip)
        ib = union([bbox(keyed[i][..., 3]) for i in segs[IDLE][0]])
        acc = sum(keyed[i][..., 3] for i in segs[IDLE][0])
        y0 = ib[3] - max(4, (ib[3] - ib[1]) // 16)
        col = acc[y0:ib[3]].sum(0)
        fx = float((col * np.arange(len(col))).sum() / max(1e-6, col.sum()))
        foot = (fx, ib[3] - 2)
        src_h = ib[3] - ib[1]
        k_sheet = min(1.0, SHEET_MAX.get(boss, 1.0), tall / src_h)
        k = tall / (src_h * k_sheet)  # (game px per sheet px)
        info = {'name': name, 'src': os.path.basename(gifs[gi]), 'tall': tall, 'k': round(k, 4),
                'foot_w': round((ib[2] - ib[0]) * 0.55 * k_sheet * k), 'body': [round((ib[2] - ib[0]) * k_sheet * k), tall], 'segs': {}}
        for seg, (idx, loop, fxonly, own) in segs.items():
            s = own if own else k_sheet
            ub = union([bbox(keyed[i][..., 3]) for i in idx])
            ub = [max(0, ub[0] - 2), max(0, ub[1] - 2), ub[2] + 2, ub[3] + 2]
            cells = [shrink(keyed[i][ub[1]:ub[3], ub[0]:ub[2]], s) for i in idx]
            ch, cw = cells[0].shape[:2]
            cols = max(1, min(len(cells), MAX_W // cw))
            rows = -(-len(cells) // cols)
            sheet = np.zeros((rows * ch, cols * cw, 4), np.float32)
            for j, c in enumerate(cells):
                y, x = (j // cols) * ch, (j % cols) * cw
                sheet[y:y + ch, x:x + cw] = c[:ch, :cw]
            fn = f'{boss}_{seg}.webp'
            to_img(sheet, s < 1).save(os.path.join(out, fn), 'WEBP', lossless=True, method=6, exact=False)
            sz = os.path.getsize(os.path.join(out, fn))
            total += sz
            e = {'file': fn, 'cell': [cw, ch], 'anchor': [round((foot[0] - ub[0]) * s, 1), round((foot[1] - ub[1]) * s, 1)],
                 'n': len(cells), 'cols': cols, 'ms': ms, 'loop': loop, 'fx': fxonly, 'src': idx}
            if own:
                e['k'] = round(k * k_sheet / s, 4)
            info['segs'][seg] = e
            print(f'{boss:10s} {seg:9s} {len(cells):3d} × {cw}×{ch}  cols {cols}  {sheet.shape[1]}×{sheet.shape[0]}  {sz // 1024} KB')
        index[boss] = info
    json.dump(index, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'{total / 1048576:.2f} MB in all → {out}')


def peek(gear, png):
    """Each segment's first and middle frame side by side over a mid grey, at game size (× k)."""
    d = os.path.join(gear, 'ywboss_add')
    idx = json.load(open(os.path.join(d, 'index.json'), encoding='utf-8'))
    tiles = []
    for boss, info in idx.items():
        for seg, e in info['segs'].items():
            sh = Image.open(os.path.join(d, e['file'])).convert('RGBA')
            cw, ch = e['cell']
            k = e.get('k', info['k']) * 0.5
            for j in (0, e['n'] // 2):
                c = sh.crop(((j % e['cols']) * cw, (j // e['cols']) * ch, (j % e['cols'] + 1) * cw, (j // e['cols'] + 1) * ch))
                tiles.append(c.resize((max(1, round(cw * k)), max(1, round(ch * k))), Image.LANCZOS))
    W_ = 1600
    x = y = rh = 0
    pos = []
    for t in tiles:
        if x + t.width > W_:
            x, y, rh = 0, y + rh + 4, 0
        pos.append((x, y))
        x += t.width + 4
        rh = max(rh, t.height)
    can = Image.new('RGBA', (W_, y + rh), (70, 74, 70, 255))
    for t, p in zip(tiles, pos):
        can.alpha_composite(t, p)
    can.save(png)


if __name__ == '__main__':
    if sys.argv[1] == '--peek':
        peek(sys.argv[2], sys.argv[3])
    else:
        build(sys.argv[1], sys.argv[2:6])
