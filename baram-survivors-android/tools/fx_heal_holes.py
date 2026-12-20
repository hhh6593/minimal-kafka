#!/usr/bin/env python3
"""9차 원작 캡처 그림(GEAR_DIR/s9fx/<id>.png, tools/s9_fx.py)에서 바닥을 걷어 낼 때 생긴 구멍 메우기 (2026-12-05 기술 이펙트 손질,
사용자 "화질이 깨지는, 특히나 독 같은 애들 문제점"): 연기·독안개처럼 속이 찬 그림 안에 네모나게 뚫린 투명한 칸(캡처의 바닥 무늬를 지운 자리)을
옆의 같은 색 점으로 메운다(사용자 규칙: 깨진 점을 옆의 같은 색 점으로 메우는 것은 된다). 그림의 바깥 모양은 그대로.

    fx_heal_holes.py scan GEAR_DIR                 o_ 시트마다 프레임 안에 갇힌 구멍의 몫(%)
    fx_heal_holes.py heal GEAR_DIR id[,id...]      그 시트의 구멍을 메워 덮어씀(몇 번을 돌려도 같음)
    fx_heal_holes.py soften GEAR_DIR id[,id...]    네모나게 깎인 가장자리(8픽셀 계단)를 둥글게: 알파를 닫고(9×9) 살짝 흐린 뒤 원래보다
                                                   조금만 넓게, 새로 덮인 점의 색은 가장 가까운 점의 색 — 원본은 GEAR_DIR/s9fx_orig/<id>.png에 한 번만 남겨(빌드가 읽는 s9fx 밖) 다시 돌려도 같음

구멍: 한 프레임 칸 안에서, 칸 가장자리와 이어지지 않은 투명한 덩이 가운데 MAX_HOLE 픽셀 이하이고 둘레 대부분이 불투명한 것.
색은 가장 가까운 불투명 점의 색(scipy distance_transform_edt), 알파는 그 둘레 불투명 점들의 알파 중앙값.
s9fx/index.json의 칸 크기(cell 또는 w·h, n)를 읽는다. 저장소에는 그림을 넣지 않는다.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

MAX_HOLE = 900  # (한 프레임 안의 구멍 덩이 하나의 최대 픽셀: 그보다 큰 빈 곳은 그림의 모양)


def holes(a):
    """a: one frame RGBA → bool mask of the enclosed small holes."""
    clear = a[..., 3] < 24
    lab, n = ndimage.label(clear)
    if not n:
        return np.zeros(clear.shape, bool)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    sizes = np.bincount(lab.ravel())
    keep = [i for i in range(1, n + 1) if i not in edge and sizes[i] <= MAX_HOLE]
    return np.isin(lab, keep)


def heal(a):
    h = holes(a)
    if not h.any():
        return a, 0
    solid = a[..., 3] >= 24
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    out = a.copy()
    out[h, :3] = a[iy[h], ix[h], :3]
    ring = ndimage.binary_dilation(h, iterations=2) & solid
    out[h, 3] = int(np.median(a[ring, 3])) if ring.any() else 255
    return out, int(h.sum())


def soften(a):
    al = a[..., 3].astype(np.float32)
    closed = ndimage.grey_closing(al, size=(9, 9))
    soft = ndimage.gaussian_filter(closed, 1.1)
    new = np.clip(np.maximum(al, np.minimum(soft * 1.15, closed)), 0, 255)
    new = np.where(soft < 18, 0, new)
    solid = al >= 24
    out = a.copy()
    if solid.any():
        _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
        grow = (new >= 24) & ~solid
        out[grow, :3] = a[iy[grow], ix[grow], :3]
    out[..., 3] = new.astype(np.uint8)
    return out


def cells(gear, sid):
    idx = json.load(open(os.path.join(gear, 's9fx', 'index.json')))
    v = idx.get(sid) or idx.get(sid.replace('o_', '', 1))
    return v


def frames_of(im, v):
    w, h = v['cell'] if 'cell' in v else (v['w'], v['h'])
    cols = v.get('cols') or max(1, im.width // w)
    n = v.get('n') or (im.width // w) * (im.height // h)
    for i in range(n):
        x, y = (i % cols) * w, (i // cols) * h
        if x + w <= im.width and y + h <= im.height:
            yield i, (x, y, w, h)


def main():
    mode, gear = sys.argv[1], sys.argv[2]
    d = os.path.join(gear, 's9fx')
    idx = json.load(open(os.path.join(d, 'index.json')))
    if mode == 'scan':
        rows = []
        for name in sorted(os.listdir(d)):
            if not name.endswith('.png'):
                continue
            sid = name[:-4]
            v = idx.get(sid) or idx.get('o_' + sid)
            if not v or not ('cell' in v or 'w' in v):
                continue
            a = np.asarray(Image.open(os.path.join(d, name)).convert('RGBA'))
            hole = solid = 0
            for _, (x, y, w, h) in frames_of(Image.fromarray(a), v):
                c = a[y:y + h, x:x + w]
                hole += int(holes(c).sum())
                solid += int((c[..., 3] >= 24).sum())
            rows.append((round(100 * hole / max(1, solid), 2), sid, hole))
        for r in sorted(rows, reverse=True)[:30]:
            print(*r)
        return
    for sid in sys.argv[3].split(','):
        p = os.path.join(d, sid + '.png')
        v = idx.get(sid) or idx.get('o_' + sid)
        od = os.path.join(gear, 's9fx_orig')
        os.makedirs(od, exist_ok=True)
        orig = os.path.join(od, sid + '.png')
        if not os.path.exists(orig):
            Image.open(p).save(orig)
        a = np.asarray(Image.open(orig).convert('RGBA')).copy()
        tot = 0
        for _, (x, y, w, h) in frames_of(Image.fromarray(a), v):
            c = a[y:y + h, x:x + w]
            if mode == 'soften':
                c = soften(c)
            c, k = heal(c)
            a[y:y + h, x:x + w] = c
            tot += k
        Image.fromarray(a).save(p, optimize=True)
        print(sid, 'filled', tot)


if __name__ == '__main__':
    main()
