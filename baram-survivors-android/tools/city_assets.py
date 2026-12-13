#!/usr/bin/env python3
"""이계의 도시 (2026-11-28, docs/9cha_rules.md "이계의 도시")의 그림: 사용자가 가져온 무료 도시 그림 여섯 장으로 사냥터 넷,
원작 아바타 서버의 현대 옷·총으로 몬스터, 현대 무기·방어구 아이콘·착용 레이어.

    city_assets.py grounds SRC_DIR GEAR_DIR [--cmp]     땅 넷(그림 + 걷는 칸) → GEAR_DIR/ycity_add/yhunt/
    city_assets.py units GEAR_DIR                        현대 몬스터 → GEAR_DIR/ycity_add/yunit/ · mon/
    city_assets.py icons GEAR_DIR [REF_DIR]              현대 무기·방어구 아이콘 → GEAR_DIR/ycity_add/gicon/
    city_assets.py worn GEAR_DIR YHERO2_SRC [--quick]    AK-47·우주레이저건을 연 영웅 손에 → GEAR_DIR/ycity_add/worn/
    city_assets.py mapimg GEAR_DIR [igye|simyeon] [OUT]  지도 탭 그림(땅 그림으로 짠 섬 지도) → GEAR_DIR/ycity_add/ui/igye.webp·yabyss_add/ui/simyeon.webp

SRC_DIR (사용자 제공, 저장소 밖): city_a.jpg·city_b.jpg(픽셀 아트 도심), ruined_crossroad.jpg(폐허 교차로), battlemap_town.jpg
(전장 마을), aerial_village.jpg(외곽 마을). 출처는 문서에. (fantasy_citymap은 2026-11-28부터 안 씀: 지도 탭은 땅 그림으로 짬)

grounds — 스타일이 다른 그림(픽셀 아트·그린 지도·사진 같은 렌더)을 한 픽셀 세계로 묶는다 (짜임은 tools/city_layout.json):
  1) 조각(pieces)마다 '원작 픽셀' 크기로(scale: 차 한 대가 사람보다 크게 — 외곽·전장 1.0, 폐허 0.88, 도심 픽셀 아트 그대로),
  2) 사진 같은 그림은 살짝 날을 세우고(UnsharpMask),
  3) 땅(grounds)은 조각을 거울 없이 놓는다(blocks: 그대로·좌우 뒤집기·90도 돌리기 — 이웃한 두 장이 서로의 거울이 아니게),
     소품(props: 원본 그림에서 오려 낸 차·전차·짐칸·버스·잔해)을 그림자째 얹고 그 칸은 벽,
  4) 모든 땅이 같은 팔레트(도심 가중 2 + 다른 셋, 중앙 분할 96색, 디더 없음)로 — JPG 잡티도 여기서 빠진다,
  5) 게임에서는 원작 픽셀 하나를 화면 2 px로(매니페스트 yhunt px: 2, hunt.js가 최근접으로 키움) — 저장은 땅 한 장(WebP).
  걷는 칸(TILE 48 = 원작 24 px): 조각의 칸 좌표로 쓴 사각형('open'/'wall')을 조각과 같은 꼴로 돌려 놓고, 땅의 이음매 손 고침·소품 칸을
  덮은 뒤, 시작 칸에서 이어진 칸만 남긴다(갇힌 섬은 벽). 가장자리 한 줄은 늘 벽.
  밤 땅(lamps)은 길가 가로등·네온의 빛 지도(<id>_light.webp, abyss.js가 어둠에서 덜어 냄), 목표 자리(spots)·무리터(camps)는 매니페스트로.
  네온 경고(neon, 2026-11-28 사용자 허락 시트 neon_warnings.jpg — SRC_DIR에): 글자 없는 표지(해골·방사능·생물 위험·느낌표 삼각형·자물쇠)를
  건물 벽(벽 칸 위에만, 걷는 칸은 그대로)에 빛나게, 줄무늬·갈매기 테이프를 바리케이드로(그 칸은 벽), 목표 자리 바닥에 옅은 표지(열린 칸 위에만).
  검은 바탕을 빼고(알파 = 가장 밝은 채널) 칸에 맞춰 줄여 땅 그림에 섞음 — 바깥 그림을 그대로 붙이지 않음. 밤 땅에서는 그 빛이 빛 지도에.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

PX = 2          # 원작 픽셀 하나 = 화면 2 px
TILE = 48       # game.js TILE
ART_T = TILE // PX
CHUNK = 1024    # 세계 px (hunt.js chunk) = 원작 512 px

# ---- 땅 넷의 짜임 (tools/city_layout.json): 조각(pieces) → 땅(grounds: blocks·props·fix)
# 2026-11-28 다시 짜기(docs "도시 땅 다시 짜기"): 거울 이음(이웃한 두 장이 서로의 거울 → 만화경 무늬)을 버리고, 땅마다 한 장을 크게(외곽·전장
# 1.0배 — 차가 사람보다 크게) 또는 돌린 조각(폐허: 0·90·180·270도, 이음매에 거울 축이 없음)·좌우로 뒤집은 반쪽을 아래에(도심: 위아래 거울
# 축 없이). 이음매의 어긋남은 벽 칸과 소품(차·전차·잔해 — 원본 그림에서 오려 낸 것)으로 덮는다. 소품이 덮는 칸은 늘 벽.
LAYOUT_PATH = os.path.join(HERE, 'city_layout.json')
PAL_N = 96
_cache = {}

# ---- 외부 리소스 화질 점검 (2026-11-28, docs/9cha_rules.md): 땅 그림을 '원작 픽셀 × 2 px 최근접'(원본 JPG를 키우고 96색으로 묶어 두 배로
# 키운 덩이)이 아니라 게임 px 그대로(px 1)로. 원본을 AI 업스케일(Real-ESRGAN x4plus·general-x4v3, ONNX, 저장소 밖 SR_DIR의
# <이름>_x4.png / _g4.png — 원본의 네 배)한 그림에서 한 번만 줄여(Lanczos) 만든다. 걷는 칸·소품 칸·빛 지도·목표 자리는 예전 그대로
# 원작 픽셀 그림(lo)에서 — 칸과 그림의 자리는 픽셀 하나 어긋남 없이 같다(hi = lo의 정확히 HX배, 같은 자리에서 자름).
# SR_DIR이 없으면 예전 그대로(px 2).
HX = 2  # hi 그림 px / 원작 픽셀 (= PX: hi 그림 한 px = 게임 1 px)


def sr_dir():
    d = os.environ.get('SR_DIR')
    return d if d and os.path.isdir(d) else None


def src_img(src, name):
    """(그림, 배율): SR_DIR의 네 배 그림(x4plus가 먼저, 없으면 general)이 있으면 그것과 4, 없으면 원본과 1."""
    d = sr_dir()
    stem = os.path.splitext(name)[0]
    for suf in ('_x4', '_g4'):
        if d and os.path.isfile(os.path.join(d, stem + suf + '.png')):
            return Image.open(os.path.join(d, stem + suf + '.png')).convert('RGB'), 4
    return Image.open(os.path.join(src, name)).convert('RGB'), 1


def piece_hi(src, name, L=None):
    """piece()와 같은 조각을 HX배(게임 px)로: SR 그림의 같은 자리를 잘라 한 번만 줄이고, lo 조각의 HX배로 자름."""
    key = ('piece_hi', name)
    if key in _cache:
        return _cache[key]
    L = L or layout()
    lo = piece(src, name, L)
    p = L['pieces'][name]
    if p.get('pixel'):
        # (이계 땅 바닥 점검 2026-12-05: 픽셀 아트 원본(도심)은 AI 업스케일이 픽셀 결을 뭉개 아스팔트가 얼룩 덩이로 보였다 —
        # 원작 픽셀 조각의 JPG 잡티만 걷어(pixel_denoise) 최근접으로 HX배: 원본의 픽셀이 그대로 또렷하게)
        im = pixel_denoise(lo).resize((lo.width * HX, lo.height * HX), Image.NEAREST)
        _cache[key] = im
        return im
    if 'parts' in p:
        w = max(at[0] + (c[2] - c[0]) for _, c, _, at in p['parts'])
        h = max(at[1] + (c[3] - c[1]) for _, c, _, at in p['parts'])
        im = Image.new('RGB', (w * HX, h * HX))
        for name_, crop, mir, at in p['parts']:
            s, f = src_img(src, name_)
            if mir:
                s = s.transpose(Image.FLIP_LEFT_RIGHT)
            part = s.crop(tuple(v * f for v in crop)).resize(((crop[2] - crop[0]) * HX, (crop[3] - crop[1]) * HX), Image.LANCZOS)
            im.paste(part, (at[0] * HX, at[1] * HX))
    else:
        s, f = src_img(src, p['src'])
        c = p.get('crop') or (0, 0, s.width // f, s.height // f)
        s = s.crop(tuple(v * f for v in c))
        k = p.get('scale', 1.0)
        cw, ch = c[2] - c[0], c[3] - c[1]
        tw, th = (round(cw * k), round(ch * k)) if k != 1.0 else (cw, ch)
        im = s.resize((tw * HX, th * HX), Image.LANCZOS)
    im = im.crop((0, 0, lo.width * HX, lo.height * HX))
    _cache[key] = im
    return im


def pixel_denoise(im, n=128):
    """픽셀 아트 조각의 JPG 잡티를 걷음: 2x2 중앙값으로 낱알을 고르고, 그 그림의 색(k-means n색, OKLab)으로 묶음 — 같은 크기."""
    from ground_pixel import pixel_look
    x = im.filter(ImageFilter.MedianFilter(3))
    return pixel_look(x, n=n, sharp=0)


# ---- 이음매 다듬기 (이계 땅 바닥 점검 2026-12-05, 사용자 "이계는 타일 맞춘 맵 바닥도 좀 이상함"): 조각을 돌려 이은 땅(폐허 교차로)의
# 이음매가 빛과 결이 뚝 끊긴 곧은 줄로 보였다. 칸과 그림의 자리는 그대로 두고(보이는 것 = 맞는 것) 그림만:
#   1) 빛 맞춤: 이음매 양쪽 띠의 색 평균(이음매를 따라 부드럽게 한 것)의 차이를 양쪽으로 반씩, 이음매에서 멀어질수록 줄여 덜어 냄,
#   2) 덤불 덮기: 이음매를 따라 양쪽 칸이 모두 벽인 곳(무너진 건물 블록)에 그 조각 자신의 나무 덤불(초록 덩이를 오려 낸 것)을 그림자째
#      얹어 곧은 줄을 끊음 — 걷는 길(열린 칸) 위에는 얹지 않음.
def seam_lines(blocks, T):
    """이웃한 두 조각이 맞닿는 곧은 줄: [('v'|'h', 자리 px, 시작 px, 끝 px)]."""
    out = []
    for a in blocks:
        for b in blocks:
            if a is b:
                continue
            (ia, wa, xa, ya), (ib, wb, xb, yb) = a, b
            ha, wa_ = wa.shape
            hb, wb_ = wb.shape
            if xa + wa_ == xb and max(ya, yb) < min(ya + ha, yb + hb):
                out.append(('v', xb * T, max(ya, yb) * T, min(ya + ha, yb + hb) * T))
            if ya + ha == yb and max(xa, xb) < min(xa + wa_, xb + wb_):
                out.append(('h', yb * T, max(xa, xb) * T, min(xa + wa_, xb + wb_) * T))
    return out


def seam_tone(art, lines, T):
    from scipy import ndimage
    a = np.asarray(art).astype(np.float32)
    band = T
    for d, at, s0, s1 in lines:
        b = a if d == 'v' else a.transpose(1, 0, 2)  # (h: 줄을 세로로 돌려 같은 셈 — 보기라 a에 그대로 씀)
        L = b[s0:s1, max(0, at - band):at].mean(1)
        R = b[s0:s1, at:at + band].mean(1)
        half = ndimage.gaussian_filter1d(L - R, T * 2.0, axis=0)[:, None, :] / 2
        x0, x1 = max(0, at - 2 * band), min(b.shape[1], at + 2 * band)
        wl = 1 - (at - 1 - np.arange(x0, at)) / (2 * band)
        wr = 1 - (np.arange(at, x1) - at) / (2 * band)
        b[s0:s1, x0:at] -= half * wl[None, :, None]
        b[s0:s1, at:x1] += half * wr[None, :, None]
        # 짧은 맞물림: 이음매 반 칸 안에서 양쪽을 서로의 거울 자리와 섞어(이음매에서 반반, 반 칸 밖에서 0) 곧은 끊김 대신 번지듯
        B = T // 2
        Lb, Rb = b[s0:s1, at - B:at].copy(), b[s0:s1, at:at + B].copy()
        w = (0.5 * (1 - np.arange(B) / B))[None, :, None]  # (이음매에서 d px 떨어진 곳의 남의 몫)
        b[s0:s1, at - B:at] = Lb * (1 - w[:, ::-1]) + Rb[:, ::-1] * w[:, ::-1]
        b[s0:s1, at:at + B] = Rb * (1 - w) + Lb[:, ::-1] * w
    return Image.fromarray(np.clip(a.round(), 0, 255).astype(np.uint8))


def canopies(im, T, n=14):
    """조각 그림에서 나무 덤불 덩이(초록, 칸 반 ~ 두 칸 크기)를 오려 알파 그림 목록으로."""
    from scipy import ndimage
    h, s, v = [np.asarray(c).astype(np.int16) for c in im.convert('HSV').split()]
    m = (h > 40) & (h < 120) & (s > 70) & (v > 40)  # (나뭇잎: 초록 색조, 채도 — 회색 콘크리트는 빠짐)
    m = ndimage.binary_opening(ndimage.binary_closing(m, iterations=3), iterations=1)
    m = ndimage.binary_fill_holes(m)
    lab, k = ndimage.label(m)
    out = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        area = int((lab[sl] == i + 1).sum())
        if not (T * 0.5 <= min(w, h) and max(w, h) <= T * 2.4 and area > 0.4 * w * h):
            continue
        rgba = np.dstack([np.asarray(im)[sl], ((lab[sl] == i + 1) * 255).astype(np.uint8)])
        out.append((area, Image.fromarray(rgba, 'RGBA')))
    out.sort(key=lambda t: -t[0])
    return [p for _, p in out[:n]]


def seam_dress(art, walk, lines, T, clumps, seed=7):
    """이음매를 따라 양쪽 칸이 모두 벽인 곳에 덤불을 그림자째 (art 위에, 칸은 그대로)."""
    import random
    rnd = random.Random(seed)
    if not clumps:
        return art
    art = art.convert('RGBA')
    shade, body = Image.new('RGBA', art.size), Image.new('RGBA', art.size)
    H, W = walk.shape
    for d, at, s0, s1 in lines:
        pos = s0 + T // 3
        while pos < s1:
            c = at // T
            u = pos // T
            cells = [(c - 1, u), (c, u)] if d == 'v' else [(u, c - 1), (u, c)]
            if all(0 <= x < W and 0 <= y < H and not walk[y, x] for x, y in cells):
                im = rnd.choice(clumps)
                if rnd.random() < 0.5:
                    im = im.transpose(Image.FLIP_LEFT_RIGHT)
                im = im.rotate(rnd.choice([0, 90, 180, 270]), expand=True)
                jx, jy = rnd.randint(-T // 6, T // 6), rnd.randint(-T // 6, T // 6)
                cx, cy = (at + jx, pos + jy) if d == 'v' else (pos + jx, at + jy)
                ox, oy = cx - im.width // 2, cy - im.height // 2
                sh = Image.new('RGBA', im.size, (6, 10, 8, 0))
                sh.putalpha(im.getchannel('A').point(lambda v: 120 if v else 0))
                shade.alpha_composite(sh, (ox + max(2, T // 10), oy + max(2, T // 10)))
                body.alpha_composite(im, (ox, oy))
                pos += int(T * rnd.uniform(0.55, 0.85))
            else:
                pos += T // 2
    art.alpha_composite(shade)
    art.alpha_composite(body)
    return art.convert('RGB')


def layout():
    return json.load(open(LAYOUT_PATH, encoding='utf-8'))


def fit(im):
    return im.crop((0, 0, im.width - im.width % ART_T, im.height - im.height % ART_T))


def piece(src, name, L=None):
    """조각 그림(원작 픽셀, 칸에 맞춤)."""
    key = ('piece', name)
    if key in _cache:
        return _cache[key]
    p = (L or layout())['pieces'][name]
    if 'parts' in p:  # 도심: 거울로 돌린 city_b를 잘라 city_a 옆에
        w = max(at[0] + (c[2] - c[0]) for _, c, _, at in p['parts'])
        h = max(at[1] + (c[3] - c[1]) for _, c, _, at in p['parts'])
        im = Image.new('RGB', (w, h))
        for name_, crop, mir, at in p['parts']:
            s = Image.open(os.path.join(src, name_)).convert('RGB')
            if mir:
                s = s.transpose(Image.FLIP_LEFT_RIGHT)
            im.paste(s.crop(tuple(crop)), tuple(at))
    else:
        im = Image.open(os.path.join(src, p['src'])).convert('RGB')
        if p.get('crop'):
            im = im.crop(tuple(p['crop']))
        k = p.get('scale', 1.0)
        if k != 1.0:
            im = im.resize((round(im.width * k), round(im.height * k)), Image.BOX if k < 1 else Image.LANCZOS)
    if p.get('photo'):
        im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=2))
    _cache[key] = im = fit(im)
    return im


XF = {'': None, 'h': Image.FLIP_LEFT_RIGHT, 'v': Image.FLIP_TOP_BOTTOM, 'r90': Image.ROTATE_90, 'r180': Image.ROTATE_180, 'r270': Image.ROTATE_270}


def xf_img(im, how):
    return im if XF[how] is None else im.transpose(XF[how])


def xf_arr(a, how):
    """칸 배열을 그림과 같은 꼴로 (PIL ROTATE_90 = 반시계 = np.rot90 k=1)."""
    return {'': a, 'h': a[:, ::-1], 'v': a[::-1, :], 'r90': np.rot90(a, 1), 'r180': np.rot90(a, 2), 'r270': np.rot90(a, 3)}[how].copy()


def piece_walk(src, name, L):
    im = piece(src, name, L)
    p = L['pieces'][name]['walk']
    w = np.full((im.height // ART_T, im.width // ART_T), p.get('base') == 'open')
    return apply_fix(w, p.get('fix', []))


def cutout(src, name, L, hx=1):
    """소품 하나: 원본 그림의 box(원본 px)를 오려(가장자리 색과 다른 곳 = 몸, 그 그림자 포함) 칸 tiles [w, h]에 맞게 키우고/줄여
    알파 그림으로. 원본의 위에서 본 차·전차·짐칸·잔해만 (바깥 그림을 그대로 붙이지 않음: 오려 내 팔레트로 땅에 섞음).
    hx > 1: 같은 테두리(원본 px에서 잡은 것)로 SR 그림의 같은 자리를 오려 칸 × hx 크기로 (hi 땅용)."""
    key = ('prop', name, hx)
    if key in _cache:
        return _cache[key]
    from scipy import ndimage
    p = L['props'][name]
    im = Image.open(os.path.join(src, p['src'])).convert('RGB').crop(tuple(p['box']))
    if p.get('poly'):  # 바탕과 색이 비슷한 것(잔해): 손으로 그린 테두리(원본 px)
        mk = Image.new('L', im.size, 0)
        ImageDraw.Draw(mk).polygon([(x - p['box'][0], y - p['box'][1]) for x, y in p['poly']], fill=255)
        m = np.asarray(mk) > 0
    else:  # 가장자리 색(바탕)과 다른 곳
        a = np.asarray(im).astype(np.float32)
        border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
        bg = np.median(border, 0)
        d = np.sqrt(((a - bg) ** 2).sum(-1))
        m = d > p.get('thr', 40)
        m = ndimage.binary_closing(m, iterations=2)
        m = ndimage.binary_fill_holes(m)
        m = ndimage.binary_opening(m, iterations=1)
    lab, n = ndimage.label(m)
    if n > 1:  # 큰 덩이만 (잡티 빼고)
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        m = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= max(sizes) * p.get('keep', 0.25)])
    ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    if hx > 1:
        s, f = src_img(src, p['src'])
        bx = p['box']
        big = s.crop(((bx[0] + x0) * f, (bx[1] + y0) * f, (bx[0] + x1) * f, (bx[1] + y1) * f))
        mk = Image.fromarray((m[y0:y1, x0:x1] * 255).astype(np.uint8)).resize(big.size, Image.LANCZOS)
        mk = mk.point(lambda v: 255 if v >= 128 else 0)
        out = big.convert('RGBA')
        out.putalpha(mk)
    else:
        rgba = np.dstack([np.asarray(im), (m * 255).astype(np.uint8)])[y0:y1, x0:x1]
        out = Image.fromarray(rgba, 'RGBA')
    if p.get('rot'):
        out = out.transpose(XF[p['rot']])
    tw, th = p['tiles'][0] * ART_T * hx, p['tiles'][1] * ART_T * hx
    k = min((tw - 2 * hx) / out.width, (th - 2 * hx) / out.height) * p.get('fill', 1.0)
    out = out.resize((max(1, round(out.width * k)), max(1, round(out.height * k))), Image.LANCZOS if k > 1 else Image.BOX)
    al = np.asarray(out)[..., 3]
    out.putalpha(Image.fromarray(np.where(al > 110, 255, 0).astype(np.uint8)))  # (가장자리 0/255: 팔레트 땅에 번짐 없이)
    _cache[key] = out
    return out


def compose(src, zid, L=None, hx=1):
    """땅 하나: (그림 RGB — 소품까지, 걷는 칸 bool, 소품 칸 목록). hx > 1: 그림만 hx배(SR 그림에서, piece_hi·cutout hx) — 칸은 같음."""
    L = L or layout()
    g = L['grounds'][zid]
    T = ART_T * hx
    blocks = []
    for name, tx, ty, how in g['blocks']:
        im = xf_img(piece_hi(src, name, L) if hx > 1 else piece(src, name, L), how)
        blocks.append((im, xf_arr(piece_walk(src, name, L), how), tx, ty))
    W = max(tx + w.shape[1] for _, w, tx, _ in blocks)
    H = max(ty + w.shape[0] for _, w, _, ty in blocks)
    art = Image.new('RGB', (W * T, H * T))
    walk = np.zeros((H, W), bool)
    for im, w, tx, ty in blocks:
        art.paste(im, (tx * T, ty * T))
        walk[ty:ty + w.shape[0], tx:tx + w.shape[1]] = w
    walk = apply_fix(walk, g.get('fix', []))
    if g.get('seam') and len(blocks) > 1:  # (이음매 다듬기: 빛 맞춤 + 벽 칸의 덤불)
        lines = seam_lines(blocks, T)
        art = seam_tone(art, lines, T)
        art = seam_dress(art, walk, lines, T, canopies(blocks[0][0], T))
    # 소품: 그림자(아래·오른쪽 2 px) 위에 몸, 그 칸은 벽
    shade = Image.new('RGBA', art.size)
    body = Image.new('RGBA', art.size)
    cover = []
    for pr in g.get('props', []):
        name, tx, ty = pr[:3]
        how = pr[3] if len(pr) > 3 else ''
        sp = L['props'][name]
        im = xf_img(cutout(src, name, L, hx), how)
        tw, th = sp['tiles'] if how not in ('r90', 'r270') else sp['tiles'][::-1]
        ox = tx * T + (tw * T - im.width) // 2
        oy = ty * T + (th * T - im.height) // 2
        sh = Image.new('RGBA', im.size, (8, 10, 16, 0))
        sh.putalpha(im.getchannel('A').point(lambda v: 110 if v else 0))
        shade.alpha_composite(sh, (ox + 2 * hx, oy + 2 * hx))
        body.alpha_composite(im, (ox, oy))
        walk[ty:ty + th, tx:tx + tw] = False
        cover.append([tx, ty, tw, th, name])
    art = art.convert('RGBA')
    art.alpha_composite(shade)
    art.alpha_composite(body)
    art = art.convert('RGB')
    if g.get('neon'):
        art = neon_dress(src, g, L, art, walk, cover, T, hx)
    return art, walk, cover


# ---- 네온 경고 (2026-11-28, docs/9cha_rules.md "현대 방어구 격 고리·도시 네온"): 사용자가 허락받아 가져온 네온 경고 시트(neon_warnings.jpg,
# 검은 바탕의 HUD 경고 표지)에서 글자 없는 것만 오려(테이프는 글자 없는 줄무늬 띠만) 땅에 섞는다. layout neon.items: 원본 px 상자,
# grounds[id].neon: [이름, 칸 x, 칸 y, 칸 w, 칸 h, 꼴, 쓰임] —
#   wall  건물 벽의 빛나는 간판: 덮는 칸이 모두 벽이어야(걷는 칸은 안 바뀜), 더해서(lighter) 빛남 + 둘레 빛
#   bar   바리케이드 테이프: 덮는 칸은 벽이 됨(보이는 것 = 맞는 것), 그림자 위에 진하게
#   floor 목표 자리 바닥의 옅은 표지: 덮는 칸이 모두 열린 칸이어야(grounds에서 검사), 막지 않음
NEON_MODES = ('wall', 'bar', 'floor')


def neon_item(src, L, name, hx):
    """네온 표지 하나: 원본 상자를 오려 검은 바탕을 알파로 (RGBA, 원본 px)."""
    key = ('neon', name)
    if key in _cache:
        return _cache[key]
    N = L['neon']
    it = N['items'][name]
    a = np.asarray(Image.open(os.path.join(src, N['src'])).convert('RGB').crop(tuple(it['box']))).astype(np.float32)
    m = a.max(-1)
    al = np.clip((m - 16) * 255 / (255 - 16), 0, 255)
    rgb = np.clip(a * 255 / np.maximum(m, 1)[..., None], 0, 255)
    h, w = m.shape
    yy, xx = np.mgrid[0:h, 0:w]
    al *= np.clip(np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]) / 3, 0, 1)  # (상자 가장자리 0: 이웃 표지의 빛 빼고)
    out = Image.fromarray(np.dstack([rgb, al]).astype(np.uint8), 'RGBA')
    _cache[key] = out
    return out


def neon_dress(src, g, L, art, walk, cover, T, hx):
    """compose의 끝: 땅(grounds[id].neon)의 네온 표지·테이프를 그림에 섞고, 테이프 칸은 벽으로."""
    from scipy import ndimage
    a = np.asarray(art).astype(np.float32)
    for name, tx, ty, tw, th, how, mode in g['neon']:
        assert mode in NEON_MODES, mode
        if mode == 'wall' and walk[ty:ty + th, tx:tx + tw].any():
            raise SystemExit(f'neon {name} at {tx},{ty}: a sign on walkable tiles (walls only)')
        if mode == 'bar':
            im = xf_img(neon_bar(neon_item(src, L, name, hx), max(tw, th), T, hx, name), how)
        else:
            im = xf_img(neon_item(src, L, name, hx), how)
            k = min(tw * T / im.width, th * T / im.height) * 0.92
            if k > 2:
                raise SystemExit(f'neon {name}: blown up {k:.2f}x (at most 2x of its cell)')
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        ox = tx * T + (tw * T - im.width) // 2
        oy = ty * T + (th * T - im.height) // 2
        p = np.asarray(im).astype(np.float32)
        rgb, al = p[..., :3], p[..., 3:] / 255
        ys, xs = slice(oy, oy + im.height), slice(ox, ox + im.width)
        if mode == 'bar':
            # 테이프: 그림자(아래·오른쪽) 위에 진하게 (알파 × 1.8), 조금 빛
            sh = ndimage.shift(al[..., 0], (2 * hx, 2 * hx), order=0)
            a[ys, xs] *= 1 - (np.clip(sh * 1.8, 0, 1) * 0.45)[..., None]
            k_al = np.clip(al * 1.8, 0, 1)
            a[ys, xs] = a[ys, xs] * (1 - k_al) + rgb * k_al
            walk[ty:ty + th, tx:tx + tw] = False
            cover.append([tx, ty, tw, th, 'neon:' + name])
        else:
            # 간판(더해서 빛남 + 둘레 빛) / 바닥 표지(옅게 칠함)
            pad = 3 * hx
            big = np.zeros((im.height + 2 * pad, im.width + 2 * pad, 3), np.float32)
            big[pad:-pad, pad:-pad] = rgb * al
            halo = ndimage.gaussian_filter(big, (2.5 * hx, 2.5 * hx, 0))
            y0, x0 = oy - pad, ox - pad
            y1, x1 = min(a.shape[0], y0 + big.shape[0]), min(a.shape[1], x0 + big.shape[1])
            cy0, cx0 = max(0, -y0), max(0, -x0)
            y0, x0 = max(0, y0), max(0, x0)
            if mode == 'wall':
                a[ys, xs] = a[ys, xs] * (1 - al * 0.55) + rgb * al
                a[y0:y1, x0:x1] += halo[cy0:cy0 + y1 - y0, cx0:cx0 + x1 - x0] * 0.45
            else:
                a[ys, xs] = a[ys, xs] * (1 - al * 0.5) + rgb * al * 0.5
                a[y0:y1, x0:x1] += halo[cy0:cy0 + y1 - y0, cx0:cx0 + x1 - x0] * 0.15
            cover.append([tx, ty, tw, th, f'{mode}:' + name])
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def neon_bar(it, n, T, hx, name):
    """테이프 바리케이드 한 줄(가로, n칸 × 한 칸): 테이프 띠를 n칸 길이로 줄이고, 얇은 띠(한 칸의 0.6 아래: 경찰선·주의·출입 금지)는
    두 가닥으로 걸고 양 끝에 기둥 — 그 한 줄 칸이 다 막힌 것으로 보이게(보이는 것 = 맞는 것)."""
    k = n * T / it.width
    if k > 2:
        raise SystemExit(f'neon {name}: blown up {k:.2f}x (at most 2x of its cell)')
    band = it.resize((n * T, max(1, round(it.height * k))), Image.LANCZOS)
    out = Image.new('RGBA', (n * T, T))
    if band.height < 0.6 * T:
        post = max(2, round(T * 0.12))
        for c in (0.3, 0.72):
            out.alpha_composite(band, (0, round(T * c - band.height / 2)))
        d = ImageDraw.Draw(out)
        for x in (1, n * T - 1 - post):
            d.rectangle((x, round(T * 0.14), x + post - 1, round(T * 0.88)), fill=(46, 48, 56, 255))
            d.rectangle((x, round(T * 0.14), x + post - 1, round(T * 0.14) + max(1, hx)), fill=(150, 150, 160, 255))
    else:
        out.alpha_composite(band.crop((0, 0, band.width, min(band.height, T))), (0, max(0, (T - band.height) // 2)))
    return out


def neon_glows(g):
    """밤 땅의 빛 지도에 더할 네온 빛: [칸 가운데 x, y, 반지름 칸, 세기]."""
    k = {'wall': (1.4, 200), 'bar': (1.1, 130), 'floor': (1.3, 110)}
    return [[tx + tw / 2, ty + th / 2, max(tw, th) / 2 * k[m][0], k[m][1]] for _, tx, ty, tw, th, _, m in g.get('neon', [])]


def palette(src, L=None):
    """도심(가중 2) + 다른 땅 셋을 섞은 그림에서 중앙 분할 PAL_N색."""
    L = L or layout()
    tiles = []
    for zid in L['grounds']:
        im = compose(src, zid, L)[0]
        im.thumbnail((400, 400), Image.BOX)
        tiles += [im] * (2 if zid == 'ct_downtown' else 1)
    w = sum(t.width for t in tiles)
    h = max(t.height for t in tiles)
    mosaic = Image.new('RGB', (w, h))
    x = 0
    for t in tiles:
        mosaic.paste(t, (x, 0))
        x += t.width
    return mosaic.quantize(PAL_N, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def quant(im, pal):
    return im.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')



# ---- 걷는 칸
def apply_fix(walk, fixes):
    for f in fixes:
        kind, x0, y0, x1, y1 = f
        walk[y0:y1 + 1, x0:x1 + 1] = kind == 'open'
    return walk


def keep_reachable(walk, start):
    H, W = walk.shape
    walk[0, :] = walk[-1, :] = False
    walk[:, 0] = walk[:, -1] = False
    seen = np.zeros_like(walk)
    if start is None:  # (손 고침 전: 가장 큰 덩이에서)
        from scipy import ndimage
        lab, n = ndimage.label(walk)
        if not n:
            return seen
        big = np.bincount(lab.ravel())[1:].argmax() + 1
        ys, xs = np.nonzero(lab == big)
        start = (int(xs[len(xs) // 2]), int(ys[len(ys) // 2]))
    sx, sy = start
    if not walk[sy, sx]:
        raise SystemExit(f'start {start} is a wall')
    q = [(sx, sy)]
    seen[sy, sx] = True
    while q:
        x, y = q.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H and walk[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((nx, ny))
    return seen


def camps(walk, n=10, r=3):
    """자리 잡기 좋은 곳(광장·주차장·교차로): 둘레 r칸이 가장 넓게 열린 칸들(서로 2r 넘게 떨어지게), 넓은 곳부터 n개.
    다른 작업의 영역 몬스터 무리(사냥터의 진지)가 쓸 수 있게 매니페스트 yhunt[id].camps = [[x, y, 열린 칸 수], …]."""
    from scipy import ndimage
    H, W = walk.shape
    k = np.ones((2 * r + 1, 2 * r + 1))
    score = ndimage.convolve(walk.astype(float), k, mode='constant') * walk
    out = []
    for idx in np.argsort(-score, axis=None):
        y, x = divmod(int(idx), W)
        if score[y, x] < (2 * r + 1) ** 2 * 0.6 or len(out) >= n:
            break
        if all(max(abs(x - a), abs(y - b)) > 2 * r for a, b, _ in out):
            out.append((x, y, int(score[y, x])))
    return [list(c) for c in out]


def overlay(art, walk, path, camp=(), spots=(), cover=(), lamps=(), k=PX):
    """겹쳐 본 그림: 붉음 = 벽, 하늘색 원 = 무리터, 노란 마름모 = 목표 자리, 초록 테 = 소품(벽), 흰 점 = 가로등; 5칸마다 좌표."""
    big = art.resize((art.width * k, art.height * k), Image.NEAREST).convert('RGBA')
    T = ART_T * k
    ov = Image.new('RGBA', big.size)
    d = ImageDraw.Draw(ov)
    H, W = walk.shape
    for y in range(H):
        for x in range(W):
            if not walk[y, x]:
                d.rectangle((x * T, y * T, x * T + T - 1, y * T + T - 1), fill=(255, 0, 0, 90))
            d.rectangle((x * T, y * T, x * T + T - 1, y * T + T - 1), outline=(0, 0, 0, 40 if (x % 5 and y % 5) else 110))
    for tx, ty, tw, th, _ in cover:
        d.rectangle((tx * T, ty * T, (tx + tw) * T - 1, (ty + th) * T - 1), outline=(0, 255, 0, 255), width=2)
    for cx, cy, _ in camp:
        d.ellipse((cx * T - T // 2, cy * T - T // 2, cx * T + T + T // 2, cy * T + T + T // 2), outline=(0, 255, 255, 255), width=3)
    for p in spots:
        cx, cy = (p[0] + 0.5) * T, (p[1] + 0.5) * T
        d.polygon([(cx, cy - T), (cx + T, cy), (cx, cy + T), (cx - T, cy)], outline=(255, 230, 0, 255), width=3)
    for lx, ly in lamps:
        cx, cy = (lx + 0.5) * T, (ly + 0.5) * T
        d.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=(255, 255, 255, 255))
    for x in range(0, W, 5):
        for y in range(0, H, 5):
            d.text((x * T + 2, y * T + 1), f'{x},{y}', fill=(255, 255, 0, 255))
    big.alpha_composite(ov)
    big.convert('RGB').save(path, quality=85)


def gridpic(art, path):
    """손 고침용: 칸 선(5칸마다 굵게)과 번호만."""
    big = art.resize((art.width * PX, art.height * PX), Image.NEAREST).convert('RGBA')
    d = ImageDraw.Draw(big)
    W, H = art.width // ART_T, art.height // ART_T
    for x in range(W + 1):
        d.line((x * TILE, 0, x * TILE, big.height), fill=(255, 255, 0) if x % 5 == 0 else (0, 0, 0), width=2 if x % 5 == 0 else 1)
    for y in range(H + 1):
        d.line((0, y * TILE, big.width, y * TILE), fill=(255, 255, 0) if y % 5 == 0 else (0, 0, 0), width=2 if y % 5 == 0 else 1)
    for x in range(0, W, 5):
        for y in range(0, H, 5):
            d.rectangle((x * TILE + 2, y * TILE + 2, x * TILE + 40, y * TILE + 14), fill=(0, 0, 0))
            d.text((x * TILE + 4, y * TILE + 3), f'{x},{y}', fill=(255, 255, 0))
    big.convert('RGB').save(path, quality=88)


LIGHT_K = 4  # 밤 땅의 빛 지도: 칸 하나 = 4 px (abyss.js abyssLights가 어둠에서 덜어 냄)


def night_light(art, lamps, r=2.6, glows=()):
    """밤 땅(도심)의 빛 지도: 가로등마다 둥근 웅덩이(반지름 r칸) + 그림에서 스스로 빛나는 곳(간판·네온·불 켜진 창: 밝고 채도 높은 점)을
    작게. 회색(0~255) = 덜어 낼 어둠의 몫."""
    from scipy import ndimage
    a = np.asarray(art).astype(np.float32)
    mx, mn = a.max(-1), a.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1)
    neon = ((mx > 150) & (sat > 0.45)).astype(np.float32)
    H, W = art.height // ART_T * LIGHT_K, art.width // ART_T * LIGHT_K
    im = Image.fromarray((neon * 255).astype(np.uint8)).resize((W, H), Image.BOX)
    glow = np.asarray(im.filter(ImageFilter.GaussianBlur(2))).astype(np.float32) * 2.5
    yy, xx = np.mgrid[0:H, 0:W]
    disc = np.zeros((H, W), np.float32)
    for lx, ly in lamps:
        d = np.hypot(xx - (lx + 0.5) * LIGHT_K, yy - (ly + 0.5) * LIGHT_K) / (r * LIGHT_K)
        disc = np.maximum(disc, np.clip(1 - d, 0, 1) ** 0.7 * 230)
    for gx, gy, gr, gs in glows:  # (네온 간판·테이프·바닥 표지의 빛: neon_glows)
        d = np.hypot(xx + 0.5 - gx * LIGHT_K, yy + 0.5 - gy * LIGHT_K) / (gr * LIGHT_K)
        disc = np.maximum(disc, np.clip(1 - d, 0, 1) ** 0.8 * gs)
    out = np.maximum(np.clip(glow, 0, 150), disc)
    return Image.fromarray(np.clip(ndimage.uniform_filter(out, 2), 0, 255).astype(np.uint8))


def grounds(src, gear, *argv):
    """땅 넷 → GEAR_DIR/ycity_add/yhunt/<id>_base.webp(땅 한 장, 원작 픽셀) [+ <id>_light.webp 밤 빛 지도] + index.json(걷는 칸·무리터·
    목표 자리). work/에 겹쳐 본 그림(<id>_walk.jpg: 붉음 = 벽, 하늘색 = 무리터, 노랑 = 목표 자리, 초록 테 = 소품)."""
    out = os.path.join(gear, 'ycity_add', 'yhunt')
    work = os.path.join(gear, 'ycity_add', 'work')
    os.makedirs(out, exist_ok=True)
    os.makedirs(work, exist_ok=True)
    L = layout()
    pal = palette(src, L)
    pal.save(os.path.join(work, 'palette.png'))
    only = [a for a in argv if a in L['grounds']]
    old = os.path.join(out, 'index.json')
    idx = json.load(open(old, encoding='utf-8')) if only and os.path.isfile(old) else {}
    for zid, g in L['grounds'].items():
        if only and zid not in only:
            continue
        raw, walk, cover = compose(src, zid, L)
        art = quant(raw, pal)
        art.save(os.path.join(work, zid + '_art.png'))
        start = g['start']
        walk = keep_reachable(walk, start)
        H, W = walk.shape
        # 손으로 적은 자리는 열린(닿는) 칸이어야
        bad = [f'{k} {pnt[:2]}' for k in ('camps', 'spots') for pnt in g.get(k, []) if not walk[pnt[1], pnt[0]]]
        bad += [f'neon floor {n[:3]}' for n in g.get('neon', []) if n[6] == 'floor' and not walk[n[2]:n[2] + n[4], n[1]:n[1] + n[3]].all()]
        if bad:
            raise SystemExit(f'{zid}: walls (or cut off): {", ".join(bad)}')
        lamps = g.get('lamps') or []
        if lamps == 'auto':  # 밤 땅: 길가(벽에 맞닿은 열린 칸)마다 6칸 넘게 띄워 가로등
            from scipy import ndimage
            edge = walk & ndimage.binary_dilation(~walk, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])
            lamps = []
            for y, x in zip(*np.nonzero(edge)):
                if all(max(abs(x - a), abs(y - b)) >= g.get('lamp_gap', 6) for a, b in lamps):
                    lamps.append((int(x), int(y)))
        own = [[x, y, n] for x, y, n in g.get('camps', [])]
        cp = own + [c for c in camps(walk, n=12, r=2) if all(max(abs(c[0] - a), abs(c[1] - b)) > 5 for a, b, _ in own)][:max(0, 12 - len(own))]
        overlay(art, walk, os.path.join(work, zid + '_walk.jpg'), cp, spots=g.get('spots', []), cover=cover, lamps=lamps, k=1)
        if '--grid' in argv:
            gridpic(art, os.path.join(work, zid + '_grid.jpg'))
        for n in os.listdir(out):
            if n.startswith(zid + '_'):
                os.remove(os.path.join(out, n))
        px, shown = PX, art
        if sr_dir():  # (화질 점검: 게임 px 그대로의 그림 — 팔레트로 묶지 않음, SR 그림이라 JPG 잡티가 이미 없다)
            shown = compose(src, zid, L, HX)[0]
            shown.save(os.path.join(work, zid + '_art_hi.png'))
            px = PX // HX
        if shown is art:
            # (무손실 2026-12-13: 손실 76은 APK 크기 때문 — 크기 한도 없음, 그래픽이 먼저)
            art.save(os.path.join(out, f'{zid}_base.webp'), 'WEBP', lossless=True, method=6, quality=100)
        else:  # (이계·심연 땅 픽셀 결 2026-11-30: 연의 픽셀 결, 무손실 — tools/ground_pixel.py)
            from ground_pixel import save_base
            save_base(shown, os.path.join(out, f'{zid}_base.webp'), zid)
        meta = {}
        if lamps:
            lm = night_light(art, lamps, glows=neon_glows(g))
            z0 = Image.new('L', lm.size, 0)
            Image.merge('RGBA', (z0, z0, z0, lm)).save(os.path.join(out, f'{zid}_light.webp'), 'WEBP', lossless=True, method=6, quality=100)
            lm.save(os.path.join(work, f'{zid}_light.png'))
            meta['light'] = LIGHT_K
            meta['lamps'] = len(lamps)
        if g.get('spots'):
            meta['spots'] = [p[:2] for p in g['spots']]
            meta['near'] = True  # (abyss.js goalSpots: 영웅 자리에서 가까운 차례로 — 자리가 목표 수보다 많아도 됨)
        idx[zid] = {'w': W * TILE, 'h': H * TILE, 'chunk': CHUNK, 'cols': W, 'rows': H, 'px': px, 'ext': 'webp', 'base': [shown.width, shown.height],
                    'grow': False, 'camps': cp, 'walk': [''.join('.' if walk[y, x] else '#' for x in range(W)) for y in range(H)], 'start': start, **meta}
        size = sum(os.path.getsize(os.path.join(out, n)) for n in os.listdir(out) if n.startswith(zid + '_'))
        print(zid, art.size, f'{W}x{H} tiles', f'open {int(walk.sum())} ({walk.mean():.0%})', f'props {len(cover)}', f'{size / 1024:.0f} KB')
    json.dump(idx, open(old, 'w', encoding='utf-8'), ensure_ascii=False)



# ---- 현대 몬스터: 원작 아바타 서버(남자 몸)에 원작 아이템을 입혀(pi=a|b|…) 네 방향·동작을 받아 연 유닛 꼴 시트로.
# (cd 2 정면, 0 뒤, 3 왼쪽; mt 1 서기, 2 걷기, 3 공격, 6 줍기 — 쓰러짐으로 씀). 크기는 괴수의상 소환수와 같은 0.62배(game.js drawBeast).
# role: 다른 작업의 몬스터 역할(ranged·charger·flank·shield·summoner) 꼬리표 — data.js CITY_ROLES에 그대로.
COORDI = 'https://avatar.baram.nexon.com/Coordi/RenderAvatar/M'
CANVAS_FOOT = (167, 231)
UNIT_K = 0.62
# 외부 리소스 화질 점검 (2026-11-28): 시트는 게임 px의 1.5배(원작 렌더 0.93배)로 — 0.62배로 줄인 픽셀 그림을 보스 배율 1.6~1.8로
# 최근접 키운 덩이 대신, 원작 픽셀에 가깝게. (2배면 원작보다 커져 키우는 셈이라 1.5)
UNIT_HD = 1.5
UNITS = {
    'ct_punk': ('사이버펑크 선동꾼', ['사이버펑크의상(남)', '사이버펑크헤어(남)', '사이버펑크헤드셋', '사이버펑크메가폰'], 'summoner'),
    'ct_dj': ('방독면 DJ 총잡이', ['사이버디제잉의상(남)', '사이버디제잉헤어(남)', '사이버디제잉방독면', 'AK-47'], 'ranged'),
    'ct_space': ('2088 우주 대원', ['우주복2088의상(남)', '우주탐사대원헬멧', '우주레이저건'], 'ranged'),
    'ct_rider': ('블랙 라이더', ['블랙라이더수트(남)', '블랙라이더헬멧(남)', 'SG-870.v2'], 'charger'),
    'ct_vr': ('VR 격투가', ['VR수트(남)', 'VR헤드셋', 'VR장갑'], 'flank'),
    'ct_suit': ('정장 조직원', ['정장', '정장중절모', '릴렉스선글라스', 'M4A1.Aim'], 'ranged'),
    'ct_school': ('교복 불량배', ['명문교복(남)', '명문교복헌팅캡', '매드사이버건틀렛'], None),
    'ct_army': ('블루 특공 저격수', ['베이직블루군복', '베이직블루헬멧', 'TRG-21'], 'ranged'),
    'ct_shield': ('진압 방패병', ['베이직레드군복', '베이직블루헬멧', '매드사이버베리어', '매드사이버건틀렛'], 'shield'),
    'ct_captain': ('이계 분대장', ['우주복2088의상(남)', '우주탐사캡틴헬멧', '매드사이버날개', '매드사이버베리어', 'M4A1.Aim'], 'ranged'),
}
ROWS = [('walk_down', 2, 2), ('walk_up', 0, 2), ('walk_side', 3, 2), ('atk_down', 2, 3), ('atk_up', 0, 3), ('atk_side', 3, 3),
        ('idle_down', 2, 1), ('idle_up', 0, 1), ('idle_side', 3, 1), ('dead', 2, 6)]
MS = {'walk': 150, 'atk': 110, 'idle': 600, 'dead': 200}


def coordi_get(items, cd, mt, cache):
    import urllib.parse
    import urllib.request
    key = os.path.join(cache, '_'.join(it.encode('utf-8').hex()[:12] for it in items) + f'_{cd}_{mt}.gif')
    if not os.path.exists(key):
        q = f'?cd={cd}&mt={mt}&pi=' + '|'.join(urllib.parse.quote(x) for x in items)
        err = None
        for _ in range(3):
            try:
                data = urllib.request.urlopen(COORDI + q, timeout=40).read()
                break
            except Exception as e:  # noqa: BLE001
                err = e
        else:
            raise err
        open(key, 'wb').write(data)
    im = Image.open(key)
    out = []
    try:
        i = 0
        while True:
            im.seek(i)
            out.append(im.convert('RGBA').copy())
            i += 1
    except EOFError:
        pass
    return out


def shrink(im, k):
    """알파를 미리 곱해 박스로 줄이고 가장자리는 0/255 (sahyung_assets.half와 같은 규칙)."""
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3:4] / 255.0
    pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    ch = [np.asarray(Image.fromarray(pm[..., c]).resize((w, h), Image.BOX)) for c in range(4)]
    r = np.stack(ch, -1)
    A_ = r[..., 3:4]
    rgb = np.where(A_ > 0, r[..., :3] / np.maximum(A_, 1e-3) * 255.0, 0)
    alpha = np.where(A_[..., 0] >= 110, 255, 0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), alpha[..., None]], -1).astype(np.uint8), 'RGBA')


def bbox_of(ims):
    b = None
    for f in ims:
        bb = f.getchannel('A').getbbox()
        if bb:
            b = bb if b is None else (min(b[0], bb[0]), min(b[1], bb[1]), max(b[2], bb[2]), max(b[3], bb[3]))
    return b


def units(gear, *argv):
    root = os.path.join(gear, 'ycity_add')
    out, mon, cache = os.path.join(root, 'yunit'), os.path.join(root, 'mon'), os.path.join(root, 'work', 'coordi')
    for d in (out, mon, cache):
        os.makedirs(d, exist_ok=True)
    idx = {}
    for uid, (name, items, role) in UNITS.items():
        rows, hi_rows = {}, {}
        for an, cd, mt in ROWS:
            fr = coordi_get(items, cd, mt, cache)
            if an.startswith('idle'):
                fr = fr[:2]
            if an == 'dead':
                fr = fr[-1:]  # 주저앉은 마지막 프레임 하나
            rows[an] = [shrink(f, UNIT_K) for f in fr]
            hi_rows[an] = [shrink(f, UNIT_K * UNIT_HD) for f in fr]
        body = bbox_of(rows['walk_down'] + rows['walk_side'] + rows['walk_up'])
        allb = bbox_of([f for v in rows.values() for f in v])
        bw, bh = body[2] - body[0], body[3] - body[1]
        # 효과(메가폰 음파·VR 빛·날개)는 몸 상자 둘레 반까지만
        lim = (body[0] - bw // 2, body[1] - bh // 2, body[2] + bw // 2, body[3] + bh // 4)
        x0, y0 = max(allb[0], lim[0], 0), max(allb[1], lim[1], 0)
        x1, y1 = min(allb[2], lim[2]) + 1, min(allb[3], lim[3]) + 1
        x1 += (x1 - x0) % 2  # (칸은 짝수: hd 1.5배 시트의 칸이 온 px)
        y1 += (y1 - y0) % 2
        cw, ch = x1 - x0, y1 - y0
        fx, fy = round(CANVAS_FOOT[0] * UNIT_K) - x0, round(CANVAS_FOOT[1] * UNIT_K) - y0
        cols = max(len(v) for v in rows.values())
        # 시트는 원작 렌더의 0.93배(UNIT_K × UNIT_HD) — 게임 px의 1.5배(매니페스트 hd, game.js drawYunit). 칸·발은 게임 px.
        H_ = UNIT_HD
        sheet = Image.new('RGBA', (int(cols * cw * H_), int(len(rows) * ch * H_)))
        anims = {}
        for r, (an, fr) in enumerate(rows.items()):
            for c, f in enumerate(hi_rows[an]):
                sheet.paste(f.crop((int(x0 * H_), int(y0 * H_), int(x0 * H_) + int(cw * H_), int(y0 * H_) + int(ch * H_))), (int(c * cw * H_), int(r * ch * H_)))
            anims[an] = {'row': r, 'n': len(fr), 'ms': MS[an.split('_')[0]]}
        sheet.save(os.path.join(out, uid + '.webp'), 'WEBP', lossless=True, method=6)
        pic = rows['idle_down'][0].crop(rows['idle_down'][0].getbbox())
        hp = hi_rows['idle_down'][0]
        hp.crop(hp.getbbox()).save(os.path.join(mon, uid + '.png'), optimize=True)  # (카드 그림도 hd: CSS가 크기를 정함)
        idx[uid] = {'cell': [cw, ch], 'foot': [fx, fy], 'anims': anims, 'cols': cols, 'name': name, 'ext': 'webp', 'role': role, 'hd': UNIT_HD,
                    'foot_w': max(10, (body[2] - body[0]) // 2), 'w': pic.width, 'h': pic.height, 'items': items}
        print(uid, name, 'cell', cw, ch, os.path.getsize(os.path.join(out, uid + '.webp')) // 1024, 'KB')
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # 모아 보기
    tiles = [Image.open(os.path.join(out, u + '.webp')) for u in idx]
    W_ = sum(t.width for t in tiles[:5])
    H_ = max(t.height for t in tiles[:5]) + max(t.height for t in tiles[5:])
    sheet = Image.new('RGBA', (max(W_, sum(t.width for t in tiles[5:])), H_), (70, 75, 80, 255))
    x = y = 0
    for i, t in enumerate(tiles):
        if i == 5:
            x, y = 0, max(t.height for t in tiles[:5])
        sheet.alpha_composite(t, (x, y))
        x += t.width
    sheet.save(os.path.join(root, 'work', 'units_all.png'))


def icons(gear, refdir=None):
    """현대 무기·방어구의 원작 아이템 렌더를 연 아이콘 틀에 (fetch_icons.normalise) → ycity_add/gicon/<hex>.png + index.json."""
    import fetch_gear
    import fetch_icons
    import subprocess
    js = "import('./web/js/items.js').then(m => console.log(JSON.stringify(m.cityPictures())))"
    names = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, 'ycity_add', 'gicon')
    os.makedirs(out, exist_ok=True)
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


GUNS = {'ak': 'AK-47', 'laser': '우주레이저건'}
CLASSES = ['warrior', 'rogue', 'mage', 'poet', 'archer', 'lancer', 'monk', 'magus', 'celestial', 'dokkaebi', 'reaper']


def worn(gear, src, *argv):
    """AK-47·우주레이저건을 연 영웅 손에 (tools/sinsu_worn.py 그대로, sahyung_assets.worn과 같은 길) → ycity_add/worn/."""
    import sinsu_worn
    work = os.path.join(gear, 'ycity_add', 'work')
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
    cfg = os.path.join(work, 'city_worn.json')
    json.dump({f'ct_gun_{k}_{c}': {'item': n, 'mode': 'weapon', 'classes': [c]} for k, n in GUNS.items() for c in CLASSES},
              open(cfg, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    raw = os.path.join(gear, 'sinsu_worn', 'raw')
    os.makedirs(raw, exist_ok=True)
    wr = os.path.join(work, 'sinsu_worn')
    if not os.path.exists(wr):
        os.symlink(os.path.join(gear, 'sinsu_worn'), wr)
    sinsu_worn.fetch(work, cfg, *[a for a in argv if a == '--quick'])
    outd = os.path.join(work, 'built')
    sinsu_worn.build(work, cfg, outd)
    dst = os.path.join(gear, 'ycity_add', 'worn')
    os.makedirs(dst, exist_ok=True)
    idx = json.load(open(os.path.join(outd, 'index.json'), encoding='utf-8'))
    for cls, ps in idx.items():
        for piece, meta in ps.items():
            fn = os.path.basename(meta['file'])
            web = fn[:-4] + '.webp'
            Image.open(os.path.join(outd, fn)).save(os.path.join(dst, web), 'WEBP', lossless=True, method=6)
            meta['file'] = 'sinsu/' + web
    json.dump(idx, open(os.path.join(dst, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('worn layers', sum(len(v) for v in idx.values()))


def extras(src, gear):
    """바닥 무늬(지형을 끈 설정에서 쓰는 256 px 바닥: 각 땅의 걷는 곳 한 조각, 2배)와 지도 탭 그림(땅 넷의 그림으로 짠 섬 지도, ui/igye.webp)."""
    root = os.path.join(gear, 'ycity_add')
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
        # (팔레트 PNG: APK 크기)
        floor_pic(root, zid, art, x0, y0, pal).save(os.path.join(fl, f'y_{zid}.png'), optimize=True)
    print('floor', len(idx))
    overview(gear, 'igye')  # (지도 탭: 땅 그림으로 짠 한눈 지도 — 바깥 그림 fantasy_citymap은 안 씀)


def floor_pic(root, zid, art, x0, y0, pal):
    """지형을 끈 설정의 바닥 256 px: hi 그림(work/<id>_art_hi.png, 게임 px)이 있으면 그 자리 256 px 그대로(256색 PNG),
    없으면 예전처럼 원작 픽셀 128 px을 두 배 최근접·땅 팔레트."""
    hi = os.path.join(root, 'work', zid + '_art_hi.png')
    if os.path.isfile(hi):
        h = Image.open(hi).convert('RGB')
        return h.crop((x0 * HX, y0 * HX, x0 * HX + 256, y0 * HX + 256)).quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    return art.crop((x0, y0, x0 + 128, y0 + 128)).resize((256, 256), Image.NEAREST).quantize(palette=pal, dither=Image.Dither.NONE)


# ---- 지도 탭 그림: 게임의 땅 그림으로 짠 한눈 지도 (2026-11-28 사용자 규칙 "바깥 그림을 그대로 붙이지 말 것")
# 예전 '이계'(fantasy_citymap 64색)·'심연'(dungeon_rooms 64색) 탭 그림은 바깥 그림을 거의 그대로 줄인 것이라 버리고, 그 탭의 사냥터 땅
# 그림(work/<id>_art.png — 게임에 깔리는 그 그림)을 작게 줄여 어두운 바탕 위의 섬으로, data.js의 핀 자리(at)에 섬의 가운데가 오게 놓는다.
MAPIMG = {
    'igye': {'root': 'ycity_add', 'size': (640, 640), 'k': 0.27, 'bg': (10, 14, 30), 'bg2': (24, 34, 66), 'rim': (90, 170, 255), 'n': None},
    'simyeon': {'root': 'yabyss_add', 'size': (720, 560), 'k': 0.40, 'bg': (14, 4, 4), 'bg2': (46, 10, 8), 'rim': (255, 70, 40), 'n': None},
}


def stage_pins(tab):
    """data.js에서 그 지도 탭의 땅과 핀 자리: [(id, x, y)]."""
    import re
    js = open(os.path.join(ROOT, 'web', 'js', 'data.js'), encoding='utf-8').read()
    out = []
    for m in re.finditer(r"\{ id: '([a-z_0-9]+)'[^\n]*?map: '" + tab + r"', at: \[([\d.]+), ([\d.]+)\]", js):
        out.append((m.group(1), float(m.group(2)), float(m.group(3))))
    return out


def overview(gear, tab, out_path=None):
    from scipy import ndimage
    c = MAPIMG[tab]
    W, H = c['size']
    rng = np.random.default_rng(7)
    # 바탕: 어둠 속 결(원작 픽셀 4 px 덩이의 잡음) + 가운데로 갈수록 조금 밝게
    n = rng.random((H // 4 + 1, W // 4 + 1))
    n = np.kron(n, np.ones((4, 4)))[:H, :W]
    yy, xx = np.mgrid[0:H, 0:W]
    v = np.clip(1 - np.hypot((xx - W / 2) / W, (yy - H / 2) / H) * 1.6, 0, 1) * 0.6 + n * 0.25
    bg = np.array(c['bg'], np.float32) + (np.array(c['bg2'], np.float32) - np.array(c['bg'], np.float32)) * v[..., None]
    canvas = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8)).convert('RGBA')
    pins = stage_pins(tab)
    centers = []
    for gid, ax, ay in sorted(pins, key=lambda p: p[2]):
        hi = os.path.join(gear, c['root'], 'work', gid + '_art_hi.png')  # (화질 점검: 게임 px 그림이 있으면 그것을 줄임)
        art = Image.open(hi if os.path.isfile(hi) else os.path.join(gear, c['root'], 'work', gid + '_art.png')).convert('RGB')
        k = c['k'] * H / max(art.size)
        sm = art.resize((max(1, round(art.width * k)), max(1, round(art.height * k))), Image.LANCZOS if os.path.isfile(hi) else Image.BOX)
        # 섬의 가장자리: 둥근 네모를 거친 잡음으로 갉아 냄(무너진 땅 조각), 둘레에 빛 테·아래 그림자
        w, h = sm.size
        r = min(w, h) * 0.18
        mk = Image.new('L', (w, h), 0)
        ImageDraw.Draw(mk).rounded_rectangle((0, 0, w - 1, h - 1), radius=r, fill=255)
        m = np.asarray(mk) > 0
        bite = ndimage.zoom(rng.random((h // 6 + 2, w // 6 + 2)), 6, order=0)[:h, :w]
        dist = ndimage.distance_transform_edt(m)
        m &= ~((dist < 5) & (bite < 0.45))
        alpha = Image.fromarray((m * 255).astype(np.uint8))
        x0 = int(round(ax * W - w / 2))
        y0 = int(round(ay * H - h / 2))
        x0 = max(4, min(W - w - 4, x0))
        y0 = max(4, min(H - h - 4, y0))
        ring = ndimage.binary_dilation(m, iterations=3) & ~m
        glow = Image.new('RGBA', (w + 12, h + 12))
        ga = np.zeros((h + 12, w + 12), np.uint8)
        ga[6:6 + h, 6:6 + w] = ring * 255
        ga = np.asarray(Image.fromarray(ga).filter(ImageFilter.GaussianBlur(1.5)))
        glow = Image.fromarray(np.dstack([np.full_like(ga, c['rim'][0]), np.full_like(ga, c['rim'][1]), np.full_like(ga, c['rim'][2]), ga]), 'RGBA')
        sh = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        sh.putalpha(alpha.point(lambda a: 150 if a else 0))
        canvas.alpha_composite(sh, (x0 + 5, y0 + 7))
        canvas.alpha_composite(glow, (x0 - 6, y0 - 6))
        isl = sm.convert('RGBA')
        isl.putalpha(alpha)
        canvas.alpha_composite(isl, (x0, y0))
        centers.append((x0 + w / 2, y0 + h / 2))
    # 섬 사이의 길(핀 순서 = 여는 차례): 빛 점선
    d = ImageDraw.Draw(canvas)
    order = [p for p in pins]
    for (a, ax, ay), (b, bx, by) in zip(order, order[1:]):
        L = int(np.hypot((bx - ax) * W, (by - ay) * H))
        for i in range(0, L, 10):
            t = i / max(1, L)
            px, py = ax * W + (bx - ax) * W * t, ay * H + (by - ay) * H * t
            d.rectangle((px - 1, py - 1, px + 1, py + 1), fill=c['rim'] + (150,))
    # (화질 점검 2026-11-28: 48색으로 묶던 것을 그만둠 — 섬의 그림·빛 테가 띠로 끊겼다. WebP 손실 압축만)
    im = canvas.convert('RGB') if c['n'] is None else canvas.convert('RGB').quantize(c['n'], method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    out_path = out_path or os.path.join(gear, c['root'], 'ui', tab + '.webp')
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    im.save(out_path, 'WEBP', lossless=True, method=6, quality=100)  # (화질 되살림 2026-12-05: 82는 APK 크기 때문, 섬 테와 빛 점선 둘레 얼룩; 2026-12-13 95 손실도 그만, 무손실)
    print('map', tab, im.size, [p[0] for p in pins], os.path.getsize(out_path) // 1024, 'KB')


def mapimg(gear, tab='igye', out_path=None):
    """city_assets.py mapimg GEAR_DIR [igye|simyeon] [OUT]: 지도 탭 그림을 땅 그림으로 다시 짬."""
    overview(gear, tab, out_path)



if __name__ == '__main__':
    {'grounds': grounds, 'units': units, 'icons': icons, 'worn': worn, 'extras': extras, 'mapimg': mapimg}[sys.argv[1]](*sys.argv[2:])
