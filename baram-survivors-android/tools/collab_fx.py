#!/usr/bin/env python3
"""콜라보 무기의 오라와 전용 기술 그림 (2026-12-10, 사용자 "직접그리지말고 이것도 외부 리소스 참고", "오라도 조잡해").

캔버스로 직접 그리던 것(sigfx.js, drawStyledAura)을 버리고 CC0 효과 팩(opengameart, docs/ext_assets.md)을 가공한 시트로:
검은 바탕 → 밝기를 알파로, 흰·잿빛 그림 → 원작 색으로 물들임(밝기에 따른 색 띠), 크기 맞춤, 게임 fx 시트 꼴(fx_ext_sheets.py와 같음).

    collab_fx.py GEAR_DIR      → GEAR_DIR/yfx_ext/<id>.png (+ index.json에 덧붙임)

오라 (발밑에 납작하게 깔리는 고리, 돌며 반복):
  ca_fire    탄지로 불꽃 고리          Auras 001_fire (Kutejnikov, CC0)
  ca_bolt    젠이츠 노란 전기 고리      Auras 003_blue → 노랑
  ca_sharp   이노스케 날 선 푸른 가시    Auras 001_fire → 강철빛
  ca_wind    철쇄아 금빛 바람 고리      Auras 004_purple → 금빛
  ca_dark    참월 검붉은 영압          Auras 002_fire → 검정 심, 붉은 테
  ca_redbolt 유운 검붉은 전기          Auras 003_blue → 검정 심, 붉은 테
  ca_steel   풍마수리검 은빛 고리       Auras 004_purple → 은빛
기술:
  cs_water   물의 호흡: 휘몰아치는 물줄기와 소용돌이  Water Magic Effect 03·04 (Cethiel, CC0)
  cs_thunder 벽력일섬: 노란 번개 줄기           electric.png (CC0) → 노랑, 번쩍임 네 가지
  cs_beast   짐승의 호흡: 톱니 할퀴기 X 자      Slash Effect Collection Lunge Medium (CC0) 겹쳐 X
  cs_wind    바람의 상처: 금빛 톱니 줄기 셋      Slash Effect Collection Lunge Thrust (CC0) → 금빛
  cs_getsuga 월아천충: 푸르스름한 흰 초승달      Slash Effect Collection Circular (CC0) → 푸른 흰빛
  cs_black   흑섬: 사방으로 터지는 검은 번개     electric.png 여섯 갈래 → 검정 심, 붉은 테
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter, ImageSequence

E = 'ext_cc0'
SC = 'fx_oga_slashcoll/Slash Effect Collection/'


def black_to_alpha(a, gain=1.5):
    """검은 바탕 그림: 알파 = 가장 밝은 채널(gain배, 갈색 바닥에서도 보이게), 색 = 그만큼 나눈 값."""
    rgb = a[..., :3].astype(np.float32)
    al0 = rgb.max(-1) * (a[..., 3] / 255.0)
    al = np.minimum(255, al0 * gain)
    k = np.maximum(al0, 1)[..., None] / 255
    col = np.clip(rgb / k, 0, 255)
    return np.dstack([col, al])


def gmap(a, stops, by_alpha=False):
    """밝기(0~1)에 따라 stops [(l, (r,g,b)), ...] 사이 색으로. 알파는 그대로.
    by_alpha: 검은 바탕에서 뽑은 그림은 색이 모두 밝아서, 빛의 세기(알파)로 띠를 고름."""
    l = (a[..., 3] if by_alpha else a[..., :3].max(-1)) / 255.0
    out = a.astype(np.float32).copy()
    ls = [s[0] for s in stops]
    for c in range(3):
        out[..., c] = np.interp(l, ls, [s[1][c] for s in stops])
    return out


def gif(path, step=1):
    return [np.asarray(f.convert('RGBA')).astype(np.float32) for f in ImageSequence.Iterator(Image.open(path))][::step]


def png(path):
    return np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)


def fit(cells, px, up=2.0):
    """모든 칸을 같은 상자(합)로 자르고 긴 변을 px로."""
    cells = same_size(cells)
    m = np.zeros(cells[0].shape[:2], bool)
    for a in cells:
        m |= a[..., 3] > 20
    ys, xs = np.nonzero(m)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    k = min(up, px / max(x1 - x0, y1 - y0))
    out = []
    for a in cells:
        c = a[y0:y1, x0:x1]
        h, w = c.shape[:2]
        nw, nh = max(1, round(w * k)), max(1, round(h * k))
        pm = c.copy()
        pm[..., :3] *= c[..., 3:4] / 255
        r = np.asarray(Image.fromarray(np.clip(pm, 0, 255).astype(np.uint8), 'RGBA').resize((nw, nh), Image.LANCZOS)).astype(np.float32)
        al = r[..., 3]
        col = np.where(al[..., None] > 0, np.clip(r[..., :3] * 255 / np.maximum(al[..., None], 1), 0, 255), 0)
        al = np.where(al < 12, 0, al)
        out.append(np.dstack([col, al]).astype(np.uint8))
    return out


def grid(path, cols, rows, n=None):
    a = png(path)
    h, w = a.shape[0] // rows, a.shape[1] // cols
    cells = [a[r * h:(r + 1) * h, c * w:(c + 1) * w] for r in range(rows) for c in range(cols)]
    return cells[:n] if n else cells


def nearest(cells, k):
    return [np.asarray(Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA').resize((c.shape[1] * k, c.shape[0] * k), Image.NEAREST)).astype(np.float32) for c in cells]


def same_size(cells):
    H = max(c.shape[0] for c in cells)
    W = max(c.shape[1] for c in cells)
    out = []
    for c in cells:
        z = np.zeros((H, W, 4), np.float32)
        y, x = (H - c.shape[0]) // 2, (W - c.shape[1]) // 2
        z[y:y + c.shape[0], x:x + c.shape[1]] = c
        out.append(z)
    return out


def rot(a, deg):
    return np.asarray(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').rotate(deg, Image.BICUBIC, expand=True)).astype(np.float32)


def over(*layers):
    """같은 크기 칸들을 겹침 (밝은 쪽 우선, 알파는 큰 쪽)."""
    out = layers[0].copy()
    for b in layers[1:]:
        m = b[..., 3] > out[..., 3]
        out[m] = b[m]
    return out


def wipe(a, n, axis=1):
    """한쪽 끝에서부터 그어지는 n칸 (가로 axis=1)."""
    W = a.shape[axis]
    cells = []
    for i in range(1, n + 1):
        c = a.copy()
        cut = int(W * i / n)
        if axis == 1:
            c[:, cut:, 3] = 0
        else:
            c[cut:, :, 3] = 0
        cells.append(c)
    return cells


def fade(a, n):
    return [np.dstack([a[..., :3], a[..., 3] * (1 - (i + 1) / (n + 1))]) for i in range(n)]


# 색 띠
FLAME = [(0, (170, 24, 0)), (0.45, (240, 90, 10)), (0.75, (255, 170, 30)), (1, (255, 240, 170))]
CRIMSON = [(0, (120, 0, 12)), (0.5, (230, 40, 30)), (0.85, (255, 150, 90)), (1, (255, 236, 210))]
FIRE_DARK = [(0, (200, 16, 30)), (0.5, (140, 0, 16)), (0.8, (30, 0, 6)), (1, (8, 0, 2))]
STEEL = [(0, (60, 90, 150)), (0.5, (150, 180, 235)), (1, (255, 255, 255))]
GOLD = [(0, (170, 90, 0)), (0.5, (255, 196, 40)), (1, (255, 252, 220))]
YELLOW = [(0, (220, 140, 0)), (0.6, (255, 210, 30)), (1, (255, 246, 160))]
SILVER = [(0, (90, 96, 110)), (0.5, (190, 198, 214)), (1, (255, 255, 255))]
WATER = [(0, (20, 70, 190)), (0.6, (50, 130, 245)), (0.9, (150, 210, 255)), (1, (235, 248, 255))]
MOON = [(0, (30, 90, 210)), (0.55, (140, 200, 255)), (1, (255, 255, 255))]
BLUEFIRE = [(0, (10, 40, 160)), (0.45, (40, 140, 255)), (0.8, (140, 230, 255)), (1, (240, 255, 255))]
BLACKRED = [(0, (235, 20, 34)), (0.55, (170, 0, 20)), (0.85, (24, 0, 6)), (1, (6, 0, 2))]


def sa_ougi(E_, MO):
    """사파 오의 (2026-12-12 "정사 색만 달라 뚜렷하지 않다" → 생김새부터 따로): 검은 마기에 붉은 테, 보통 섞기 ('lighter' 아님, 검정이 보이게).
    검 혈마검륜 (Ninja Throwing Kit 카타나, 땅에 눕혀 칼끝 바깥으로 톱날처럼 돈다), 권 마기 (Kenney Particle Pack 연기, CC0),
    술 혈월 (Cosmic Time 원판을 검붉게), 궁 마익 (hires-slashes 날개를 검게, 테만 붉게). 모두 칸을 겹쳐 놓을 뿐 손으로 그린 것 없음."""
    import math, random
    KP = os.path.join(MO, 'kenney-particle/x/PNG')
    def A(a): return np.clip(a, 0, 255).astype(np.uint8)
    def scale(a, k):
        im = Image.fromarray(A(a), 'RGBA'); return np.asarray(im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS)).astype(np.float32)
    def over(z, a, cx, cy, op=1.0):  # 알파 합성 (검은 연기가 겹쳐 짙어지게)
        h, w = a.shape[:2]; y0, x0 = int(cy - h / 2), int(cx - w / 2)
        ys, xs, ye, xe = max(0, y0), max(0, x0), min(z.shape[0], y0 + h), min(z.shape[1], x0 + w)
        if ye <= ys or xe <= xs: return
        s = a[ys - y0:ye - y0, xs - x0:xe - x0]; d = z[ys:ye, xs:xe]
        sa = s[..., 3:4] / 255 * op; da = d[..., 3:4] / 255; oa = sa + da * (1 - sa)
        d[..., :3] = np.where(oa > 0, (s[..., :3] * sa + d[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6), 0); d[..., 3:4] = oa * 255
    def dark(a, rim=(220, 20, 24), mid=(80, 0, 8), core=(10, 0, 2)):  # 흰 가루 → 가장자리 붉고 속 검게 (짙을수록 검다)
        t = np.clip(a[..., 3] / 255.0 * 1.6, 0, 1) ** 0.7
        o = a.copy()
        for k in range(3): o[..., k] = np.interp(t, [0, 0.35, 1], [rim[k], mid[k], core[k]])
        return o
    def lum_dark(a, st):
        L = (0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]) / 255.0
        o = a.copy()
        for k in range(3): o[..., k] = np.interp(L, [t[0] for t in st], [t[1][k] for t in st])
        return o
    out = {}
    smokes = [scale(black_to_alpha(png(os.path.join(KP, f'smoke_0{i}.png')), 1.2), 1 / 8) for i in (1, 2, 4, 5, 7)]  # 64px
    def mist(W, H, N, base_y, spread, rise, size, seed, op=0.55, frames=24):
        R = random.Random(seed); P = [(R.uniform(-spread, spread), R.random(), R.choice(smokes), R.uniform(0, 360), R.uniform(0.7, 1.2)) for _ in range(N)]
        out = []
        for i in range(frames):
            z = np.zeros((H, W, 4), np.float32)
            for dx, ph, sm, r0, sk in P:
                t = (ph + i / frames) % 1
                a = dark(rot(scale(sm, size * sk * (0.5 + 0.8 * t)), r0 + t * 60))
                over(z, a, W / 2 + dx * (1 - 0.3 * t), base_y - rise * t, op * math.sin(math.pi * t))
            out.append(z)
        return out
    # 1 검 혈마검륜: 핏빛 칼 여덟 자루가 칼끝을 바깥으로 땅에 눕혀 톱날처럼 돈다 + 발밑에서 검은 마기
    kat = png(os.path.join(E_, 'fx_oga_ninja/Ninja Throwing Kit/Katana_Pixel.png'))
    kat = np.asarray(Image.fromarray(A(kat), 'RGBA').resize((104, 104), Image.NEAREST)).astype(np.float32)
    kat[..., :3] = np.maximum(kat[..., :3], 60)
    kat = lum_dark(kat, [(0, (255, 60, 40)), (0.35, (200, 10, 16)), (0.7, (60, 0, 6)), (1, (14, 0, 2))])  # (밝은 칼날일수록 검게, 테만 붉게)
    kat = np.maximum(kat, np.asarray(Image.fromarray(A(kat), 'RGBA').filter(ImageFilter.MaxFilter(3))).astype(np.float32) * [[[0.9, 0.05, 0.08, 1]]])
    ms = mist(200, 150, 14, 112, 50, 70, 0.7, 1, 0.85)
    cells = []
    for i in range(24):
        z = ms[i].copy()
        for k in range(8):
            ang = 2 * math.pi * (k / 8 + i / 24 / 2)
            b = np.asarray(Image.fromarray(A(kat), 'RGBA').rotate(-math.degrees(ang) - 45, Image.BICUBIC, expand=True)).astype(np.float32)  # 카타나는 대각선 그림
            b = np.asarray(Image.fromarray(A(b), 'RGBA').resize((b.shape[1], max(1, int(b.shape[0] * 0.55))), Image.LANCZOS)).astype(np.float32)
            over(z, b, 100 + 40 * math.cos(ang), 112 + 16 * math.sin(ang))
        cells.append(A(z))
    out['sd_ougi_sa_sword'] = cells, 50, False, {}
    # 2 권 마기: 몸 둘레에서 검은 연기가 피어올라 감싼다, 속에 붉은 불씨
    ms = mist(150, 170, 22, 150, 36, 120, 0.85, 2, 0.95)
    emb = scale(black_to_alpha(png(os.path.join(KP, 'spark_01.png'))), 1 / 24); emb = lum_dark(emb, [(0, (120, 0, 0)), (1, (255, 80, 40))])
    R = random.Random(5); E = [(R.uniform(-30, 30), R.random()) for _ in range(10)]
    cells = []
    for i in range(24):
        z = ms[i].copy()
        for dx, ph in E:
            t = (ph + i / 24) % 1; over(z, emb, 75 + dx, 150 - 130 * t, math.sin(math.pi * t))
        cells.append(A(z))
    out['sd_ougi_sa_fist'] = cells, 60, False, {}
    # 3 술 혈월: 등 뒤에 검붉은 달 (Cosmic Time 원판을 검게, 붉은 테) + 둘레 검은 안개
    ct = os.path.join(MO, 'cosmic-time/x/2'); disc = black_to_alpha(png(os.path.join(ct, sorted(os.listdir(ct))[-1])))
    disc = lum_dark(disc, [(0, (10, 0, 2)), (0.4, (60, 0, 6)), (0.8, (200, 16, 20)), (1, (255, 90, 70))])
    disc = fit([disc], 110, 1.0)[0].astype(np.float32)
    moon = np.zeros((96, 96, 4), np.float32); yy, xx = np.mgrid[:96, :96]; rr = np.hypot(xx - 48, yy - 48)
    moon[..., 0] = 90 - rr; moon[..., 1] = 0; moon[..., 2] = 4; moon[..., 3] = np.clip((40 - rr) * 40, 0, 220)  # (검붉은 달 바탕: 그림 한 장 위에 놓는 바닥색)
    ms = mist(170, 170, 14, 120, 60, 60, 0.75, 3, 0.8)
    cells = []
    for i in range(24):
        z = ms[i].copy(); over(z, moon, 85, 85, 0.85); over(z, rot(disc, i * 5), 85, 85, 1.0); cells.append(A(z))
    out['sd_ougi_sa_magic'] = cells, 80, False, {}
    # 4 궁 마익: 날개를 검게 (흰 깃이 짙을수록 검고 테만 붉게), 깃 끝에서 검은 안개
    raw = png(os.path.join(MO, 'hires-slashes/x/High res slashes/Fumiko mockup wings.png'))
    mx, mn = raw[..., :3].max(-1), raw[..., :3].min(-1); wg = raw.copy(); wg[..., 3] *= ((mx - mn) / np.maximum(mx, 1) < 0.15) * (mx > 150); wg = wg[:, :214]
    wim = Image.fromarray(A(wg), 'RGBA'); cells = []
    ms = mist(440, 300, 14, 150, 190, 60, 1.8, 4, 0.8, 16)
    for i in range(16):
        cv = Image.new('RGBA', (440, 300)); cv.paste(wim, (220 - 211, 150 - 92), wim)
        cv = cv.rotate(-12 * math.sin(i / 16 * 2 * math.pi), Image.BICUBIC, center=(220, 150))
        L = np.asarray(cv).astype(np.float32)[:, :222]; w = np.concatenate([L, L[:, ::-1][:, 2:]], 1)
        w = lum_dark(w, [(0, (240, 30, 30)), (0.55, (110, 0, 10)), (0.85, (25, 0, 4)), (1, (8, 0, 2))])
        e = np.asarray(Image.fromarray(A(w), 'RGBA').filter(ImageFilter.MaxFilter(5))).astype(np.float32); e[..., :3] = (200, 10, 16); e[..., 3] *= 0.8
        z = ms[i].copy(); over(z, e, 220, 150); over(z, w, 220, 150); cells.append(z)
    out['sd_ougi_sa_bow'] = [A(c) for c in same_size([scale(c, 140 / c.shape[1]) for c in cells])], 90, False, {}
    return out


def maehwa_cells(MO):
    sh = grid(os.path.join(MO, 'spring-vfx/x/20250519bloomingSakura-Sheet.png'), 5, 8)
    return fit(sh[10:28], 150, up=2.0)


def build_all(gear):
    E_ = os.path.join(gear, E)
    A = lambda f: os.path.join(E_, 'aura_oga_auras', f)
    S = lambda f: os.path.join(E_, SC + f)
    out = {}

    # ---- 오라 (60프레임을 둘에 하나, 납작하게 ky 0.5, 지름 92px) ----
    def aura(src, cmap, add, step=2, ms=50, px=92):
        fr = [black_to_alpha(a) for a in gif(A(src), step)]
        if cmap:
            fr = [gmap(a, cmap, True) for a in fr]
        return fit(fr, px, up=1.0), ms, add, {'ky': 0.5}
    MO = os.path.join(E_, 'more')
    # 탄지로·젠이츠: para의 기울어진 고리(위에서 비스듬히 본 꼴, 그대로 돎) — Animated Particle Effects 1 (para, CC0)
    # (원본 고리 아래쪽이 연두빛이라 불꽃 색 띠로 다시 칠함: 바깥 붉은 주황, 가운데 노랑)
    fire = [gmap(a, FLAME, True) for a in grid(os.path.join(MO, 'para-fx1/x/particlefx_09.png'), 8, 8)[::2]]
    out['ca_fire'] = fit(fire, 74, up=1.0), 50, True, {}
    out['ca_bolt'] = aura('003_blue.gif', YELLOW, False)  # (전기 고리: 끊긴 마디가 돌며 번쩍임)
    out['ca_sharp'] = aura('001_fire.gif', STEEL, False)
    out['ca_wind'] = aura('004_purple.gif', GOLD, False)
    out['ca_dark'] = aura('002_fire.gif', FIRE_DARK, False)
    out['ca_redbolt'] = aura('003_blue.gif', BLACKRED, False)
    out['ca_steel'] = aura('004_purple.gif', SILVER, False)
    # 프리렌: 발밑에서 천천히 도는 흰 푸른 마법진 (Particle Pack light_01, Kenney, CC0)
    lc = gmap(black_to_alpha(png(os.path.join(MO, 'kenney-particle/x/PNG/light_01.png')), 1.1), MOON, True)
    lc[..., 3] *= 0.8
    out['ca_moon'] = fit([rot(lc, i * 7.5) for i in range(12)], 92, up=1.0), 70, True, {'ky': 0.5}
    out['ca_crimson'] = aura('001_fire.gif', CRIMSON, False)  # 메구밍 (붉은 폭렬 마력)
    # 아카자: 푸른 불꽃 투기 (같은 불꽃 오라를 푸른 띠로)
    out['ca_bluefire'] = aura('001_fire.gif', BLUEFIRE, False)
    # 아카자 술식전개 파괴살 나침: 발밑의 눈꽃 나침반 — Particle Pack magic_03(네 바늘 고리)에 star_07(여덟 갈래)을 겹쳐
    # 열두 갈래 눈꽃처럼, 푸른 띠로 칠해 펼쳐지며 돌다 사라짐 (Kenney, CC0)
    kp = os.path.join(MO, 'kenney-particle/x/PNG')
    mg = black_to_alpha(png(os.path.join(kp, 'magic_03.png')), 1.2)
    st = black_to_alpha(png(os.path.join(kp, 'star_07.png')), 1.2)
    st = np.asarray(Image.fromarray(st.clip(0, 255).astype(np.uint8)).resize(mg.shape[1::-1]), float)
    def crot(a, deg):  # (돌려도 크기 그대로: 가운데 자르기)
        r = rot(a, deg)
        h, w = a.shape[:2]
        y0, x0 = (r.shape[0] - h) // 2, (r.shape[1] - w) // 2
        return r[y0:y0 + h, x0:x0 + w]
    COMPASS = [(0, (10, 40, 160)), (0.5, (40, 140, 255)), (1, (150, 228, 255))]  # (흰빛이 눈부셔 끝을 하늘빛에서 멈춤)
    snow = gmap(over(mg, crot(st, 15)), COMPASS, True)
    snow[..., 3] *= 0.75
    seq = []
    for i in range(10):
        f = min(1.0, 0.45 + i * 0.12)
        c = crot(snow, i * 6)
        h, w = c.shape[:2]
        big = np.asarray(Image.fromarray(c.clip(0, 255).astype(np.uint8)).resize((max(2, int(w * f)), max(2, int(h * f)))), float)
        pad = np.zeros_like(c)
        y0, x0 = (h - big.shape[0]) // 2, (w - big.shape[1]) // 2
        pad[y0:y0 + big.shape[0], x0:x0 + big.shape[1]] = big
        seq.append(pad)
    out['cs_compass'] = fit(seq + fade(seq[-1], 3), 150, up=1.0), 55, False, {'ky': 0.5}
    # 파괴살 주먹 자국: star_08 번쩍임이 커졌다 꺼짐 (푸른 띠)
    sp = gmap(black_to_alpha(png(os.path.join(kp, 'star_08.png')), 1.2), COMPASS, True)
    pk = []
    for f in (0.4, 0.75, 1.0, 0.85, 0.6):
        h, w = sp.shape[:2]
        b = np.asarray(Image.fromarray(sp.clip(0, 255).astype(np.uint8)).resize((max(2, int(w * f)), max(2, int(h * f)))), float)
        pad = np.zeros_like(sp)
        pad[(h - b.shape[0]) // 2:(h - b.shape[0]) // 2 + b.shape[0], (w - b.shape[1]) // 2:(w - b.shape[1]) // 2 + b.shape[1]] = b
        pk.append(pad)
    out['cs_punch'] = fit(pk + fade(pk[-1], 2), 64, up=1.0), 45, True, {}
    # 렌고쿠 연옥: 물의 호흡과 같은 휘몰아치는 물줄기 시트를 불꽃 띠로 (Water Magic Effect, Cethiel, CC0)
    wd2 = os.path.join(MO, 'water-magic-effect/x')
    fw = [gmap(png(os.path.join(wd2, g, f'Water__0{i}.png')), FLAME, True) for g in ('03', '04') for i in range(1, 6)]
    out['cs_flamewave'] = fit(fw + fade(fw[-1], 2), 170, up=1.0), 55, True, {}
    # 시노부 접무: 보랏빛 바늘 번쩍임 (Particle Pack star_06, Kenney)
    PURPLE = [(0, (60, 10, 120)), (0.5, (170, 90, 230)), (1, (245, 225, 255))]
    sg = gmap(black_to_alpha(png(os.path.join(kp, 'star_06.png')), 1.2), PURPLE, True)
    sq = []
    for f in (0.5, 1.0, 0.8, 0.55):
        h, w = sg.shape[:2]
        b = np.asarray(Image.fromarray(sg.clip(0, 255).astype(np.uint8)).resize((max(2, int(w * f)), max(2, int(h * f)))), float)
        pad = np.zeros_like(sg)
        pad[(h - b.shape[0]) // 2:(h - b.shape[0]) // 2 + b.shape[0], (w - b.shape[1]) // 2:(w - b.shape[1]) // 2 + b.shape[1]] = b
        sq.append(pad)
    out['cs_sting'] = fit(sq + fade(sq[-1], 2), 72, up=1.0), 45, True, {}
    # 조로 삼도류: 나란한 세 줄 베기 자국이 대각선으로 그어지고 사라짐 (Particle Pack scratch_01, Kenney), 초록 도는 흰빛
    ZG = [(0, (20, 90, 50)), (0.5, (110, 220, 150)), (1, (240, 255, 245))]
    sc = gmap(black_to_alpha(png(os.path.join(kp, 'scratch_01.png')), 1.3), ZG, True)
    out['cs_slash3'] = fit(wipe(sc, 5) + [sc, sc] + fade(sc, 3), 130, up=1.0), 45, True, {}
    # 이타치 만화경 사륜안: 붉은 눈동자(circle_05) 위에 검은 소용돌이(twirl_01) 셋을 120도씩 돌려 겹친 바람개비, 가운데 검은 점.
    # 커지며 돌다 번쩍이고 사라짐 (Particle Pack, Kenney, CC0)
    def sized(a, f):
        h, w = a.shape[:2]
        b = np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8)).resize((max(2, int(w * f)), max(2, int(h * f)))), np.float32)
        if f > 1:  # (키우면 가운데를 잘라 크기 그대로)
            y0, x0 = (b.shape[0] - h) // 2, (b.shape[1] - w) // 2
            return b[y0:y0 + h, x0:x0 + w]
        pad = np.zeros_like(a)
        y0, x0 = (h - b.shape[0]) // 2, (w - b.shape[1]) // 2
        pad[y0:y0 + b.shape[0], x0:x0 + b.shape[1]] = b
        return pad
    from scipy import ndimage
    def glow(c, core, edge, k=0.9, size=7, blur=2.0):  # (검은 심 둘레에 테 빛)
        m = c[..., 3]
        g = ndimage.gaussian_filter(ndimage.grey_dilation(m, size=(size, size)).astype(np.float32), blur)
        o = np.zeros_like(c)
        w = (m / 255.0)[..., None]
        o[..., :3] = np.array(edge) * (1 - w) + np.array(core) * w
        o[..., 3] = np.maximum(np.minimum(255, g * k), m)
        return o
    def paint(*ls):  # (차례대로 덧칠: 아래 → 위)
        o = ls[0].astype(np.float32).copy()
        for b in ls[1:]:
            ab, ao = b[..., 3:4] / 255.0, o[..., 3:4] / 255.0
            a = ab + ao * (1 - ab)
            o[..., :3] = (b[..., :3] * ab + o[..., :3] * ao * (1 - ab)) / np.maximum(a, 1e-6)
            o[..., 3:4] = a * 255
        return o
    disc = black_to_alpha(png(os.path.join(kp, 'circle_05.png')), 3.0)
    ring = sized(disc, 1.12)
    ring[..., :3] = (12, 0, 4)
    disc[..., :3] = (210, 16, 26)
    dot = sized(black_to_alpha(png(os.path.join(kp, 'circle_05.png')), 4.0), 0.16)
    dot[..., :3] = (8, 0, 2)
    tw1 = black_to_alpha(png(os.path.join(kp, 'twirl_01.png')), 2.4)
    tw1[..., :3] = (10, 0, 4)
    tom = sized(tw1, 0.13)  # (작은 초승달 = 곡옥 꼬리)
    H, Wd = disc.shape[:2]
    def tomoe(deg):  # 곡옥 셋: 가운데에서 반지름 0.27 자리, 120도씩
        t = np.zeros_like(disc)
        q = np.radians(deg)
        dy, dx = int(-np.cos(q) * H * 0.15), int(np.sin(q) * Wd * 0.15)
        t = np.roll(np.roll(crot(tom, -deg), dy, 0), dx, 1)
        return t
    three = over(tomoe(0), tomoe(120), tomoe(240))
    flash = gmap(black_to_alpha(png(os.path.join(kp, 'star_08.png')), 1.0), [(0, (120, 0, 10)), (1, (255, 130, 130))], True)
    eye = []
    for i, f in enumerate((0.3, 0.6, 0.85, 1.0, 1.0, 1.0, 1.0, 1.0)):
        e = paint(ring, disc, crot(three, -i * 30), dot)
        if i == 4:
            e = paint(e, sized(flash, 0.9))
        eye.append(sized(e, f))
    out['cs_sharingan'] = fit(eye + fade(eye[-1], 3), 140, up=1.0), 60, False, {}
    # 아마테라스: 꺼지지 않는 검은 불꽃 — Particle Pack flame_01~06(Kenney, CC0)의 모양을 짙은 검정으로, 둘레에 검붉은 테 빛
    fl = []
    for k in (1, 2, 3, 4, 5, 6):
        a = black_to_alpha(png(os.path.join(kp, f'flame_0{k}.png')), 3.0)
        a[..., 3] = np.where(a[..., 3] > 70, np.minimum(255, a[..., 3] * 1.6), a[..., 3] * 0.3)
        fl.append(glow(a, (6, 0, 3), (170, 0, 36), k=0.55, size=9, blur=3.0))
    out['cs_amaterasu'] = fit(fl + fl[:3] + fade(fl[3], 3), 64, up=1.0), 70, False, {}
    # 리바이 회전 베기: 은빛 소용돌이 (Particle Pack twirl_02, Kenney), 돌며 사라짐
    tw = gmap(black_to_alpha(png(os.path.join(kp, 'twirl_02.png')), 1.2), STEEL, True)
    out['cs_spin'] = fit([crot(tw, -i * 30) for i in range(8)] + fade(crot(tw, -240), 3), 150, up=1.0), 40, True, {'ky': 0.6}

    # ---- 물의 호흡: 물줄기가 휘몰아 베고 소용돌이로 (Water Magic Effect 03·04, Cethiel, CC0; 제 물빛 그대로) ----
    wd = os.path.join(MO, 'water-magic-effect/x')
    wv = [png(os.path.join(wd, g, f'Water__0{i}.png')) for g in ('03', '04') for i in range(1, 6)]
    out['cs_water'] = fit(wv + fade(wv[-1], 2), 170, up=1.0), 55, False, {}
    # ---- 벽력일섬: 번개 줄기, 뒤집어 네 가지로 번쩍이고 사라짐 ----
    el = gmap(black_to_alpha(png(os.path.join(E_, 'fx_oga_electric', 'electric.png')), 2.2), YELLOW, True)
    var = [el, el[::-1], el[:, ::-1], el[::-1, ::-1]]
    out['cs_thunder'] = fit(var * 2 + fade(var[0], 3), 200, up=1.0), 50, False, {}

    # ---- 짐승의 호흡: 톱니 이빨 자국 둘이 엇갈려 X 자 (Slash Hit 01, gustavoplima, CC-BY) → 쪽빛 은빛 ----
    sh = [gmap(png(os.path.join(MO, f'slash-hit-gustavo/vfx_slash{i}.png')), STEEL) for i in range(1, 7)]
    def pair(c):  # (두 자루: 같은 이빨 자국을 옆으로 비껴 하나 더, 뒤쪽은 조금 어둡게)
        b = np.roll(np.roll(c, 70, 1), 40, 0)
        b[..., :3] *= 0.8
        return over(b, c)
    pc = [pair(c) for c in sh]
    out['cs_beast'] = fit(pc + [pc[-1]] + fade(pc[-1], 2), 120, up=1.0), 65, False, {}

    # ---- 바람의 상처: 금빛 톱니 줄기 셋이 앞으로 뻗음 ----
    lt = gmap(png(S('Huge/Lunge Thrust.png')), GOLD)
    h = lt.shape[0]
    big = np.zeros((int(h * 1.9), lt.shape[1], 4), np.float32)
    for off, flip in ((0, False), (int(h * 0.45), True), (int(h * 0.9), False)):
        src = lt[::-1] if flip else lt
        seg = big[off:off + h]
        m = src[..., 3] > seg[..., 3]
        seg[m] = src[m]
    out['cs_wind'] = fit(wipe(big, 5) + [big] * 3 + fade(big, 4), 300, up=1.0), 50, False, {}

    # ---- 월아천충: 초승달 (날아가는 것은 game.js의 mv) ----
    cc = gmap(png(S('Big/Circular.png')), MOON)
    out['cs_getsuga'] = fit([cc] * 9 + fade(cc, 3), 120, up=1.0), 60, False, {}
    # ---- 렌고쿠 연옥 (2026-12-11 사용자 "좀 별로네": 물줄기 시트를 불꽃 색으로 칠한 것 → 원작처럼 지나간 자리에 솟는 불길 + 끝의 큰 불꽃 베기) ----
    # 솟는 불길: Animated Particle Effects 2 fire_01 (para, CC0), 8×8 칸 중 넷에 하나, 일어났다 사그라듦
    pf = grid(os.path.join(E_, 'more', 'para-fx2', 'x', 'fire_01.png'), 8, 8)
    up_ = pf[::4]
    out['cs_fireup'] = fit(up_ + fade(up_[-1], 3), 72, up=1.0), 50, False, {}
    # 끝의 불꽃 베기: 월아천충과 같은 초승달(Slash Effect Collection Circular, CC0)을 불꽃 띠로, 그어지고 사라짐
    fc = gmap(png(S('Big/Circular.png')), FLAME)
    out['cs_flameslash'] = fit(wipe(fc, 4) + [fc] * 3 + fade(fc, 4), 160, up=1.0), 45, True, {}

    # ---- 흑섬: 사방으로 터지는 톱니 번개 (Radial Lightning Effect, 13rice, CC0) → 검은 심에 붉은 테 ----
    rl = grid(os.path.join(MO, 'radial-lightning/spark_radial_spritesheet_13rice_0.png'), 4, 2, 8)[1:]
    def rim(c, core, edge):
        from scipy import ndimage
        m = c[..., 3]
        g = ndimage.grey_dilation(m, size=(9, 9)).astype(np.float32)
        g = ndimage.gaussian_filter(g, 2.5)
        o = np.zeros_like(c)
        o[..., :3] = edge
        o[..., 3] = np.minimum(255, g * 0.9)
        k = m / 255.0
        o[..., :3] = o[..., :3] * (1 - k[..., None]) + np.array(core) * k[..., None]
        o[..., 3] = np.maximum(o[..., 3], m)
        return o
    out['cs_black'] = fit([rim(c, (8, 0, 4), (220, 16, 30)) for c in rl], 150, up=1.0), 60, False, {}
    # 벽력일섬 끝: 하늘에서 내리꽂히는 번개와 땅 튐 (Gothicvania Magic Pack 9 Lightning, ansimuz, CC0) → 푸른 끝도 노랗게
    gl = png(os.path.join(MO, 'gothicvania-magic9/x/Magic Pack 9 files/spritesheets/Lightning.png'))
    out['cs_bolthit'] = fit([gmap(gl[:, i * 64:(i + 1) * 64], YELLOW) for i in range(10)], 120, up=1.0), 55, False, {}
    # 천뢰신공 (정파 무공, 2026-12-12 사용자 "전사 정파 기준으로 안 어울린 이펙트 나뭇가지"): 연의 거목(k_p_geomok) 대신 같은 번개를
    # 도트 그대로 두 배로 키워 크게, 푸른 끝까지 금빛과 흰빛으로 (하늘의 벼락이 내리꽂혀 땅에서 터짐)
    THUNDER = [(0, (200, 120, 10)), (0.55, (255, 214, 70)), (0.85, (255, 248, 200)), (1, (255, 255, 255))]
    tc = nearest([gmap(gl[:, i * 64:(i + 1) * 64], THUNDER) for i in range(10)], 2)

    def glow(a, r=5, col=(255, 170, 20), k=0.85):
        # 줄기가 가늘어 칸에 맞추면 실처럼 보여서: 둘레에 금빛 번짐을 깔고, 곁가지 번개(좌우 뒤집어 작게)를 하나 더
        al = Image.fromarray(np.clip(a[..., 3], 0, 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(r))
        g = np.zeros_like(a); g[..., :3] = col; g[..., 3] = np.minimum(255, np.asarray(al).astype(np.float32) * 1.6 * k)
        o = g.copy(); m = a[..., 3] / 255.0
        o[..., :3] = g[..., :3] * (1 - m[..., None]) + a[..., :3] * m[..., None]
        o[..., 3] = np.maximum(g[..., 3], a[..., 3])
        return o

    def twin(a, b):
        H, W = a.shape[:2]
        z = np.zeros((H, W * 2, 4), np.float32)
        z[:, W // 2:W // 2 + W] = a
        bb = np.asarray(Image.fromarray(np.clip(b[:, ::-1], 0, 255).astype(np.uint8)).resize((int(W * 0.7), int(H * 0.7)))).astype(np.float32)
        y0, x0 = H - bb.shape[0], int(W * 1.05)
        m = bb[..., 3] > z[y0:, x0:x0 + bb.shape[1], 3]
        z[y0:, x0:x0 + bb.shape[1]][m] = bb[m]
        return z
    seq = tc[:6] + [tc[5]] + tc[6:]
    out['xt_cheonroe'] = fit([glow(twin(seq[i], seq[max(0, i - 2)])) for i in range(len(seq))], 240, up=1.0), 60, False, {}
    # ---- 진영 오라 (2026-12-12 사용자 "오라부터 후보 보여줘" → 정파 2, 사파 3, 9차에 솟는 기운): 발밑에 늘 깔리는 진영 표시 ----
    # 정파: 나침 문양진 (Cosmic Time Magic Effect 2, 마지막 칸) 금빛, 바닥에 납작하게 눕혀 천천히 돈다
    # 사파: 핏빛 불고리 (Fire Wrath Magic Effect 5, 가득 찬 두 칸을 번갈아) 핏빛, 같은 식으로 돈다
    # 9차: 솟는 기운 (Explosion effects and more Aura38, Soluna Software) 금빛 / 핏빛
    SGOLD = [(0, (140, 70, 0)), (0.45, (235, 160, 20)), (0.8, (255, 210, 70)), (1, (255, 245, 190))]
    SBLOOD = [(0, (70, 0, 6)), (0.5, (200, 16, 24)), (0.85, (255, 80, 60)), (1, (255, 190, 170))]

    def lay_flat(a, deg, w=200, k=0.42):
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').rotate(deg, Image.BICUBIC)
        return np.asarray(im.resize((w, int(w * k)), Image.LANCZOS)).astype(np.float32)

    def side_ground(srcs, stops, n=36):
        cells = [gmap(black_to_alpha(png(f)), stops, True) for f in srcs]
        H = max(c.shape[0] for c in cells); W = max(c.shape[1] for c in cells)
        cells = same_size(cells)
        return [lay_flat(cells[i % len(cells)], -i * 360 / n).astype(np.uint8) for i in range(n)]
    ct = os.path.join(MO, 'cosmic-time/x')
    cj = sorted(os.listdir(os.path.join(ct, '2')))[-1]
    out['sd_aura_jung'] = side_ground([os.path.join(ct, '2', cj)], SGOLD), 110, False, {}
    fw = os.path.join(MO, 'fire-wrath/x/SD/5')
    fs = sorted(os.listdir(fw))
    out['sd_aura_sa'] = side_ground([os.path.join(fw, fs[2]), os.path.join(fw, fs[3])], SBLOOD), 110, False, {}
    a38 = grid(os.path.join(E_, 'aura_oga_soluna-aura38/Aura38.png'), 8, 4)
    out['sd_rise_jung'] = fit([gmap(a, SGOLD, True) for a in a38], 128, up=1.0), 60, False, {}
    out['sd_rise_sa'] = fit([gmap(a, SBLOOD, True) for a in a38], 128, up=1.0), 60, False, {}
    # 젠이츠 몸을 감싸는 전기 (Electrical Disintegration, superjoe, CC0) 3~6칸을 오가며 → 노랗게
    ed = [gmap(png(os.path.join(MO, f'elec-disintegrate/x/disintegrate{i:02d}.png')), YELLOW) for i in (3, 4, 5, 6, 5, 4)]
    out['ca_spark'] = fit(ed, 66, up=1.0), 80, False, {}
    # ---- 풍마수리검: 네 갈래 바람개비가 돌며 커짐 (Light Magic Effect 16~20, Cethiel, CC0) → 은빛 ----
    lm = [gmap(png(os.path.join(MO, f'light-magic-effect/x/LightEffect_{i}.png')), SILVER) for i in range(16, 21)]
    out['cs_fuuma'] = fit(lm + lm[-1:] * 2 + fade(lm[-1], 3), 150, up=1.0), 55, False, {}
    # ---- 마법 지팡이 둘 (2026-12-10 사용자 "마법계열은 뭐 없을지") ----
    # 폭렬 마법진: 커지며 퍼지는 고리 (Explosion effects and more Effect95, Soluna Software, CC0) → 붉은
    ef = grid(os.path.join(MO, 'explosion-effects-and-more/Effect95.png'), 4, 4)
    out['cs_circle_r'] = fit([gmap(black_to_alpha(a), CRIMSON, True) for a in ef], 120, up=1.0), 40, False, {'ky': 0.5}
    # 졸트라크: 곧게 뻗는 흰 빛줄기 (Particle Pack trace_07, Kenney, CC0)를 길게 늘여 뻗어 나가고 깜박이다 사라짐
    tr = black_to_alpha(png(os.path.join(MO, 'kenney-particle/x/PNG/trace_07.png')), 1.3)  # (검은 바탕 흑백의 세로 줄 → 눕힘)
    tr = np.rot90(tr)
    m = tr[..., 3] > 8
    ys, xs = np.nonzero(m)
    tr = tr[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    tr = np.asarray(Image.fromarray(tr.astype(np.uint8)).resize((512, 44), Image.BILINEAR)).astype(np.float32)
    beam = gmap(tr, [(0, (60, 120, 255)), (0.6, (170, 210, 255)), (1, (255, 255, 255))], True)
    core = beam.copy(); core[..., 3] *= 0.75
    out['cs_zolt'] = fit(wipe(beam, 3) + [beam, core, beam, core] + fade(beam, 3), 300, up=1.0), 45, False, {}
    # 익스플로전: 크게 피어오르는 불덩이 (Explosion03, Soluna Software, CC0) 둘을 겹쳐 더 크게
    ex = [black_to_alpha(a, 1.2) for a in grid(os.path.join(MO, 'explosion-effects-and-more/Explosion03.png'), 4, 4)]
    out['cs_explode'] = fit(ex, 200, up=1.0), 60, True, {}
    # 칠 대 삼 (나나미): 맞은 자리를 겨누는 금빛 조준선 — PVFX Foundry telegraphs/lock-on-reticle (nerijs, CC0), 도트 그대로 두 배
    ret = grid(os.path.join(MO, 'pvfx-reticle/lock-on-reticle.png'), 8, 2, 12)
    ret = nearest([gmap(a, GOLD) for a in ret], 2)
    out['cs_reticle'] = fit(ret, 96, up=1.0), 60, False, {}
    # 탄지로 생생유전 (2026-12-11 사용자 "저 생생유전 후보"): 애니 10형 장면에서 휘감는 물줄기 → 용 머리가 커지는 대목만,
    # 어두운 바탕을 밝기로 빼고 네모 테두리는 둥글게 흐려 지움 (ext_anime: 원작사 허락, git 밖 로컬 빌드에만)
    sg = os.path.join(gear, 'ext_anime/kny/Tanjiro_using_Tenth_Form.gif')
    if os.path.exists(sg):
        out['cs_seisei'] = fit(anime_key(sg, range(216, 238, 2)), 220, up=1.0), 75, False, {}
    # ---- 진영 무공 직업 계열별 그림 (2026-12-12 사용자 "무공 이펙트 후보 보여줘" → 16안, 흡성대법 검은 A안) ----
    # 무공의 효과는 그대로, 그림만 계열마다: 검(전사·도적·무사·차사) 권(격투가·도깨비) 술(주술사·도사·마도사·천인) 궁(궁사).
    # sm_<무공>_<계열>. 천뢰신공 술은 지금의 xt_cheonroe 그대로 (game.js mugongFx가 없으면 원래 그림).
    import math, re as _re
    MGOLD = [(0, (140, 70, 0)), (0.45, (235, 160, 20)), (0.8, (255, 210, 70)), (1, (255, 245, 190))]
    MGOLD2 = [(0, (120, 60, 0)), (0.5, (220, 150, 20)), (0.85, (255, 200, 60)), (1, (255, 236, 160))]
    MBLOOD = [(0, (50, 0, 4)), (0.5, (160, 6, 14)), (0.85, (225, 30, 26)), (1, (255, 110, 80))]
    nat = lambda t: [int(x) if x.isdigit() else x for x in _re.split(r'(\d+)', t)]

    def mseq(d, step=1, gain=1.5):
        d = os.path.join(E_, d)
        fs = sorted([f for f in os.listdir(d) if f.endswith('.png')], key=nat)[::step]
        return [black_to_alpha(png(os.path.join(d, f)), gain) for f in fs]

    def shade(cells, st):
        """원래 그림의 밝기로 색 띠를 골라 명암을 살림 (알파는 그대로)."""
        out_ = []
        for c in cells:
            L = (0.3 * c[..., 0] + 0.59 * c[..., 1] + 0.11 * c[..., 2]) / 255.0 * np.clip(c[..., 3] / 255.0, 0, 1) ** 0.5
            m = c[..., 3] > 30
            L = np.clip(L / max(0.05, np.percentile(L[m], 97) if m.any() else 1), 0, 1)
            o = c.copy()
            for k in range(3):
                o[..., k] = np.interp(L, [t[0] for t in st], [t[1][k] for t in st])
            out_.append(o)
        return out_

    def radial(cells, n, off=0):
        out_ = []
        for c in cells:
            rs = same_size([rot(c, off + i * 360 / n) for i in range(n)])
            o = rs[0]
            for r_ in rs[1:]:
                o = over(o, r_)
            out_.append(o)
        return out_

    def drop(cells):
        out_ = []
        for i, c in enumerate(cells):
            h = c.shape[0]
            z = np.zeros((int(h * 1.6), c.shape[1], 4), np.float32)
            y = int((1 - min(1, (i + 1) / max(1, len(cells) * 0.5))) * h * 0.6)
            z[y:y + h] = c
            out_.append(z)
        return out_

    alpha = lambda c, k: np.dstack([c[..., :3], c[..., 3] * k])

    def scale(c, k):
        im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA')
        return np.asarray(im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS)).astype(np.float32)

    def paste(z, c, cx, cy):
        h, w = c.shape[:2]
        y0, x0 = int(cy - h / 2), int(cx - w / 2)
        ys, xs, ye, xe = max(0, y0), max(0, x0), min(z.shape[0], y0 + h), min(z.shape[1], x0 + w)
        if ye <= ys or xe <= xs:
            return
        src = c[ys - y0:ye - y0, xs - x0:xe - x0]
        m = src[..., 3] > z[ys:ye, xs:xe, 3]
        z[ys:ye, xs:xe][m] = src[m]

    WS = 'fx_oga_weaponslash/'
    PL = 'fx_oga_plasma/RC Art - Plasma Electric Animations/Sprites/'
    # 천강진기 (정파: 둘레를 치고 기절)
    out['sm_cheongang_sword'] = fit([alpha(c, 0.8) for c in shade(radial(mseq(WS + 'Classic/1'), 3), MGOLD2)], 160, 1.0), 60, False, {}
    out['sm_cheongang_fist'] = fit(shade(mseq('more/earth-impact/x/2', gain=3), MGOLD), 150, 1.2), 80, False, {}
    out['sm_cheongang_magic'] = fit(shade(mseq('more/light-magic-effect/x', step=2), MGOLD), 150, 1.2), 50, False, {}
    pj = [np.pad(c, ((0, 0), (c.shape[1], 0), (0, 0))) for c in mseq('more/pure-projectile/x/Files', step=3)]
    out['sm_cheongang_bow'] = fit(shade(radial(pj, 8), MGOLD), 150, 1.0), 60, False, {}
    # 천뢰신공 (정파: 가장 강한 몬스터에 벼락). 빛의 검은 굵게 (후보 때 가늘다는 점 보강)
    lw = [np.maximum(c, np.asarray(Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA').filter(ImageFilter.MaxFilter(3))).astype(np.float32)) for c in mseq('more/elemental-weapons/x/Light')]
    out['sm_cheonroe_sword'] = fit(shade(drop(lw), MGOLD), 200, 3.0), 60, False, {}
    out['sm_cheonroe_fist'] = fit(shade([black_to_alpha(c) for c in grid(os.path.join(MO, 'radial-lightning/spark_03.png'), 4, 2)[1:]], MGOLD), 150, 1.0), 60, False, {}
    out['sm_cheonroe_bow'] = fit(shade([black_to_alpha(c) for c in grid(os.path.join(MO, 'pixel-lightning-marco/Lightning_Yellow_0.png'), 6, 2)], MGOLD), 190, 2.0), 50, False, {}
    # 흡성대법 (사파: 기를 빨아들임). 검은 A안: 여섯 줄기 핏빛 칼기가 돌며 몸으로 빨려 들고, 다 모이면 핏빛 기운이 감김
    thick = lambda cs, n: [np.maximum(c, np.asarray(Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA').filter(ImageFilter.MaxFilter(n))).astype(np.float32)) for c in cs]
    streak = shade(thick(mseq(WS + 'Alternative 3/5', gain=2.2), 5), MBLOOD)  # (게임 안에서 가늘어 보여 굵게)
    vort = shade(mseq('more/cosmic-time/x/5'), MBLOOD)
    A = []
    for i in range(10):
        z = np.zeros((300, 300, 4), np.float32)
        t = i / 9
        r = 125 * (1 - t) ** 1.3 + 14
        st_ = streak[min(len(streak) - 1, 1 + i // 3)]
        if t > 0.55:
            paste(z, alpha(scale(vort[min(len(vort) - 1, int((t - 0.55) / 0.45 * len(vort)))], 0.75), 0.85), 150, 150)
        for k in range(6):
            ang = k * 60 + 30 * t
            zz = np.zeros_like(z)
            paste(zz, alpha(rot(scale(st_, 0.95 * (1 - 0.45 * t)), -ang - 45), 1.0 - 0.35 * t), 150 + r * math.cos(math.radians(ang)), 150 + r * math.sin(math.radians(ang)))
            m = zz[..., 3] > z[..., 3]
            z[m] = zz[m]
        A.append(z)
    out['sm_heupseong_sword'] = fit(A, 180, 1.0), 55, False, {}
    out['sm_heupseong_fist'] = fit(shade(thick(mseq('more/earth-impact/x/3', gain=4.5), 3), MBLOOD), 150, 1.2), 80, False, {}  # (땅을 쳐 핏빛 가시가 솟음: x/1은 게임 안에서 흐려 x/3)
    out['sm_heupseong_magic'] = fit(shade(mseq('more/arcane/x/06'), MBLOOD), 150, 1.2), 70, False, {}
    out['sm_heupseong_bow'] = fit(vort, 150, 1.2), 80, False, {}
    # 혈마강림 (사파: 크게 터짐)
    out['sm_hyeolma_sword'] = fit(shade(mseq('more/fire-wrath/x/SD/2'), MBLOOD), 190, 1.4), 80, False, {}
    out['sm_hyeolma_fist'] = fit(shade([black_to_alpha(a) for a in gif(os.path.join(E_, 'aura_oga_auras/002_fire.gif'), 6)], MBLOOD), 190, 1.0), 60, False, {}
    out['sm_hyeolma_magic'] = fit(shade(mseq(PL + 'Plasma Giga Shockwave')[:9], MBLOOD), 140, 1.0), 60, False, {}
    out['sm_hyeolma_bow'] = fit(shade(mseq('more/fire-wrath/x/SD/1'), MBLOOD), 190, 1.4), 80, False, {}
    # ---- 강화 무공 계열별 (2026-12-12 사용자 "응 좋아"): 금강불괴 (몸 둘레를 치는 동안 돌며 반복), 천마해체대법 (몸에서 한 번) ----
    P_ = PL

    def spin(cells, n=12, deg=30):
        return [rot(cells[i % len(cells)], -i * deg) for i in range(n)]

    def gifs_(p, step=1):
        return [black_to_alpha(a) for a in gif(os.path.join(E_, p), step)]
    mf = os.path.join(MO, 'magic-flame/x/magic-flame-effect')
    flame = [black_to_alpha(png(os.path.join(mf, f)), 1.8) for f in sorted(os.listdir(mf), key=nat)[::3]]
    out['sm_geumgang_sword'] = fit([alpha(c, 0.75) for c in shade(spin(radial(mseq(WS + 'Classic/3'), 4)), MGOLD2)], 150, 1.0), 70, False, {}
    out['sm_geumgang_fist'] = fit(shade(mseq('more/cosmic-time/x/1'), MGOLD), 140, 1.2), 90, False, {}
    out['sm_geumgang_magic'] = fit([alpha(c, 0.85) for c in shade(gifs_('aura_oga_auras/003_blue.gif', 6), MGOLD)], 140, 1.0), 60, False, {}
    out['sm_geumgang_bow'] = fit(shade(mseq('more/cosmic-time/x/3'), MGOLD), 140, 1.2), 90, False, {}
    out['sm_cheonma_sword'] = fit(shade(mseq('more/fire-wrath/x/SD/3'), MBLOOD), 160, 1.4), 80, False, {}
    out['sm_cheonma_fist'] = fit([alpha(c, 0.7) for c in shade(flame, MBLOOD)], 170, 1.4), 50, False, {}  # (불기둥이 몸을 가려 옅게)
    out['sm_cheonma_magic'] = fit(shade(mseq('more/blood-magic-effect/x', step=2), MBLOOD), 150, 1.4), 70, False, {}
    out['sm_cheonma_bow'] = fit(shade(gifs_('more/fire-fx-mikodrak/x/fire_1_40_black.gif', 2), MBLOOD), 130, 1.4), 50, False, {}
    # ---- 진영 오의 (2026-12-12 정파 1, 사파 2; "날개가 이미지 자른 것처럼 안 붙어 있다" → 뿌리를 등 한가운데 모으고 퍼덕) ----
    # 정파: High res slashes 의 흰 날개 (Fumiko mockup wings, CC0) 사람 그림은 빼고 흰 깃만, 뿌리를 축으로 위아래 9도 퍼덕,
    #       좌우 대칭으로 붙이고 뿌리 둘레를 흐린 빛으로 이어 등에서 돋는 느낌. 영웅 뒤에 그린다 (game.js sideOugiDraw)
    raw = png(os.path.join(MO, 'hires-slashes/x/High res slashes/Fumiko mockup wings.png'))
    mx, mn = raw[..., :3].max(-1), raw[..., :3].min(-1)
    wg = raw.copy()
    wg[..., 3] *= ((mx - mn) / np.maximum(mx, 1) < 0.15) * (mx > 150)
    wg = wg[:, :214]
    wim = Image.fromarray(np.clip(wg, 0, 255).astype(np.uint8), 'RGBA')
    GW = [(0, (150, 90, 10)), (0.5, (240, 180, 50)), (0.85, (255, 225, 120)), (1, (255, 250, 220))]
    wings = []
    for i in range(16):
        c = Image.new('RGBA', (440, 300))
        c.paste(wim, (220 - 211, 150 - 92), wim)
        c = c.rotate(-9 * math.sin(i / 16 * 2 * math.pi), Image.BICUBIC, center=(220, 150))
        L = np.asarray(c).astype(np.float32)[:, :222]
        z = shade([np.concatenate([L, L[:, ::-1][:, 2:]], 1)], GW)[0]
        g = np.asarray(Image.fromarray(np.clip(z, 0, 255).astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(5))).astype(np.float32)
        g[..., 3] *= 0.7
        m = z[..., 3] > 0
        g[m] = z[m]
        wings.append(g)
    out['sd_ougi_jung_bow'] = [c.astype(np.uint8) for c in same_size([scale(c, 130 / c.shape[1]) for c in wings])], 90, False, {}
    # (2026-12-12 "직업별로 다르게": 궁 날개, 검 어검술, 권 호신강기, 술 금빛 후광)
    # 검 어검술: Ninja Throwing Kit 의 카타나 (CC0) 를 칼끝 아래로 금빛, 여섯 자루가 몸 둘레 타원을 돈다.
    #   뒤쪽 반(_b)은 영웅 뒤에, 앞쪽 반(_f)은 영웅 앞에 그려 칼이 몸을 감싸 돈다. 두 장은 칸 수, 크기, 길이가 같아 맞물린다
    kat = png(os.path.join(E_, 'fx_oga_ninja/Ninja Throwing Kit/Katana_Pixel.png'))
    kat = np.asarray(Image.fromarray(kat.astype(np.uint8), 'RGBA').resize((96, 96), Image.NEAREST).rotate(-90, Image.NEAREST)).astype(np.float32)
    kat[..., :3] = np.maximum(kat[..., :3], 90)
    kat = scale(shade([kat], [(0, (120, 70, 0)), (0.5, (235, 175, 40)), (1, (255, 250, 210))])[0], 0.85)
    kg = np.asarray(Image.fromarray(np.clip(kat, 0, 255).astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(3))).astype(np.float32)
    kg[..., 3] = np.minimum(255, kg[..., 3] * 2)
    km = kat[..., 3] > 0
    kg[km] = kat[km]
    back, front = [], []
    for i in range(24):
        zb, zf = np.zeros((130, 180, 4), np.float32), np.zeros((130, 180, 4), np.float32)
        items = []
        for k in range(6):
            ang = 2 * math.pi * (k / 6 + i / 24)
            depth = (math.sin(ang) + 1) / 2
            a = kg.copy()
            a[..., 3] *= 0.55 + 0.45 * depth
            items.append((depth, scale(a, 0.8 + 0.25 * depth), 90 + 62 * math.cos(ang), 66 + 16 * math.sin(ang)))
        for d, a, x, y in sorted(items, key=lambda t: t[0]):
            paste(zf if d >= 0.5 else zb, a, x, y)
        back.append(zb.astype(np.uint8))
        front.append(zf.astype(np.uint8))
    out['sd_ougi_jung_sword_b'] = back, 50, False, {}
    out['sd_ougi_jung_sword_f'] = front, 50, False, {}
    # 권 호신강기: Fire FX (mikodrak, CC0) 를 금빛으로, 몸을 감싸 타오르는 기운 (옅게)
    out['sd_ougi_jung_fist'] = fit([alpha(c, 0.85) for c in shade(gifs_('more/fire-fx-mikodrak/x/fire_1_40_black.gif', 2), MGOLD)], 120, 1.6), 50, False, {}
    # 술 금빛 후광: Cosmic Time 2 마지막 칸 (문양 원판, Cethiel CC0) 을 등 뒤에 세워 천천히 돈다
    ct = os.path.join(MO, 'cosmic-time/x/2')
    disc = shade([black_to_alpha(png(os.path.join(ct, sorted(os.listdir(ct))[-1])))], GW)[0]
    out['sd_ougi_jung_magic'] = fit([alpha(rot(disc, -i * 10), 1.0) for i in range(36)], 96, 1.0), 80, False, {}
    # 사파: Auras 001_fire (Kutejnikov, CC0) 핏빛으로, 몸을 휘감아 돈다
    out.update(sa_ougi(E_, MO))  # (사파 오의: 계열별 검은 마기)
    # 화산 이십사수매화검법의 꽃잎 (Spring VFX Pack bloomingSakura, CC0): 꽃잎만 잔잔히 흩날리는 앞 10칸
    # (사용자 2026-12-12 "벚꽃잎 모션에 바람 이펙트는 쓰지 마", "너무 화려한 벚꽃은 쓰지 마": 꽃송이가 피는 칸과 거품 칸은 뺌)
    sak = grid(os.path.join(MO, 'spring-vfx/x/20250519bloomingSakura-Sheet.png'), 5, 8)[:10]
    out['sx_sakura'] = fit(sak, 150, up=2.0), 80, False, {}
    # 청명(화산귀환) 이십사수매화검법 전용기: 같은 시트에서 sx_sakura가 쓰지 않는 꽃송이가 피는 칸 (10~27칸, 다섯 잎 매화가 피고 흩어짐)
    # (원작: 분홍빛 매화 꽃 모양 검기가 피고 붉은 꽃잎이 흩날림. 거품 칸은 뺌)
    out['cs_maehwa'] = maehwa_cells(MO), 70, False, {}
    # 점창 후예사일의 떨어지는 해 (Explosion21, explosion-effects-and-more, CC0): 둥근 불덩이가 부풀었다 사그라듦
    # (사용자 2026-12-12 "이런 겹치는 상황 안 나오게": 다른 기술이 쓰는 성광 폭발 xt_holylight 대신)
    sun = [black_to_alpha(a, 1.2) for a in grid(os.path.join(MO, 'explosion-effects-and-more/Explosion21.png'), 4, 4)][:15]
    out['sx_sun'] = fit(sun, 150, up=2.0), 60, False, {}
    # 9차 문파 절기가 다른 기술과 그림을 나눠 쓰지 않게 (사용자 2026-12-12 "이런 겹치는 상황 안 나오게 잘 검토해"):
    # Free Pixel FX (CodeManu, 퍼블릭 도메인, 팩 안 README.txt), 100px 칸
    CM = lambda f, n: grid(os.path.join(MO, 'free-pixel-fx-codemanu/x', f), n, n)
    out['sx_felring'] = fit(CM('17_felspell_spritesheet.png', 10)[::4], 150, up=2.0), 50, False, {}     # 백타산 합마공: 독기가 둥글게 터짐
    out['sx_phantom'] = fit(CM('14_phantom_spritesheet.png', 8)[::2], 70, up=2.0), 40, False, {}       # 사천당가 만천화우: 흰 네 날 표창
    out['sx_vortex'] = fit(CM('13_vortex_spritesheet.png', 8)[::2], 150, up=2.0), 50, False, {}        # 혈교 혈하창: 피의 강이 터지는 붉은 소용돌이
    out['sx_nebula'] = fit(CM('12_nebula_spritesheet.png', 8)[::2], 130, up=2.0), 50, False, {}        # 흑풍쌍살 구음백골조: 안에서 터지는 흰 내상
    out['sx_ring'] = fit(CM('10_weaponhit_spritesheet.png', 6), 150, up=2.0), 40, False, {}            # 소림 백보신권: 권경이 닿는 흰 고리
    out['sx_dusk'] = fit(CM('16_sunburn_spritesheet.png', 8)[::2], 120, up=2.0), 50, False, {}         # 점창 사양무광: 지는 해
    out['sx_midnight'] = fit(CM('18_midnight_spritesheet.png', 8)[::2], 110, up=2.0), 50, False, {}    # 살막 탈명추혼: 혼 표식의 푸른 넋불
    # 제갈 석병팔진의 돌 (Earth Impact 5, CC0): 둥글게 놓이는 돌덩이들을 잿빛 돌색으로
    ei = os.path.join(MO, 'earth-impact/x/5')
    st = [gmap(black_to_alpha(png(os.path.join(ei, f)), 3.0), SILVER, True) for f in sorted(os.listdir(ei)) if f.endswith('.png')]
    out['sx_stones'] = fit(st, 220, up=2.0), 70, False, {}
    # 아미 불광보조의 부처 빛 (Particle Pack light_03, Kenney, CC0): 둥근 빛무리를 금빛으로 물들여, 천천히 돌며 밝아졌다 잦아듦
    # (5x Special Effects 는 출처 페이지 라이선스를 직접 확인하지 못해 쓰지 않음)
    l3 = gmap(black_to_alpha(png(os.path.join(MO, 'kenney-particle/x/PNG/light_03.png')), 1.2), GOLD, True)
    def _glow(i, n=12):
        k = 0.55 + 0.45 * math.sin(math.pi * (i + 1) / (n + 1))
        c = rot(l3, i * 6)
        im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA')
        W = im.width
        sm = im.resize((max(2, int(W * 0.9)), max(2, int(W * 0.9))), Image.LANCZOS)  # (크기는 그대로: 칸마다 크기가 바뀌면 맞춤 칸 크기가 첫 칸 기준이라 커짐)
        z = Image.new('RGBA', (W, W)); z.paste(sm, ((W - sm.width) // 2, (W - sm.height) // 2))
        return alpha(np.asarray(z).astype(np.float32), 0.35 + 0.45 * k)
    out['sx_glow'] = fit([_glow(i) for i in range(12)], 150, up=1.0), 70, False, {}
    # 남은 아홉 절기도 제 그림만 (2026-12-12 두 번째 검토: 청룡참 계열·파천권·마력파장·묵혈독·이타치와 겹치던 것):
    # Elemental Weapons (Cethiel, CC0) 의 가는 화살 꼴 칸 (8번) 하나를 눕혀 날림. 오독문 만고독시는 풀빛 그대로, 점창 후예사일은 금빛 해살
    ew = lambda el: [rot(c, -90) for c in mseq('more/elemental-weapons/x/' + el)[8:9]]
    out['sx_gudart'] = fit(ew('Nature'), 90, up=2.0), 80, False, {}
    out['sx_sunarrow'] = fit(shade(ew('Fire'), MGOLD), 110, up=2.0), 80, False, {}
    # 오독문 고독이 터짐: Arcane 04 (Cethiel, CC0) 를 독빛으로
    VEN = [(0, (10, 60, 10)), (0.5, (60, 170, 40)), (0.85, (160, 235, 90)), (1, (235, 255, 200))]
    out['sx_guburst'] = fit(shade(mseq('more/arcane/x/04'), VEN), 150, up=2.0), 60, False, {}
    # 천마신교 천마재림: 두르는 마기 (Arcane 01) 와 군림보 발밑 (Arcane 05) 을 검보랏빛으로
    DARK = [(0, (8, 0, 14)), (0.5, (60, 10, 80)), (0.85, (150, 50, 170)), (1, (225, 170, 235))]
    out['sx_magi'] = fit(shade(mseq('more/arcane/x/01'), DARK), 150, up=2.0), 70, False, {}
    out['sx_gunrim'] = fit(shade(mseq('more/arcane/x/05'), DARK), 150, up=2.0), 60, False, {}
    # 배교 강시진: 강시가 일어설 때 솟는 넋 (Arcane 03) 을 푸르죽죽한 빛으로
    GHO = [(0, (10, 40, 30)), (0.5, (60, 150, 120)), (0.85, (150, 230, 190)), (1, (235, 255, 245))]
    out['sx_wisp'] = fit(shade(mseq('more/arcane/x/03'), GHO), 130, up=2.0), 70, False, {}
    # 흑풍쌍살 구음백골조의 할큄: Pixel art sword slash (tbbk, CC0) 흰 초승달 칼기
    # 사파 파생 혈풍돌격 (2026-12-12 사용자 "혈풍돌격 너무 짜침"): 지나는 칸마다 도는 피바람 (Kenney Particle Pack twirl_03, CC0, 아무 데도 안 쓴 그림)
    tw = gmap(black_to_alpha(png(os.path.join(MO, 'kenney-particle/x/PNG', 'twirl_03.png')), 1.6), SBLOOD, True)
    out['sx_bloodwhirl'] = fit([np.dstack([c[..., :3], c[..., 3] * min(1, 0.45 + i * 0.2)]) for i, c in enumerate(rot(tw, -32 * i) for i in range(8))]
                               + fade(rot(tw, -256), 3), 110, up=1.0), 45, True, {}
    # 사파 파생 혈월일섬(창), 혈풍일섬(차사) (2026-12-12 사용자 "약한 기술 다 고쳐"): 줄을 따라 칸마다 그어지는 붉은 초승달 / 세로 베기
    # (Kenney Particle Pack slash_01, slash_04, CC0, 아무 데도 안 쓴 그림, 기술마다 하나씩)
    KPP = os.path.join(MO, 'kenney-particle/x/PNG')
    bm = gmap(black_to_alpha(png(os.path.join(KPP, 'slash_01.png')), 1.7), MBLOOD, True)
    out['sx_bloodmoon'] = fit(wipe(bm, 4) + [bm, bm] + fade(bm, 4), 110, up=1.0), 45, True, {}
    bs = gmap(black_to_alpha(png(os.path.join(KPP, 'slash_04.png')), 1.8), SBLOOD, True)
    out['sx_bloodslash'] = fit(wipe(bs, 4) + [bs] + fade(bs, 4), 110, up=1.0), 40, True, {}
    out['sx_rake'] = fit(grid(os.path.join(MO, 'pixel-art-sword-slash/pixel_art_sword_slash_sprites.png'), 3, 3), 130, up=3.0), 50, False, {}
    # 개방 항룡십팔장: 곧게 뻗는 장풍 (CodeManu 07 firespin, 퍼블릭 도메인) 과 끝의 충격 고리 (Cosmic Time 4, CC0) 를 금빛으로
    out['sx_jangpung'] = fit(shade(CM('7_firespin_spritesheet.png', 8)[::2], MGOLD), 120, up=2.0), 40, False, {}
    out['sx_goldshock'] = fit(shade(mseq('more/cosmic-time/x/4'), MGOLD), 170, up=2.0), 70, False, {}
    # 일월신교 규화침의 붉은 바늘 (Elemental Weapons Blood 8번), 사천당가 만천화우의 비수 (Ice 8번을 은빛으로), 무당 태극창의 되찌르는 창 (Ice 3번 창날을 흰 물빛으로, 세운 채)
    out['sx_needle'] = fit(ew('Blood'), 80, up=2.0), 80, False, {}
    out['sx_kunai'] = fit(shade(ew('Ice'), SILVER), 70, up=2.0), 80, False, {}
    out['sx_taespear'] = fit(shade(mseq('more/elemental-weapons/x/Ice')[3:4], MOON), 150, up=3.0), 80, False, {}
    # 무당 태극창의 받아내는 원 (CodeManu 08 protectioncircle 을 은빛으로), 소림 백보신권의 기 모음 (04 casting), 곤륜 운룡대팔식의 구름 (01 magicspell 을 흰 물빛으로)
    out['sx_taegeuk'] = fit(shade(CM('8_protectioncircle_spritesheet.png', 8)[::2], SILVER), 150, up=2.0), 50, False, {}
    out['sx_gi'] = fit(shade(CM('4_casting_spritesheet.png', 9)[::2], MGOLD), 110, up=2.0), 40, False, {}
    out['sx_cloud'] = fit([alpha(c, 0.6) for c in shade(CM('1_magicspell_spritesheet.png', 9)[::2], MOON)], 110, up=2.0), 40, False, {}  # (여덟 번 내리꽂히는 자리마다 깔려 옅게)
    # 백타산 영사장의 뱀처럼 휘는 독기 (03 bluefire 를 독빛으로), 사천당가 만천화우의 독이 터짐 (20 magicbubbles 를 독빛으로)
    out['sx_snakefire'] = fit(shade(CM('3_bluefire_spritesheet.png', 8)[::2], VEN), 80, up=2.0), 40, False, {}
    out['sx_dokbubble'] = fit(shade(CM('20_magicbubbles_spritesheet.png', 8)[::2], VEN), 110, up=2.0), 40, False, {}
    # 구음백골조가 붙잡아 내리찍은 자리의 금 (Earth Impact 1, CC0) 을 뼛빛으로
    ei1 = os.path.join(MO, 'earth-impact/x/1')
    out['sx_bonecrack'] = fit([gmap(black_to_alpha(png(os.path.join(ei1, f)), 3.0), SILVER, True) for f in sorted(os.listdir(ei1), key=nat) if f.endswith('.png')], 150, up=2.0), 70, False, {}
    return out


def anime_key(path, idx, lo=70, hi=150, edge=0.12, sat=1.45, gain=0.6):
    """애니 장면 GIF의 칸들: 어두운 바탕을 밝기로 빼고(알파).
    (2026-12-11 사용자 "가장자리 흐려지는건 덧씌우기나 색감을 올려서 보정해 물길이 이어지게": 둥근 흐림 대신 네모에 가까운 테두리 끝만 살짝 흐리고,
     알파를 감마(gain)로 끌어올리고 채도를 올려 물줄기가 끊기지 않고 진하게)"""
    im = Image.open(path)
    cells = []
    for i in idx:
        im.seek(i)
        a = np.asarray(im.convert('RGB')).astype(np.float32)
        h, w = a.shape[:2]
        al = np.clip((a.max(-1) - lo) / (hi - lo), 0, 1) ** gain
        yy, xx = np.mgrid[0:h, 0:w]
        r = (np.abs((xx - w / 2) / (w / 2)) ** 4 + np.abs((yy - h / 2) / (h / 2)) ** 4) ** 0.25
        al *= np.clip((1 - r) / edge, 0, 1)
        m = a.mean(-1, keepdims=True)
        a = np.clip(m + (a - m) * sat, 0, 255)
        cells.append(np.dstack([a, al * 255]))
    return cells + fade(cells[-1], 1)


def write(gear, built):
    dst = os.path.join(gear, 'yfx_ext')
    os.makedirs(os.path.join(dst, 'icon'), exist_ok=True)
    ip = os.path.join(dst, 'index.json')
    idx = json.load(open(ip)) if os.path.exists(ip) else {}
    for fid, (cells, ms, add, extra) in built.items():
        ch, cw = cells[0].shape[:2]
        n = len(cells)
        gc = min(8, n)
        sheet = Image.new('RGBA', (gc * cw, ((n + gc - 1) // gc) * ch))
        bb = []
        for i, c in enumerate(cells):
            im = Image.fromarray(c, 'RGBA')
            sheet.paste(im, ((i % gc) * cw, (i // gc) * ch))
            box = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
            bb += [box[0], box[1], box[2] - box[0], box[3] - box[1]] if box else [0, 0, 0, 0]
        sheet.save(os.path.join(dst, fid + '.png'), optimize=True)
        best = max(range(n), key=lambda i: (cells[i][..., 3] > 60).sum())
        ic = Image.fromarray(cells[best], 'RGBA')
        ic = ic.crop(ic.getchannel('A').getbbox())
        ic.thumbnail((64, 64), Image.LANCZOS)
        ic.save(os.path.join(dst, 'icon', fid + '.png'), optimize=True)
        idx[fid] = {'w': cw, 'h': ch, 'n': n, 'durs': [ms] * n, 'add': add, 'cls': 'gx', 'k': 1.0, 'cols': gc, 'bb': bb, **extra}
        print(fid, n, 'frames', (cw, ch), 'sheet', sheet.size, os.path.getsize(os.path.join(dst, fid + '.png')), 'bytes')
    json.dump(idx, open(ip, 'w'), ensure_ascii=False)


if __name__ == '__main__':
    g = sys.argv[1]
    write(g, build_all(g))
