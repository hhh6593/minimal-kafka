#!/usr/bin/env python3
"""서라벌·천축 무기의 그림 (--set=sr 기본 | --set=in). 서라벌 무기 (2026-12-05, 사용자 "유령구미호 시리즈를 사용해. 서라벌 무기는 2단에 금색 효과를 넣어줘")의 그림: 원작 유령구미호 계열 무기를
직업마다, 손에 든 모습(원작 착용 렌더에서 뗀 그 무기 자체)과 아이콘. 1단은 원작 그대로, 2단은 같은 그림의 금빛판(직업에 단마다 제 그림이
있으면 — 격투가 [하급]영웅곤 → GM찬란한영웅곤 — 그 그림 그대로).

    seorabeol_weapon_assets.py fetch GEAR_DIR                 원작 착용 렌더(모든 방향·동작) → GEAR_DIR/sinsu_worn/raw (sinsu_worn.fetch)
    seorabeol_weapon_assets.py worn GEAR_DIR YHERO2_SRC [--hd=2]  → GEAR_DIR/ysr_add/worn/ (레이어 s_sr_<직업>_<단>, 그 직업에만; --hd: 두 배 장도)
    seorabeol_weapon_assets.py icons GEAR_DIR [REF_DIR]       아이템 그림(원작 렌더, 2단은 금빛) → GEAR_DIR/ysr_add/gicon/
    seorabeol_weapon_assets.py sheet GEAR_DIR OUT.png         모아 보기(직업 × 1단·2단 아이콘, 든 모습 서기·공격; 2단은 게임의 금빛 번짐 흉내)
    (--set=jh: 심연 무기, 원작 고대마령의적혈<종류>5성 → 10성, region.js JH_WEAPON → GEAR_DIR/yjh_add, 레이어 s_jh_<직업>_<단>)
    (모두 --set=in을 붙이면 천축 무기: 원작 브리트라한의<종류>6성 → 9성, region.js IN_WEAPON → GEAR_DIR/yin_add, 레이어 s_in_<직업>_<단>)

천축 무기 (2026-12-06, 사용자 "천축도 서라벌이랑 동일하게 무기가 외형이 별론데 이건 브리트라 무기 있으니까 그걸 대체시키면 될듯"): 같은 길,
표만 다름(SETS). 원작 6성·9성은 그림이 달라 금빛 칠은 없고, 2단 아이콘은 옅은 금빛 테(glow_icon, 서라벌 2단보다 약하게). 공격 자국은
모든 무기를 가슴에서 원작 reach px 안으로(브리트라한의 휘두른 자국은 짙은 보랏빛 큰 초승달이라 화면을 덮음).

무기 이름표는 web/js/region.js SR_WEAPON(직업 → 원작 이름, 또는 [1단, 2단])에서 읽는다 — 바꾸려면 그 표만, 그리고 이 도구를 다시.
길은 tools/myeongpum_assets.py의 무기(kind 'weapon') 그대로(group_sheet: 넥슨 아바타 서버의 착용 렌더에서 맨몸 렌더와 다른 픽셀 = 그 무기의
제 픽셀을, 연 영웅 키 비율로 줄여 연 영웅 시트 꼴에; 원작이 그 동작에서 든 자리와 휘두르는 궤적까지). 몸틀이 같은 무리(격투가·궁사·나머지)의
k는 명품의와 같음. TUNE: 무기마다 maxw(너비 상한), atkHue(공격 동작에서 그 색조만 — 원작 공격 렌더의 몸이 '다른 픽셀'로 새는 것 막기).

금빛(gold()): 외곽선(아주 어두운 픽셀)은 짙은 갈색으로 남기고, 나머지는 밝기를 따라 금 그러데이션(짙은 호박 → 금 → 흰 금)으로 — 흰 털·은빛
칼날·푸른 구슬이 금이 된다. 아이콘은 같은 칠에 금빛 번짐 테두리. 게임에서는 여기에 칼날을 따라 번지는 금빛과 불티, 휘두를 때 금빛 베기
(region.js SR_GOLD_DRESS·SR_SWING; game.js heroLookOf의 dress 길).

out: worn/sr_<직업>_<단>.webp(무손실) + index.json {직업: {sr_<직업>_<단>: {kind:'weapon', file:'sinsu/…', cols, cell, foot, side}}}
(무사처럼 눕혀 드는 직업(LAID)은 몸 뒤 부분 sr_<직업>_<단>_wb도: kind 'wback', variant 's_sr_<직업>_<단>'),
gicon/<hex>.png + index.json {이름: 파일} — tools/repack_from_apk.py ycape_add()가 ymp_add와 같은 꼴로 합친다(레이어 이름 's_' + 키).
그림은 저장소에 넣지 않는다.
"""
import json
import math
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import cape_assets as ca  # noqa: E402
import myeongpum_assets as mp  # noqa: E402
import sinsu_worn as sw  # noqa: E402
import collab_restyle as cr  # noqa: E402
import yeon_look_transplant as yt  # noqa: E402

