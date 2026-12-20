#!/usr/bin/env python3
"""Merges a tools/yeon_costume.py hair run (OUT_DIR of its own) into the costume layers.

    hair_hat_merge.py SRC_DIR DEST [--hat]

SRC_DIR: the run's OUT_DIR (index.json, s/*.webp, icons/).
--hat: the run was HAIR_SHEET=b (연's B sheets, the hair pressed flat for under a hat): its layers join as hair/back
       "c<id>_h" and "own_h" (costume.js headParts), no items.
Without --hat: its hair items (and their hair/back layers) join as they are, those already there left alone.

DEST: either GEAR_DIR/ycostume (yeon_costume.py's own index, read by prepare_assets.py), or a built game's assets
directory (assets/ycostume/index.json with "files", the sheets in assets/yhero2/c/), merged in place.
"""
import filecmp
import json
import os
import shutil
import sys


def put(src, dst):
    """Copies src to dst: kept when the same, and never written through a link (a served tree of links to another)."""
    if os.path.exists(dst) and filecmp.cmp(src, dst, shallow=False):
        return
    if os.path.islink(dst):
        os.unlink(dst)
    shutil.copyfile(src, dst)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    hat = '--hat' in sys.argv
    src, dest = args
    sj = json.load(open(os.path.join(src, 'index.json'), encoding='utf-8'))
    suf = '_h' if hat else ''
    built = os.path.isfile(os.path.join(dest, 'ycostume', 'index.json'))
    dp = os.path.join(dest, 'ycostume', 'index.json') if built else os.path.join(dest, 'index.json')
    dj = json.load(open(dp, encoding='utf-8'))
    items = sj['items'] if not hat else {}
    new_items = {i: e for i, e in items.items() if e['kind'] == 'hair' and i not in dj['items']}
    keep_ids = set(new_items) if not hat else None
    n_layers = 0
    if built:
        fidx = {f[0]: k for k, f in enumerate(dj['files'])}
    for cls, kinds in sj['layers'].items():
        for kind in ('hair', 'back'):
            for v, m in kinds.get(kind, {}).items():
                if keep_ids is not None and v[1:] not in keep_ids:
                    continue
                name = v + suf
                if hat:
                    # (one picture under its own name: s/hair_own_warrior.webp -> hair_own_h_warrior.webp)
                    base = os.path.basename(m['file'])
                    stem, ext = os.path.splitext(base)
                    parts = stem.split('_')
                    fn = '_'.join(parts[:-1] + ['h', parts[-1]]) + ext
                else:
                    fn = os.path.basename(m['file'])
                if built:
                    rel = 'c/' + fn
                    put(os.path.join(src, m['file']), os.path.join(dest, 'yhero2', rel))
                    if rel not in fidx:
                        fidx[rel] = len(dj['files'])
                        dj['files'].append([rel, m['cols']] + m['cell'] + m['foot'] + ([m['side']] if m.get('side') else []))
                    dj['layers'].setdefault(cls, {}).setdefault(kind, {})[name] = fidx[rel]
                else:
                    rel = 's/' + fn
                    put(os.path.join(src, m['file']), os.path.join(dest, rel))
                    dj['layers'].setdefault(cls, {}).setdefault(kind, {})[name] = dict(m, file=rel)
                n_layers += 1
    for iid, e in new_items.items():
        has_icon = 0
        if e.get('icon'):
            if built:
                os.makedirs(os.path.join(dest, 'ycostume', 'i'), exist_ok=True)
                put(os.path.join(src, e['icon']), os.path.join(dest, 'ycostume', 'i', f'{iid}.png'))
            else:
                put(os.path.join(src, e['icon']), os.path.join(dest, e['icon']))
            has_icon = 1
        dj['items'][iid] = [e['kind'], e['name'], e.get('grade', 0), e.get('set') or '', e.get('whole', 0), has_icon] if built else e
    with open(dp + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(dj, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(dp + '.tmp', dp)
    print('layers', n_layers, 'items', len(new_items), '->', dp)


if __name__ == '__main__':
    main()
