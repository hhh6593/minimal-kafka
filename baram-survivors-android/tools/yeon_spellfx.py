#!/usr/bin/env python3
"""바람의나라 연 무기와 옷(코디 외형, 실제 장비)의 마법 모션: 마법을 쓸 때 아이템 프리팹이 함께 재생하는 시전 효과.

    yeon_spellfx.py UNITS ITEMS ITEMS_AVATAR_BIN ASSETS_DIR OUT_DIR

(사용자 2026-12-08 "지금 모든 코디아이템이던 실제 장비던 마법 모션은 빠져있네 물론 원래 없는것도 있겠지만")
연의 무기 프리팹 가운데 일부(외형 무기 상당수, 몇몇 장비)는 Avatar_0001_Spell_<방향> 상태에 제 클립을 두고, 그 클립이
Spell, Spell_Back, Weapon_Spell, FX 같은 부품(발밑 마법진, 휘감는 기운)을 켠다. 나머지(목검 같은 대부분)는 그 상태가
All_Comp_Pickup이라 시전 중 무기를 거두고 효과도 없다(원래 없는 것). tools/yeon_costume.py, yeon_job.py는 무기 그림에서
이런 빛 부품(FX_PART)을 뺐다. 여기서는 그 부품만, 연이 그 클립을 재생하는 대로 뽑는다.

UNITS/ITEMS: 연의 Units.unity3d, Items.unity3d (tools/yeon_dexor.py로 푼 것). ITEMS_AVATAR_BIN: Commons의 Items_Avatar 표
(MonoBehaviour _buffer): 외형 번호가 빌려 쓰는 프리팹(Prefab). ASSETS_DIR: 빌드된 www/assets (manifest.json의 yhero2와
ycostume/index.json): 어느 직업이 어느 무기·방패 외형을 쓰는지.

격투가(F_Spell, All_Comp_Atk)를 뺀 모든 직업이 같은 Spell 클립을 쓰므로 효과는 프리팹마다 한 장이다.

Output: OUT_DIR/<prefab>.webp (줄: 아래 뒤, 아래 앞, 옆 뒤, 옆 앞, 위 뒤, 위 앞 — 몸 뒤에 그리는 부품과 앞에 그리는 부품;
칸: 클립을 SFX_FPS로 나눈 장면), OUT_DIR/index.json:
    {"items": {prefab: {"file", "cell": [w, h], "foot": [x, y], "cols", "dirs": {"down": [n, ms, back?, front?], ...}}},
     "by": {cls: {kind: {variant: prefab}}}}   (kind: KINDS, variant: yhero2 layers의 그 부위 키, 외형은 "c<id>")
"""
import io
import json
import math
import os
import re
import sys

import UnityPy
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yeon_avatar as Y  # noqa: E402
import yeon_costume as C  # noqa: E402
import yeon_itemclip as YI  # noqa: E402

SFX_FPS = 12
SFX_MAX = 12
DIRS = ('down', 'side', 'up')
CLIP = {d: f'Avatar_0001_Spell_{d.capitalize()}' for d in DIRS}
# 효과 부품: yeon_costume.FX_PART 가운데 그림이 있는 것 (Position, Point, Drop 같은 빈 자리표는 스프라이트가 없어 저절로 빠진다).
FX_PART = C.FX_PART
# 격투가는 제 Spell(F_Spell)이 공격 클립이라 효과가 없다.
NO_FX = {'monk'}
# 프리팹의 시전 효과를 찾아볼 부위.
KINDS = ('weapon', 'shield', 'cape', 'helmet', 'armor', 'face')