# 무기마다 다듬기 (tools/myeongpum_worn.json과 같은 뜻; reach: 공격 동작의 휘두른 자국을 가슴에서 그 원작 px 안으로 — 명도·포의 원작 자국은
# 영웅 키의 서너 배로 화면을 덮었다). SETS[set]['tune'], 'reach'는 그 세트 모든 무기의 기본.
# 몸 새는 것 막기 (모든 무기의 공격·시전 동작): 원작은 봉·궁 같은 무기를 들면 공격 자세가 맨몸 렌더(맨손 치기)와 달라 몸 전체가 '다른 픽셀'로
# 남는다(주술사·궁사). 원작 맨몸 그림의 색(모든 방향·동작 프레임의 몇십 색: 살색·머리·속옷)인 픽셀 가운데 BODY_MIN px 넘게 이어진 덩이만
# 뺀다 — 무기 자루의 짙은 점 같은 작은 조각은 남김. 맨몸 색을 하나도 안 쓰는 무기(검·겸 …)는 그대로.
BODY_MIN = 24
# 연 영웅의 무기 자리에 눕혀 드는 직업 (2026-12-05 사용자 "무사는 모션을 뒤쪽으로 넘겨서 드는 일반적인 무사무기 모션으로"): 원작 렌더의 휘두르는
# 자리 대신 tools/sinsu_worn.py weapon 길 — 원작 그림 한 장(canon)을 연 무사 창의 손·창날 선에 칸마다(서기는 등 뒤로 넘겨 듦, 찌르기·휘두르기는 연 그대로),
# 몸 뒤 부분은 wback. size·hold·tip은 sinsu_worn과 같은 뜻: 겸은 자루 끝(아래 날)부터 머리까지가 그 선(tip = 원작 서기 렌더에서 자루가 머리에
# 닿는 곳; 그냥 두면 가장 먼 아래 날 끝을 잡아 선이 비뚤어짐), 길이는 원작에서 사람 키에 대한 비(자루 약 90px / 키 약 85px) 그대로, 연의 창처럼 자루 아래쪽(0.35)을 쥠.
# 천축 투겸: 원작 서기 렌더에서 자루가 낫 머리에 닿는 곳 (120, 152), 자루 끝(아래)은 (195, 225).
SETS = {
    'sr': {'out': 'ysr_add', 'prefix': 'sr', 'tune': {'GM유령구미호명도': {'reach': 118}, 'GM유령구미호포': {'reach': 118}},
           'laid': {'lancer': {'size': 1.05, 'hold': 0.35, 'tip': [113, 181]}},
           # 2단 아이콘의 테(색, 세기)와 모아 보기의 2단 번짐(게임 dress 흉내: 넓은 속빛, 칼날빛)
           'halo': ((255, 200, 70), 1.0), 'sheet_glow': ((255, 243, 207), (255, 201, 74), 0.8)},
    'in': {'out': 'yin_add', 'prefix': 'in', 'tune': {'reach': 112},
           'laid': {'lancer': {'size': 1.05, 'hold': 0.35, 'tip': [120, 152]}},
           'halo': ((255, 214, 130), 0.5), 'sheet_glow': ((255, 244, 218), (255, 210, 122), 0.5)},
    # 심연 무기 (2026-12-10): 원작 고대마령의적혈 5성 → 10성 (region.js JH_WEAPON). 10성 아이콘은 옅은 핏빛 테.
    # (2026-12-13 사용자 "고대마령의적혈 10성이 격투가 뒤에 큰 붉은 날개처럼": 원작 렌더 그대로 격투가의 적혈선(부채)은 펼친 폭이 영웅 키만 해
    #  날개처럼, 차사의 적혈명도는 영웅 키의 1.7배로 몸을 덮었다 — 그 무기만 폭 상한(게임 px, maxw), 그림은 원작 렌더를 줄인 것)
    'jh': {'out': 'yjh_add', 'prefix': 'jh', 'tune': {'reach': 112, **{f'고대마령의적혈선{n}성': {'maxw': 26} for n in (5, 10)},
                                                      **{f'고대마령의적혈명도{n}성': {'maxw': 44} for n in (5, 10)}},
           'laid': {'lancer': {'size': 1.05, 'hold': 0.35, 'tip': [120, 152]}},
           'halo': ((255, 70, 70), 0.55), 'sheet_glow': ((255, 208, 208), (255, 59, 59), 0.6)},
    # 이스터에그 무기 (2026-12-10, egg.js): 콜라보 여덟과 화려한 단품 열, 무기마다 한 단·모든 직업. 무사도 눕히지 않고 원작 동작 그대로(laid 없음),
    # 금빛 칠·테 없음(원작 그대로).
    # (2026-12-13 사용자 "용주제팔도 공격 분홍 줄기가 너무 큼": 원작 용주제팔도의 휘두른 자국은 짙은 분홍 덩이라 118px 안에서도 영웅 키의
    #  두 배로 화면을 덮었다 — 그 무기만 가슴에서 72px 안으로)
    'eg': {'out': 'yeg_add', 'prefix': 'eg', 'tune': {'reach': 118, '용주제팔도': {'reach': 72}}, 'laid': {}, 'halo': None,
           'sheet_glow': ((255, 240, 240), (255, 150, 190), 0.0)},
    # 전장 각인 사신수 무기 (2026-12-16, warperks.js PERK_WEAPON_ART): 계열마다 무기 하나를 모든 직업이 (이스터에그 단품과 같은 길 — 원작
    # 스타일룸 무기 한 자루를 직업마다 그 몸틀 무리의 원작 동작으로, 무사도 원작 동작 그대로). 칠 없음, 두 배 장(--hd=2)도.
    # 후보 모아 보기: WP_TABLE=<json>(table()과 같은 꼴)로 표를 바꿔 끼움.
    # (백호무신의창의 서리 빛과 진'주작선장의 새 구슬은 원작 렌더가 영웅 키만 해서 폭 상한 maxw(게임 px)로 줄이고, 휘두른 자국은 가슴에서 원작 90px 안.
    #  claw: 치기 칸도 무기를 그 직업 연의 주먹에(서기의 무기 그림), 원작의 휘두른 자국만 몸 둘레 제자리 — 원작 치기 칸의 무기는 원작 팔 끝이라
    #  연의 주먹에서 6~30px 떴다, 손 검수 S/warplan/look/qa.txt. cell: 그 검수에서 손에서 뜬 칸만 직업마다 고침(cell_fix) — 격투가·마도사·천인이
    #  두 손을 모으는 시전 칸에 청룡신검이 서기 자리에 떠서 비움(연의 다른 직업 무기처럼 시전에 안 듦), 천인·도깨비 옆 걷기 끝 칸의 지팡이는
    #  손을 떠나 앞 칸 그림으로)
    'wp': {'out': 'yperk_wpn_add', 'prefix': 'wp', 'tune': {'reach': 90,
                                                      '청룡신검': {'claw': True, 'despeck': 14, 'cell': {c: {'cast_*': None} for c in ('monk', 'magus', 'celestial')}},
                                                      '백호무신의창': {'maxw': 34, 'claw': True},
                                                      "진'주작선장": {'maxw': 26, 'claw': True, 'cell': {c: {'walk_side:5': 'walk_side:4'} for c in ('celestial', 'dokkaebi')}},
                                                      '현사금봉': {'claw': True, 'recolor': 'hyeonmu'}},
           'laid': {}, 'halo': None,
           'sheet_glow': ((255, 240, 240), (200, 220, 255), 0.0)},
}
S = SETS['sr']
OUT = S['out']
LAID = S['laid']


