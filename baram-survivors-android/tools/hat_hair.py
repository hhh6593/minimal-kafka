#!/usr/bin/env python3
"""모자 밑 머리카락 (hat_hair): what a worn helmet does to the hair under it, as 바람의나라 연 does it, into
web/js/hathair.js.

    hat_hair.py ITEMS_AVATAR_BIN ITEMS_ARMOR_BIN ASSETS_DIR [OUT_JS]

연 draws a hero's hair one of three ways under a hat (its Items_Avatar / Items_Armor tags):
  whole  WHOLE_HAT: the hat holds the hair; none is drawn (the face alone).
  keep   NOT_CHANGE_HAIR_EQUIP: a band, a mask, ears, a flower: the hair is drawn as it is (the A sheet).
  flat   every other hat: the hair's B sheet, the same hair pressed flat to sit under a hat
         (tools/yeon_costume.py with HAIR_SHEET=b, merged as hair/back "c<id>_h" and "own_h").
The game drew the A sheet under every hat not WHOLE_HAT: hair stuck out above and around hats and helmets.

연's own pieces (costume hats "c<id>", the classes' helmets by 연 id) go by their tags: only the ids that are not
flat are written. A helmet picture that is not 연's (the style room's 명품의 and 패자 renders, collab hats; no
tag) is measured on its sheets: the share of the class's own hair (A) its pixels cover over the head's frames
(down, side, up; still and walking). 연's tagged hats measured so: keep 0.10-0.80 (median 0.43), flat and
whole 0.6-1.0 (median 0.80; a tenth under 0.6), so under KEEP_BELOW a picture is a keep (the hair as it is),
else flat. Those are written by sheet file (the same picture under every look that shows it).
"""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yeon_costume import read_table, last  # noqa: E402

KEEP_BELOW = 0.5
FRAMES = [('idle_down', 0), ('idle_side', 0), ('idle_up', 0), ('walk_down', 1), ('walk_side', 2)]
HAT_TYPES = {'AVATAR_HAT', 'HAT'}


def tag_mode(it):
    tags = it.get('Tag') or []
    return 'whole' if 'WHOLE_HAT' in tags else 'keep' if 'NOT_CHANGE_HAIR_EQUIP' in tags else 'flat'


def main():
    av_bin, ar_bin, assets = sys.argv[1:4]
    out_js = sys.argv[4] if len(sys.argv) > 4 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'js', 'hathair.js')
    tagged = {}
    for path in (av_bin, ar_bin):
        for iid, it in read_table(path).items():
            if last(it, 'Type') in HAT_TYPES:
                tagged[iid] = tag_mode(it)
    man = json.load(open(os.path.join(assets, 'manifest.json'), encoding='utf-8'))
    cix = json.load(open(os.path.join(assets, man['ycostume']['index']), encoding='utf-8'))
    files = cix['files']
    sheets = {}

    def sheet(file):
        if file not in sheets:
            sheets[file] = np.asarray(Image.open(os.path.join(assets, 'yhero2', file)).convert('RGBA'))[..., 3] > 0
        return sheets[file]

    def mask(H, m, a, f):
        """The layer's alpha in frame f of anim a, on a canvas with the feet at (100, 150)."""
        w, h = m.get('cell') or H['cell']
        fx, fy = m.get('foot') or H['foot']
        cols = m.get('cols') or 10 ** 9
        al = sheet(m['file'])
        sx, sy = (f % cols) * w, (a['row'] + f // cols) * h
        c = al[sy:sy + h, sx:sx + w]
        out = np.zeros((220, 220), bool)
        x0, y0 = 100 - fx, 150 - fy
        out[y0:y0 + c.shape[0], x0:x0 + c.shape[1]] = c
        return out

    cover = {}  # sheet file -> [covered, hair pixels]
    for cls, H in man['yhero2'].items():
        L = {k: dict(v) for k, v in H['layers'].items()}
        for kind, vs in cix['layers'].get(cls, {}).items():
            for v, fi in vs.items():
                fr = files[fi]
                L.setdefault(kind, {})[v] = {'file': fr[0], 'cols': fr[1], 'cell': fr[2:4], 'foot': fr[4:6]}
        own = L.get('hair', {}).get('own')
        if not own:
            continue
        for v, m in L.get('helmet', {}).items():
            iid = v[1:] if v[:1] == 'c' else v
            if iid in tagged:
                continue
            c = cover.setdefault(m['file'], [0, 0])
            for an, f in FRAMES:
                a = H['anims'][an]
                hair = mask(H, own, a, f)
                c[0] += int((hair & mask(H, m, a, f)).sum())
                c[1] += int(hair.sum())
    by_file = {fn: ('keep' if c / max(1, n) < KEEP_BELOW else 'flat') for fn, (c, n) in sorted(cover.items())}
    by_file = {fn: md for fn, md in by_file.items() if md != 'flat'}
    # (only the helmets this build has: 연's costume hats and the classes' own)
    have = {i for i, it in cix['items'].items() if it[0] == 'helmet'}
    have |= {v for H in man['yhero2'].values() for v in H['layers'].get('helmet', {}) if v.isdigit()}
    whole = sorted((i for i, md in tagged.items() if md == 'whole' and i in have), key=int)
    keep = sorted((i for i, md in tagged.items() if md == 'keep' and i in have), key=int)
    with open(out_js, 'w', encoding='utf-8') as f:
        f.write('// 모자 밑 머리카락: tools/hat_hair.py가 만든 표 (손대지 말고 다시 만들 것). costume.js hatHair가 읽는다.\n')
        f.write('// 연의 태그: WHOLE_HAT 머리를 다 덮음(머리카락 없음), NOT_CHANGE_HAIR_EQUIP 머리 그대로(띠, 가면, 귀), 나머지는 눌린 머리(B 시트).\n')
        f.write('// 연 태그가 없는 그림(스타일룸, 콜라보)은 직업 머리를 덮는 몫으로: 시트 파일 -> keep (그 밖은 flat).\n')
        f.write('export const HAT_WHOLE = new Set(' + json.dumps(whole) + ');\n')
        f.write('export const HAT_KEEP = new Set(' + json.dumps(keep) + ');\n')
        f.write('export const HAT_FILE = ' + json.dumps(by_file, ensure_ascii=False, indent=0).replace('\n', '') + ';\n')
    print('whole', len(whole), 'keep', len(keep), 'measured', len(cover), 'keep by sheet', len(by_file), '->', out_js)


if __name__ == '__main__':
    main()