def main():
    units, items, av_bin, assets, out = sys.argv[1:6]
    os.makedirs(out, exist_ok=True)
    table = C.read_table(av_bin)
    man = json.load(open(os.path.join(assets, 'manifest.json'), encoding='utf-8'))['yhero2']
    cos = json.load(open(os.path.join(assets, 'ycostume', 'index.json'), encoding='utf-8'))

    def prefab_of(iid):
        it = table.get(str(iid))
        pf = C.last(it, 'Prefab') if it else None
        m = re.search(r'item_(\d+)\.prefab', pf or '', re.I)
        return int(m.group(1)) if m else int(iid)

    # 직업마다 부위(KINDS)의 변형 키 → 프리팹. 무기·방패만이 아니다: 망토(아란 망토 …)와 모자(정관장 활기력 삿갓)도 제
    # 프리팹의 시전 클립에 효과를 둔다.
    want = {}
    for cls, H in man.items():
        if cls in NO_FX:
            continue
        for kind in KINDS:
            for v in H['layers'].get(kind, {}):
                if v.isdigit():
                    want.setdefault(cls, {}).setdefault(kind, {})[v] = prefab_of(v)
            for v in cos['layers'].get(cls, {}).get(kind, {}):
                m = re.match(r'c(\d+)$', v)
                if m:
                    want.setdefault(cls, {}).setdefault(kind, {})[v] = prefab_of(m.group(1))
    prefabs = sorted({p for d in want.values() for k in d.values() for p in k.values()})
    print('variants', sum(len(k) for d in want.values() for k in d.values()), 'prefabs', len(prefabs), flush=True)

    env = UnityPy.load(units)
    parts, clips = Y.build(env)
    roots = {}
    for d in DIRS:
        c = clips[CLIP[d]]
        roots[d] = c

    env_i = UnityPy.load(items)
    IC = YI.ItemClips(env_i)
    for path, obj in env_i.container.items():
        m = re.search(r'/items/item_(\d+)\.prefab$', path, re.I)
        if m:
            IC.pref.setdefault(int(m.group(1)), obj)
    imgs = {}

    def pic(sp):
        k = sp.object_reader.path_id
        if k not in imgs:
            imgs[k] = sp.image.convert('RGBA')
        return imgs[k]

    def place(pos, sp, root, m):
        """yeon_costume.place와 같은 셈: 피벗, 잘린 텍스처의 어긋남, 아바타 뿌리 자리."""
        im = pic(sp)
        r = sp.m_Rect
        px, py = sp.m_Pivot.x * r.width, (1 - sp.m_Pivot.y) * r.height
        off = sp.m_RD.textureRectOffset
        px -= off.x
        py -= sp.m_Rect.height - off.y - im.height
        x, y = pos[0] + root[0], pos[1] + root[1]
        return YI.turned(im, px, py, x, -y, m)

    res = {'items': {}, 'by': {}}
    for n_done, p in enumerate(prefabs):
        if not IC.has(p):
            continue
        frames = {}
        for d in DIRS:
            c = IC.clip(p, CLIP[d])
            if c is None or 'Spell' not in c.m_Name:
                continue
            stop = c.m_MuscleClip.m_StopTime or 0.5
            n = max(1, min(SFX_MAX, int(round(stop * SFX_FPS))))
            ms = int(round(stop * 1000 / n))
            got = []
            for i in range(n):
                t = i * stop / n
                st = Y.state_at(roots[d], parts, t)
                root, body = st[0]['pos'], st[0]['order']
                back, front = [], []
                for name, sp, pos, order, m in IC.posed(p, CLIP[d], t):
                    if not FX_PART.search(name):
                        continue
                    try:
                        im, x, y = place(pos, sp, root, m)
                    except Exception:
                        continue
                    bb = im.getbbox()
                    if not bb:
                        continue
                    (front if order >= body else back).append((order, im.crop(bb), x + bb[0], y + bb[1]))
                got.append((sorted(back, key=lambda g: g[0]), sorted(front, key=lambda g: g[0])))
            if any(b or f for b, f in got):
                frames[d] = (n, ms, got)
        if not frames:
            continue
        allp = [(im, x, y) for _, _, got in frames.values() for b, f in got for _, im, x, y in b + f]
        x0 = min(math.floor(x) for _, x, _ in allp)
        y0 = min(math.floor(y) for _, _, y in allp)
        x1 = max(math.ceil(x + im.width) for im, x, _ in allp)
        y1 = max(math.ceil(y + im.height) for im, _, y in allp)
        W, Hh, FX, FY = x1 - x0, y1 - y0, -x0, -y0
        cols = max(n for n, _, _ in frames.values())
        sheet = Image.new('RGBA', (W * cols, Hh * 6))
        dirs = {}
        for di, d in enumerate(DIRS):
            if d not in frames:
                continue
            n, ms, got = frames[d]
            hb = hf = False
            for i, (b, f) in enumerate(got):
                for side, lst in ((0, b), (1, f)):
                    for _, im, x, y in lst:
                        sheet.alpha_composite(im, (i * W + int(round(FX + x)), (di * 2 + side) * Hh + int(round(FY + y))))
                hb, hf = hb or bool(b), hf or bool(f)
            dirs[d] = [n, ms, 1 if hb else 0, 1 if hf else 0]
        fn = f'{p}.webp'
        buf = io.BytesIO()
        sheet.save(buf, 'WEBP', lossless=True, quality=80, method=4)
        open(os.path.join(out, fn), 'wb').write(buf.getvalue())
        res['items'][str(p)] = {'file': fn, 'cell': [W, Hh], 'foot': [FX, FY], 'cols': cols, 'dirs': dirs}
        print(n_done, p, W, Hh, cols, {d: v[:2] for d, v in dirs.items()}, len(buf.getvalue()) // 1024, 'KB', flush=True)
    for cls, d in want.items():
        for kind, kv in d.items():
            for v, p in kv.items():
                if str(p) in res['items']:
                    res['by'].setdefault(cls, {}).setdefault(kind, {})[v] = str(p)
    json.dump(res, open(os.path.join(out, 'index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('items', len(res['items']), 'variants', sum(len(k) for v in res['by'].values() for k in v.values()))


if __name__ == '__main__':
    main()