def use(name):
    """세트를 고름(모듈 전역 S·OUT·LAID)."""
    global S, OUT, LAID
    S = SETS[name]
    S['name'] = name
    OUT, LAID = S['out'], S['laid']


def tune(item):
    t = S['tune']
    return {**({'reach': t['reach']} if 'reach' in t else {}), **t.get(item, {})}


def spear_line(h2, H):
    """연 무사의 창 줄(class_poses)을 칸마다 바로잡는 sinsu_worn '_pose' 고침: 손은 연의 주먹(몸 살빛 중 창에 닿은 곳), 방향은 손에서 창의 먼 끝(창날).
    class_poses는 여러 창이 가장 많이 겹치는 곳(코등이)을 손으로, 더 길게 뻗은 쪽을 날로 잡아 무사의 옆·찌르기 칸에서 창을 거꾸로 든다
    (옆으로 걷기·찌르기에서 날이 몸 뒤로). 서는 칸(원작대로 등 뒤로 넘겨 듦)은 그대로 맞음."""
    from scipy.ndimage import binary_dilation
    auto, _ = sw.class_poses(h2, H, 47)
    cells = sw.weapon_cells(h2, H)
    body = H['layers']['body']['base']
    names = {(a['row'], f): (n, f) for n, a in H['anims'].items() for f in range(a['n'])}
    fix = {}
    for key, per in cells.items():
        if key not in auto or key not in names or names[key][0].startswith('cast'):
            continue
        vs = [v for v, (a_, b_) in per.items() if (a_ | b_).sum() >= 6]
        if len(vs) < 3:
            continue
        cnt = sum((per[v][0] | per[v][1]).astype(float) for v in vs)
        core = cnt >= 0.5 * len(vs)
        ys, xs = np.nonzero(core)
        if len(xs) < 6:
            continue
        mx_, my_ = xs.mean(), ys.mean()
        u = np.linalg.eigh(np.cov(np.vstack([xs - mx_, ys - my_])))[1][:, 1]
        pr = (xs - mx_) * u[0] + (ys - my_) * u[1]
        e1 = (xs[pr.argmin()], ys[pr.argmin()])
        e2 = (xs[pr.argmax()], ys[pr.argmax()])
        b = sw.layer_cell(h2, H, body, *key)
        fist = sw.skin_yeon(b) & (b[..., 3] > 100) & binary_dilation(core, iterations=2)
        if fist.sum() < 2:
            continue
        fy_, fx_ = np.nonzero(fist)
        hx, hy = fx_.mean(), fy_.mean()
        tip = max((e1, e2), key=lambda e: math.hypot(e[0] - hx, e[1] - hy))
        n, f = names[key]
        a = auto[key]
        fix[f'{n}:{f}'] = {'set': round(float(math.degrees(math.atan2(tip[1] - hy, tip[0] - hx))), 1), 'keep': True,
                           'dx': round(float(hx - sw.POX - a['gx']), 1), 'dy': round(float(hy - sw.POY - a['gy']), 1)}
    return fix


def laid(gear, cls, item, conf, hd=1):
    """sinsu_worn.build로 그 직업 하나·무기 하나: {kind: (RGBA 배열, meta)} (weapon, 있으면 wback).
    연 영웅 레이어는 mp.heroes가 만든 yhero2(worn이 먼저 부름)를, 원작 렌더는 GEAR_DIR/sinsu_worn을 링크로.
    hd (화질 2차): sinsu_worn.build --hd도 — meta['hd']가 있으면 meta['_hd']에 그 RGBA 배열."""
    work = os.path.join(gear, OUT, 'work')
    os.makedirs(work, exist_ok=True)
    for name, target in (('yhero2', os.path.join(gear, mp.OUT, 'work', 'yhero2')), ('sinsu_worn', os.path.join(gear, 'sinsu_worn'))):
        p = os.path.join(work, name)
        if not os.path.lexists(p):
            os.symlink(target, p)
    piece = S['prefix'] + '_' + cls
    cfg = os.path.join(work, 'laid.json')
    h2 = os.path.join(work, 'yhero2')
    H = json.load(open(os.path.join(h2, 'index.json'), encoding='utf-8'))[cls]
    json.dump({piece: {'item': item, 'mode': 'weapon', 'classes': [cls], **conf}, '_pose': {cls: spear_line(h2, H)}},
              open(cfg, 'w', encoding='utf-8'), ensure_ascii=False)
    outd = os.path.join(work, 'laid_' + cls)
    sw.build(work, cfg, outd, *([f'--hd={hd}'] if hd > 1 else []))
    idx = json.load(open(os.path.join(outd, 'index.json'), encoding='utf-8'))[cls]
    got = {}
    for pc, meta in idx.items():
        got[meta['kind']] = (np.asarray(Image.open(os.path.join(outd, os.path.basename(meta['file']))).convert('RGBA')), meta)
        if meta.get('hd'):
            meta['_hd'] = np.asarray(Image.open(os.path.join(outd, os.path.basename(meta['hd']['file']))).convert('RGBA'))
    return got


def body_palette(raw):
    pal = set()
    for cd in range(4):
        for mt in (1, 2, 3, 4):
            for f in sw.frames(os.path.join(raw, f'base_{cd}_{mt}.gif')):
                m = f[..., 3] > 0
                pal |= set(map(tuple, f[m][:, :3].tolist()))
    return pal


