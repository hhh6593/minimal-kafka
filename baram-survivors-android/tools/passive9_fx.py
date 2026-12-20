"""9차 패시브 발동 그림 (2026-12-10, tools/passive9_fx.json): 연 프리팹을 그린 띠(yeon_skills.py의 <src>.png와 index.json)나 외부 CC0 띠를
k배로 맞춰 GEAR_DIR/yskill_add/<id>.png와 그 index에 넣는다. repack_from_apk.py가 yskill_add를 fx "k_<id>"로 합친다.
쓰기: python3 tools/passive9_fx.py GEAR_DIR SRC_DIR [SRC_DIR ...]  (SRC_DIR: 띠와 index.json이 있는 폴더들, 앞의 것이 먼저)"""
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))


def edge_mask(w, h, m=0.12):
    mk = Image.new('L', (w, h))
    px = mk.load()
    for y in range(h):
        for x in range(w):
            d = min(x / w, (w - 1 - x) / w, y / h, (h - 1 - y) / h) / m
            px[x, y] = int(255 * max(0.0, min(1.0, d)))
    return mk


def find(srcs, key):
    for d in srcs:
        ip = os.path.join(d, 'index.json')
        if os.path.isfile(ip) and os.path.isfile(os.path.join(d, key + '.png')):
            idx = json.load(open(ip, encoding='utf-8'))
            if key in idx:
                return d, idx[key]
    raise SystemExit(f'{key}: 띠를 찾지 못함')


def main():
    gear, srcs = sys.argv[1], sys.argv[2:]
    m = {k: v for k, v in json.load(open(os.path.join(HERE, 'passive9_fx.json'), encoding='utf-8')).items() if not k.startswith('_')}
    out = os.path.join(gear, 'yskill_add')
    os.makedirs(out, exist_ok=True)
    ip = os.path.join(out, 'index.json')
    index = json.load(open(ip, encoding='utf-8')) if os.path.isfile(ip) else {}
    for fid, c in m.items():
        d, k = find(srcs, c['src'])
        (cw, ch), n = k['cell'], k['n']
        sheet = Image.open(os.path.join(d, c['src'] + '.png')).convert('RGBA')
        add = bool(c.get('add', k.get('add')))
        w, h = max(1, round(cw * c['k'])), max(1, round(ch * c['k']))
        res = Image.new('RGBA', (w * n, h))
        for i in range(n):
            fr = sheet.crop((i * cw, 0, (i + 1) * cw, ch))
            if add and not k.get('add'):
                # (검은 바탕 위에 그려진 빛: 더해 그리게 — 밝기를 알파로)
                px = fr.load()
                for y in range(ch):
                    for x in range(cw):
                        r, g, b, a = px[x, y]
                        px[x, y] = (r * a // 255, g * a // 255, b * a // 255, 255 if a else 0)
            fr = fr.resize((w, h), Image.LANCZOS)
            if add:
                # (더해 그리는 빛의 옅은 번짐이 칸 끝까지 닿아 네모난 테두리로 보였다: 칸 가장자리 12%를 0으로 흐리게)
                fr = Image.composite(fr, Image.new('RGBA', fr.size, (0, 0, 0, 0)), edge_mask(w, h))
            res.paste(fr, (i * w, 0))
        res.save(os.path.join(out, fid + '.png'), optimize=True)
        index[fid] = {'cell': [w, h], 'n': n, 'ms': k['ms'], 'add': add,
                      'anchor': [round(k['anchor'][0] * c['k']), round(k['anchor'][1] * c['k'])], 'prefab': c.get('prefab', c.get('ext'))}
        print(fid, w, h, n, 'add' if add else '')
    json.dump(index, open(ip, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