def body_keep(pal, reach=None):
    from scipy import ndimage
    yy, xx = np.mgrid[0:sw.FEET[1] * 2, 0:sw.FEET[0] * 2]

    def keep(frame, m, motion):
        if motion not in ('atk', 'cast'):
            return m
        if reach:
            h, w = m.shape
            m = m & (np.hypot(xx[:h, :w] - sw.FEET[0], yy[:h, :w] - (sw.FEET[1] - 34)) <= reach)
        inp = sw.in_palette(frame, pal) & m
        lab, n = ndimage.label(inp)
        if not n:
            return m
        sizes = np.bincount(lab.ravel())
        big = np.isin(lab, [i for i in range(1, n + 1) if sizes[i] > BODY_MIN])
        return m & ~big
    return keep


def table():
    """region.js의 표: {직업: {'items': [1단, 2단], 'names': [1단 이름, 2단 이름], 'icons': [1단 아이콘 이름, 2단]}}."""
    if S.get('name') == 'eg':
        # 이스터에그 무기 (egg.js EGG_WEAPON_ART): 무기마다 한 단, 모든 직업 — 아이콘 이름은 picName (콜라보는 무기 이름)
        js = ("import('./web/js/egg.js').then(m => { const a = m.EGG_WEAPON_ART, n = a.ids.map((_, i) => i + 1); "
              "console.log(JSON.stringify(Object.fromEntries(a.classes.map(c => [c, "
              "{ items: n.map(i => a.item(c, i)), names: n.map(i => a.name(c, i)), layers: n.map(i => a.layer(c, i)), "
              "icons: n.map(i => a.icon(c, i)) }])))) })")
        return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=ROOT))
    if S.get('name') == 'wp':
        if os.environ.get('WP_TABLE'):
            return json.load(open(os.environ['WP_TABLE'], encoding='utf-8'))
        js = ("import('./web/js/warperks.js').then(m => { const a = m.PERK_WEAPON_ART; "
              "console.log(JSON.stringify(Object.fromEntries(a.classes.map(c => { const l = a.list(c); return [c, "
              "{ items: l.map(x => x.item), names: l.map(x => x.name), layers: l.map(x => x.layer), icons: l.map(x => x.icon) }]; })))) })")
        return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=ROOT))
    js = ("import('./web/js/region.js').then(m => { const a = m.REGION_WEAPON_ART['" + S.get('name', 'sr') + "']; "
          "console.log(JSON.stringify(Object.fromEntries(a.classes.map(c => [c, "
          "{ items: [a.item(c, 1), a.item(c, 2)], names: [a.name(c, 1), a.name(c, 2)], layers: [a.layer(c, 1), a.layer(c, 2)], "
          "icons: a.ids.map(id => m.REGION.find(x => x.id === id).picName[c]) }])))) })")
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=ROOT))


def fetch(gear):
    items = sorted({it for v in table().values() for it in v['items']})
    cfg = os.path.join(tempfile.mkdtemp(), 'sr.json')
    json.dump({it: {'item': it, 'mode': 'cape'} for it in items}, open(cfg, 'w', encoding='utf-8'), ensure_ascii=False)
    sw.fetch(gear, cfg)


# 금 그러데이션 (밝기 → 색): 짙은 호박, 금, 밝은 금, 흰 금
GOLD_RAMP = [(0.16, (112, 60, 12)), (0.42, (190, 122, 26)), (0.66, (238, 184, 62)), (0.86, (255, 230, 140)), (1.0, (255, 250, 222))]


def cell_fix(sheet, H, cols, cw, ch, fixes, hd=1):
    """tune 'cell' (직업별 {'<동작>:<칸>' 또는 '<동작 앞머리>_*': None(비움) | '<동작>:<칸>'(그 칸 그림으로)}): 손 검수로 고른 칸만.
    시트 칸 자리는 게임의 layerEntry와 같음 (칸 f: 열 f % cols, 줄 row + f // cols), hd 시트는 칸이 hd배."""
    a = sheet.copy()
    w, h = cw * hd, ch * hd

    def at(name, f):
        r = H['anims'][name]['row'] + f // cols
        return (f % cols) * w, r * h

    for key, src in fixes.items():
        if key.endswith('_*'):
            cells = [(n, f) for n, an in H['anims'].items() if n.startswith(key[:-1]) for f in range(an['n'])]
        else:
            n, f = key.split(':')
            cells = [(n, int(f))] if n in H['anims'] else []
        for n, f in cells:
            x, y = at(n, f)
            if src is None:
                a[y:y + h, x:x + w] = 0
            else:
                sn, sf = src.split(':')
                sx, sy = at(sn, int(sf))
                a[y:y + h, x:x + w] = sheet[sy:sy + h, sx:sx + w]
    return a


def despeck(a, n, hd=1):
    """tune 'despeck': 무기와 떨어진 n 픽셀(hd 시트는 n·hd²) 아래 알갱이를 지움 — 원작 청룡신검 렌더의 물방울이 손 맞춤 뒤 머리 곁에 따로 떠
    점처럼 보였다(손 검수 S/warplan/look/qa_*.png)."""
    from scipy.ndimage import label
    lab, k = label(a[..., 3] > 0)
    if not k:
        return a
    sizes = np.bincount(lab.ravel())
    out = a.copy()
    out[np.isin(lab, [i for i in range(1, k + 1) if sizes[i] < n * hd * hd])] = 0
    return out


def recolor(a, how):
    """tune 'recolor' (손으로 그리지 않고 원작 그림의 색조만): 'hyeonmu' — 금빛(색상 15~75도)을 현무의 검푸른 쇠로(색상 170도, 채도 0.55배,
    밝기 0.62배), 파란 보석과 윤곽은 그대로. 현사금봉의 금 몽둥이가 주작선장과 같은 금빛이라 현무로 안 읽혔다(2026-12-16)."""
    if how != 'hyeonmu':
        return a
    b = a.astype(np.float32) / 255
    r, g, bl = b[..., 0], b[..., 1], b[..., 2]
    mx, mn = b[..., :3].max(-1), b[..., :3].min(-1)
    d = np.where(mx - mn == 0, 1e-6, mx - mn)
    h = np.where(mx == r, ((g - bl) / d) % 6, np.where(mx == g, (bl - r) / d + 2, (r - g) / d + 4)) * 60
    sat = np.where(mx == 0, 0, (mx - mn) / np.maximum(mx, 1e-6))
    m = (a[..., 3] > 0) & (h >= 15) & (h <= 75) & (sat > 0.18)
    nh, ns, nv = np.full_like(h, 170.0), sat * 0.55, mx * 0.62
    c = nv * ns
    x = c * (1 - np.abs((nh / 60) % 2 - 1))
    z = np.zeros_like(c)
    rgb = np.stack([z, c, x], -1)  # 160~180도 구간(170): (0, c, x)
    rgb = rgb + (nv - c)[..., None]
    out = a.copy()
    out[..., :3] = np.where(m[..., None], np.clip(rgb * 255, 0, 255).astype(np.uint8), a[..., :3])
    return out


def gold(a, k=0.92):
    """RGBA 배열의 금빛판: 외곽선(밝기 0.16 아래)은 짙은 갈색 쪽으로 조금만, 나머지는 밝기를 따라 GOLD_RAMP로 k만큼."""
    a = a.copy()
    rgb = a[..., :3].astype(float)
    on = a[..., 3] > 0
    l = (0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]) / 255
    # (밝기를 조금 펴서: 원작 유령구미호는 거의 흰빛이라 중간 금이 적다)
    l2 = np.clip((l - 0.16) / 0.84, 0, 1) ** 1.25 * 0.84 + 0.16
    xs = [p for p, _ in GOLD_RAMP]
    tgt = np.stack([np.interp(l2, xs, [c[i] for _, c in GOLD_RAMP]) for i in range(3)], -1)
    dark = l < 0.16
    tgt[dark] = rgb[dark] * 0.6 + np.array([48, 30, 8]) * 0.4
    out = rgb + (tgt - rgb) * np.where(dark, 1.0, k)[..., None]
    a[..., :3] = np.where(on[..., None], np.clip(out, 0, 255), rgb).astype(np.uint8)
    return a


def glow_icon(im, color=(255, 200, 70), pad=5, strength=1.0):
    """아이콘 둘레의 금빛 번짐(그림 모양을 흐리게 넓힌 것) — 1단보다 한눈에 세게 (strength: 천축 2단은 옅게)."""
    W, H = im.width + 2 * pad, im.height + 2 * pad
    base = Image.new('RGBA', (W, H))
    base.paste(im, (pad, pad), im)
    m = base.getchannel('A').point(lambda v: 255 if v > 0 else 0)
    halo = Image.new('RGBA', (W, H), color + (0,))
    for r, al in ((3.2, 0.95), (1.4, 0.8)):
        b = m.filter(ImageFilter.GaussianBlur(r)).point(lambda v, al=al: min(255, int(v * al * 1.6 * strength)))
        lay = Image.new('RGBA', (W, H), color + (255,))
        lay.putalpha(b)
        halo = Image.alpha_composite(halo, lay)
    return Image.alpha_composite(halo, base)


def heroes(gear, src):
    """mp.heroes, but without the 천축·서라벌 weapon layers a built src already holds (연 손·창 선 class_poses가 그것까지 세지 않게)."""
    h2, index = mp.heroes(gear, src)
    for H in index.values():
        for kind in ('weapon', 'wback'):
            for v in [v for v in H['layers'].get(kind, {}) if v.startswith(('s_sr_', 's_in_', 's_jh_', 's_eg_', 's_wp_'))]:
                del H['layers'][kind][v]
    json.dump(index, open(os.path.join(h2, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    return h2, index


def worn(gear, src, *argv):
    cr.REF_DIR = os.path.join(gear, 'collab_ref')  # (콜라보 무기의 원작 사진 그림: tools/collab_refs.py build)
    # --hd=2 (화질 2차): 원작 렌더에서 뗀 무기마다 원작 픽셀을 두 배로 담은 둘째 장(<키>_hd2.webp, index 'hd')도. 금빛판·콜라보 다시 칠하기는
    # 같은 칠을 그 장에. 다시 그린 콜라보(cr.DRAWN·풍마수리검)와 연 스타일룸 바탕(cr.YEON_BASE: 연의 1배 그림)은 두 배 장 없음.
    HD = next((int(a.split('=', 1)[1]) for a in argv if a.startswith('--hd=')), 1)
    hd_bytes = []
    raw = os.path.join(gear, 'sinsu_worn', 'raw')
    h2, index = heroes(gear, src)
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
    for f in os.listdir(dst):
        if f.endswith('.webp'):
            os.remove(os.path.join(dst, f))
    ks = {c: ca.hero_scale(h2, H, pc_h)[0] for c, H in index.items() if isinstance(H, dict) and 'anims' in H and H['layers'].get('body')}
    pal = body_palette(raw)
    out, total = {}, 0
    for cls, v in table().items():
        if cls not in ks:
            continue
        members = [c for c in next(m for m in mp.GROUPS_LOOSE.values() if cls in m) if c in ks]
        k = sorted(ks[c] for c in members)[len(members) // 2]
        made = {}
        if cls in LAID:
            for step in (1, 2):
                item = v['items'][step - 1]
                if item not in made:
                    made[item] = laid(gear, cls, item, LAID[cls], HD)
                key = v['layers'][step - 1][2:]
                for kind, (a, meta) in made[item].items():
                    if step == 2 and v['items'][0] == v['items'][1]:
                        a = gold(a)
                    sfx = {'wback': '_wb', 'shield': '_sh'}.get(kind, '')
                    fn = key + sfx + '.webp'
                    Image.fromarray(a).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=6, quality=100)
                    size = os.path.getsize(os.path.join(dst, fn))
                    total += size
                    out.setdefault(cls, {})[key + sfx] = {
                        **{x: meta[x] for x in ('cols', 'cell', 'foot', 'side')}, 'kind': kind, 'file': 'sinsu/' + fn,
                        'variant': 's_' + key, 'item': item}
                    print(cls, step, item, kind, 'laid cell', meta['cell'], 'bytes', size)
                    if meta.get('hd'):
                        a2 = gold(meta['_hd']) if step == 2 and v['items'][0] == v['items'][1] else meta['_hd']
                        fn2 = key + sfx + f'_hd{HD}.webp'
                        Image.fromarray(a2).save(os.path.join(dst, fn2), 'WEBP', lossless=True, method=6, quality=100)
                        hd_bytes.append(os.path.getsize(os.path.join(dst, fn2)))
                        out[cls][key + sfx]['hd'] = {**{x: meta['hd'][x] for x in ('cols', 'cell', 'foot', 'n')}, 'file': 'sinsu/' + fn2}
            continue
        for step in range(1, len(v['items']) + 1):
            item = v['items'][step - 1]
            # 연 스타일룸 무기를 칸 그대로 쓰는 콜라보 (cr.YEON_BASE: 이타치 ← 여귀검사의 도): 원작 모션·허리 칼집 그대로, 색만
            ek0 = v['layers'][step - 1][5:].rsplit('_', 1)[0] if S.get('name') == 'eg' else None
            if ek0 in cr.YEON_BASE:
                key = v['layers'][step - 1][2:]
                got = cr.yeon_sheets(src, ek0)
                rig = cr.YEON_BASE[ek0][1]
                # (2026-12-16 쌍칼 모션: 제 몸틀이 다른 직업(궁사·무사·격투가)은 칸마다 칼을 그 직업의 손으로 옮겨 깐다 — cr.follow_hands)
                follow = ek0 in cr.YEON_OFF and not yt.same_rig(os.path.join(src, 'yhero2'), index[cls], index[rig])
                laid = cr.follow_hands(os.path.join(src, 'yhero2'), index, cls, rig, got) if follow else got
                final = []
                for kind, a, meta in laid:
                    # (시전 칸은 모든 직업이 서기 칸: 연 원본 시전 칸의 분신·빛 그림이 몸에 붙어 보였음, 2026-12-11)
                    # (2026-12-13 무기 모션 검수: 바탕 그림의 몸틀(전사, 아카자 권갑은 격투가) 줄 배치를 그대로 모든 직업에 주어 격투가·궁사에서
                    #  공격·시전 줄이 뒤바뀌고 넷째 칸이 비었다 — 입는 직업의 줄 배치로 다시 깐다: cr.rig_layout)
                    if not follow:
                        a, side = cr.rig_layout(a, meta['cell'], meta['side'], index[rig]['anims'], index[cls]['anims'],
                                                back_rest=kind == 'weapon' and ek0 in cr.BACK_CARRY)
                        meta = {**meta, 'side': side}
                    final.append((kind, a, meta))
                # (왼손 칼은 직업마다 그 몸 그림의 왼손에, 오른손 칼을 좌우로 뒤집은 자세로: cr.offhand_sheet)
                if ek0 in cr.OFFHAND_FIT:
                    final.append(cr.offhand_sheet(src, ek0, cls, next(x for x in final if x[0] == 'weapon')))
                for kind, a, meta in final:
                    side = meta['side']
                    sfx = {'wback': '_wb', 'shield': '_sh'}.get(kind, '')
                    fn = key + sfx + '.webp'
                    Image.fromarray(a).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=6, quality=100)
                    total += os.path.getsize(os.path.join(dst, fn))
                    out.setdefault(cls, {})[key + sfx] = {
                        'kind': kind, 'file': 'sinsu/' + fn, 'cols': meta['cols'], 'cell': meta['cell'], 'foot': meta['foot'],
                        'side': side, 'variant': 's_' + key, 'item': f'yeon:{cr.YEON_BASE[ek0][0]}'}
                    print(cls, ek0, kind, 'yeon base', cr.YEON_BASE[ek0][0])
                continue
            conf = {'item': item, 'kind': 'weapon', **tune(item)}
            conf['keep'] = body_keep(pal, conf.get('reach'))
            if item not in made:
                kmaxw = None
                if conf.get('maxw'):
                    kmaxw = max((lambda bb: bb[2] - bb[0] + 1 if bb else 0)(sw.bbox(sw.piece_pixels(it, ba)[0][..., 3] > 0))
                                for it, ba in zip(render(item, 2, 1), render(None, 2, 1)))
                # (사신수 공용 무기 wp 2026-12-16 손 검수: 한 자루를 열한 직업이 들어 원작 손 자리 그대로면 연의 주먹에서 4~29px 떴다 —
                #  칸마다 원작 손을 그 직업 연의 주먹에 옮긴다: 명품의 무기와 같은 mp.yeon_hands)
                hands = mp.yeon_hands(h2, index[cls]) if S.get('name') == 'wp' and conf.get('hand', True) else None
                made[item] = mp.group_sheet(conf, index[cls], k, render, pc_h, kmaxw, hands)
                ek_ = v['layers'][step - 1][5:].rsplit('_', 1)[0] if S.get('name') == 'eg' else None
                if HD > 1 and ek_ != 'fuuma' and ek_ not in cr.DRAWN:
                    made[(item, 'hd')] = mp.group_sheet(conf, index[cls], k, render, pc_h, kmaxw, hands, hd=HD)
            got = made[item]
            if not got:
                print('no pixels', cls, item)
                continue
            sheet, cols, (cw, ch), (L, T), kk = got
            if conf.get('cell', {}).get(cls):
                sheet = cell_fix(sheet, index[cls], cols, cw, ch, conf['cell'][cls])
            if conf.get('recolor'):
                sheet = recolor(sheet, conf['recolor'])
            if conf.get('despeck'):
                sheet = despeck(sheet, conf['despeck'])
            # 콜라보 무기: 바탕 무기를 그 원작 색 배치대로 다시 칠함 (tools/collab_restyle.py; 레이어 s_eg_<key>_<직업>)
            if S.get('name') == 'eg':
                ek = v['layers'][step - 1][5:].rsplit('_', 1)[0]
                if ek == 'fuuma':
                    # 풍마수리검 (원작: 사스케가 펼친 채 등에 짊어짐): 모든 칸에 등 위쪽 가운데, 앞·옆에서는 몸 뒤(날 끝만 어깨 너머로),
                    # 뒤를 보면 등 위. 옆을 볼 때는 등 쪽으로 비켜 납작하게 (2026-12-10 사용자 "수리검은 몸에 꽂힌 느낌", "원작 잘 파악")
                    sheet, (cw, ch), (fx_, fy_) = cr.back_shuriken(sheet, index[cls], cols, (cw, ch), (-L, -T), kk * pc_h, pad=10)
                    L, T = -fx_, -fy_
                elif ek in cr.DRAWN:
                    sheet, (cw, ch), (fx_, fy_) = cr.decorate_sheet(sheet, ek, cols, (cw, ch), (-L, -T), hero_h=kk * pc_h, pad=10)
                    L, T = -fx_, -fy_
                else:
                    sheet = cr.restyle(sheet, ek)
            # 2단이 1단과 같은 그림이면 금빛판 (두 단짜리 세트만)
            if step == 2 and len(v['items']) == 2 and v['items'][0] == v['items'][1]:
                sheet = gold(sheet)
            # 연이 그 직업 무기를 안 그리는 서기·걷기·공격 칸에도 이 무기는 보이게 — 칸마다 몸 앞 'f'(뒤를 보면 'b')
            # (costume.js layerOrder의 side; 연이 그리는 칸은 '' = 그 직업 순서 그대로)
            H = index[cls]
            side = [[] for _ in range(max(a['row'] for a in H['anims'].values()) + 1)]
            for an, a in H['anims'].items():
                z = a.get('z') or []
                # (시전·쓰러짐은 연 그대로: 시전에 두 손을 펴는 직업은 무기를 안 든다)
                side[a['row']] = ['' if an.startswith(('cast', 'dead')) or (f < len(z) and 'weapon' in z[f])
                                  else ('b' if an.endswith('_up') else 'f') for f in range(a['n'])]
            # (뒤에서 본 칸은 't': 머리·머리카락까지 모든 레이어 위 — 날 하나가 머리에 가려졌다, 2026-12-10 사용자)
            if S.get('name') == 'eg' and v['layers'][step - 1][5:].rsplit('_', 1)[0] == 'fuuma':
                side = [[('t' if an.endswith('_up') else 'b')] * a['n'] for an, a in sorted(H['anims'].items(), key=lambda t: t[1]['row'])]
            if not any(c for r in side for c in r):
                side = []
            key = v['layers'][step - 1][2:]
            fn = key + '.webp'
            Image.fromarray(sheet).save(os.path.join(dst, fn), 'WEBP', lossless=True, method=6, quality=100)
            size = os.path.getsize(os.path.join(dst, fn))
            total += size
            out.setdefault(cls, {})[key] = {'kind': 'weapon', 'file': 'sinsu/' + fn, 'cols': cols, 'cell': [cw, ch],
                                            'foot': [-L, -T], 'side': side, 'k': round(kk, 3), 'item': item}
            print(cls, step, item, 'cell', cw, ch, 'k', round(kk, 3), 'bytes', size)
            ek_ = v['layers'][step - 1][5:].rsplit('_', 1)[0] if S.get('name') == 'eg' else None
            if HD > 1 and made.get((item, 'hd')) and ek_ != 'fuuma' and ek_ not in cr.DRAWN:
                s2, cols2, (cw2, ch2), (L2, T2), _ = made[(item, 'hd')]
                if conf.get('cell', {}).get(cls):
                    s2 = cell_fix(s2, index[cls], cols2, cw2 // HD, ch2 // HD, conf['cell'][cls], HD)
                if conf.get('recolor'):
                    s2 = recolor(s2, conf['recolor'])
                if conf.get('despeck'):
                    s2 = despeck(s2, conf['despeck'], HD)
                if ek_:
                    s2 = cr.restyle(s2, ek_)
                if step == 2 and len(v['items']) == 2 and v['items'][0] == v['items'][1]:
                    s2 = gold(s2)
                fn2 = f'{key}_hd{HD}.webp'
                Image.fromarray(s2).save(os.path.join(dst, fn2), 'WEBP', lossless=True, method=6, quality=100)
                hd_bytes.append(os.path.getsize(os.path.join(dst, fn2)))
                out[cls][key]['hd'] = {'file': 'sinsu/' + fn2, 'cols': cols2, 'cell': [cw2 // HD, ch2 // HD], 'foot': [-L2 // HD, -T2 // HD], 'n': HD}
                print(cls, step, item, 'hd', HD, 'cell', cw2, ch2, 'bytes', hd_bytes[-1])
    json.dump(out, open(os.path.join(dst, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('total bytes', total)
    if HD > 1:
        print('hd sheets', len(hd_bytes), 'bytes', sum(hd_bytes))


def icons(gear, refdir=None):
    cr.REF_DIR = os.path.join(gear, 'collab_ref')
    import fetch_gear
    import fetch_icons
    raw = os.path.join(gear, 'gicon', 'raw')
    os.makedirs(raw, exist_ok=True)
    out = os.path.join(gear, OUT, 'gicon')
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        os.remove(os.path.join(out, f))
    ref = fetch_icons.reference(refdir or gear)
    idx, total = {}, 0
    done = set()
    for cls, v in table().items():
        for step in range(1, len(v['items']) + 1):
            item, name = v['items'][step - 1], v['icons'][step - 1]
            if name in done:  # (모든 직업이 같은 무기: 아이콘 하나)
                continue
            done.add(name)
            fetch_gear.fetch(raw, item)
            p = os.path.join(raw, item + '.png')
            if not os.path.exists(p):
                print('no picture:', item)
                continue
            im = fetch_icons.normalise(Image.open(p).convert('RGBA'), ref)
            if S.get('name') == 'eg':
                ek = v['layers'][step - 1][5:].rsplit('_', 1)[0]
                # (연 스타일룸 바탕: 그 무기의 연 아이콘을 다시 칠함 — 손에 든 그림과 같은 꼴. 연 www는 YEON_ASSETS 또는 gear 옆 newwww)
                ya = os.environ.get('YEON_ASSETS') or os.path.join(gear, '..', '..', 'newwww', 'assets')
                yi = cr.yeon_icon(ya, ek) if ek in cr.YEON_BASE and ek not in cr.YEON_DECO else None  # (원작 도트로 바꿔 그린 칼은 아이콘도 그 도트)
                if yi is not None:
                    im = fetch_icons.normalise(yi, ref)
                else:
                    im = Image.fromarray(cr.icon(ek, max(im.size)) if ek in cr.DRAWN or ek == 'fuuma' else cr.restyle(np.asarray(im), ek))
            if tune(item).get('recolor'):
                im = Image.fromarray(recolor(np.asarray(im.convert('RGBA')), tune(item)['recolor']))
            if step == 2 and len(v['items']) == 2:
                if v['items'][0] == v['items'][1]:
                    im = Image.fromarray(gold(np.asarray(im)))
                im = glow_icon(im, S['halo'][0], strength=S['halo'][1])
            fn = name.encode('utf-8').hex() + '.png'
            im.save(os.path.join(out, fn), optimize=True)
            total += os.path.getsize(os.path.join(out, fn))
            idx[name] = fn
    json.dump(idx, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('icons', len(idx), 'bytes', total)


def sheet(gear, outp, scale=2):
    """직업마다 한 줄: 1단 아이콘, 2단 아이콘, 1단 든 모습(앞 서기, 옆 걷기, 앞·옆·뒤 공격 둘), 2단 같은 것(게임의 금빛 번짐 흉내)."""
    h2 = os.path.join(gear, mp.OUT, 'work', 'yhero2')
    index = json.load(open(os.path.join(h2, 'index.json'), encoding='utf-8'))
    wi = json.load(open(os.path.join(gear, OUT, 'worn', 'index.json'), encoding='utf-8'))
    gi = json.load(open(os.path.join(gear, OUT, 'gicon', 'index.json'), encoding='utf-8'))
    tb = table()
    views = [('idle_down', 0), ('walk_side', 1), ('atk_down', 1), ('atk_down', 3), ('atk_side', 1), ('atk_side', 3), ('atk_up', 2)]
    CW, CH, IW = 150, 130, 84
    W = 2 * IW + 2 * len(views) * CW
    img = Image.new('RGBA', (W, len(wi) * CH), (58, 64, 58, 255))
    cache = {}

    def load(p):
        if p not in cache:
            cache[p] = Image.open(p).convert('RGBA')
        return cache[p]

    def figure(H, cls, key, an, f, glow):
        a = H['anims'][an]
        f = min(f, a['n'] - 1)
        canvas = Image.new('RGBA', (CW, CH))
        foot = (CW // 2, CH - 22)
        wl = None
        z = list((a.get('z') or [[]])[f])
        sd = (wi[cls][key].get('side') or [])
        sd = sd[a['row']][f] if a['row'] < len(sd) and f < len(sd[a['row']]) else ''
        if sd and 'weapon' not in z:
            z.insert(z.index('body') + (2 if sd == 'f' else 0), 'weapon')
        for kind in z:
            # (눕혀 드는 직업(LAID)은 몸 뒤 부분이 wback: 무사의 옆 공격은 겸 전체가 여기 — 게임처럼 z 순서대로 그림)
            if kind in ('weapon', 'wback') and (key if kind == 'weapon' else key + '_wb') in wi[cls]:
                m = wi[cls][key if kind == 'weapon' else key + '_wb']
                im = load(os.path.join(gear, OUT, 'worn', os.path.basename(m['file'])))
            elif kind in ('body', 'head'):
                m = H['layers'][kind]['base']
                im = load(os.path.join(h2, m['file']))
            else:
                continue
            cw, ch = m.get('cell', H['cell'])
            mfx, mfy = m.get('foot', H['foot'])
            cell = im.crop((f * cw, a['row'] * ch, (f + 1) * cw, (a['row'] + 1) * ch))
            layer = Image.new('RGBA', (CW, CH))
            layer.paste(cell, (foot[0] - mfx, foot[1] - mfy))
            if kind in ('weapon', 'wback') and glow:
                wl = layer
                # (게임: dressFrame — 무기 모양의 금빛을 흐리게 두 번, 넓은 번짐에 흰 속빛)
                al = layer.getchannel('A')
                core, edge, gk = S['sheet_glow']
                for r, col, k in ((5, core, 0.55), (2, edge, 1.0)):
                    g = Image.new('RGBA', (CW, CH), col + (255,))
                    g.putalpha(al.filter(ImageFilter.GaussianBlur(r)).point(lambda v, k=k: min(255, int(v * 1.6 * k * gk))))
                    canvas.alpha_composite(g)
            canvas.alpha_composite(layer)
        return canvas, wl

    # (이름이 한글이라: 있으면 한글 글꼴, 없으면 PIL 기본)
    font = None
    for fp in ('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'):
        if os.path.exists(fp):
            font = ImageFont.truetype(fp, 12)
            break
    for ci, cls in enumerate(wi):
        H = index[cls]
        y = ci * CH
        for s in (0, 1):
            nm = tb[cls]['icons'][s]
            if nm in gi:
                ic = load(os.path.join(gear, OUT, 'gicon', gi[nm]))
                img.alpha_composite(ic, (s * IW + (IW - ic.width) // 2, y + (CH - ic.height) // 2))
        for s in (0, 1):
            key = tb[cls]['layers'][s][2:]
            if key not in wi[cls]:
                continue
            for vi, (an, f) in enumerate(views):
                c, _ = figure(H, cls, key, an, f, s == 1)
                img.alpha_composite(c, (2 * IW + (s * len(views) + vi) * CW, y))
        d = ImageDraw.Draw(img)
        d.text((3, y + 2), cls, fill=(255, 230, 120))
        d.text((3, y + CH - 15), tb[cls]['names'][0] + ' / ' + tb[cls]['names'][1], fill=(255, 255, 255), font=font)
        d.line((0, y + CH - 1, W, y + CH - 1), fill=(30, 30, 30))
    d = ImageDraw.Draw(img)
    d.line((2 * IW + len(views) * CW, 0, 2 * IW + len(views) * CW, img.height), fill=(255, 210, 90), width=2)
    img = img.resize((img.width * scale // 2, img.height * scale // 2), Image.NEAREST)
    img.save(outp)
    print(outp, img.size)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--set=')]
    use(next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--set=')), 'sr'))
    {'worn': worn, 'icons': icons, 'sheet': sheet, 'fetch': fetch}[args[0]](*args[1:])
