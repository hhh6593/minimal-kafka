"""fontsource가 유니코드 구간마다 나눠 준 woff2(files/<name>-N-400-normal.woff2)를 한 파일로 묶는다: ASCII, 한글 자모, 한글 음절만.
쓰임: python3 tools/font_pack.py <fontsource 패키지 폴더> <name> "<family>" web/fonts/<Out>.woff2  (docs/ext_assets.md 글꼴)"""
import sys, glob
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
src, name, fam, out = sys.argv[1:5]
chars = set(range(0x20, 0x7f))
for hi in range(0xB0, 0xC9):
    for lo in range(0xA1, 0xFF):
        try: chars.add(ord(bytes([hi, lo]).decode('euc-kr')))
        except Exception: pass
chars |= set(range(0xAC00, 0xD7A4)) | set(range(0x3131, 0x3164))
chars |= {ord(c) for c in '「」『』…～！？、。“”‘’'}
files = sorted(glob.glob(f'{src}/files/{name}-*-400-normal.woff2'))
glyphs = {'.notdef': None}; metrics = {}; cmap = {}; base = None
for f in files:
    t = TTFont(f); gs = t.getGlyphSet(); cm = t.getBestCmap()
    if base is None or 'latin' in f: base = t if (base is None or 'latin' in f) else base
    for cp, gn in cm.items():
        if cp not in chars or cp in cmap: continue
        rp = DecomposingRecordingPen(gs); gs[gn].draw(rp)
        pen = TTGlyphPen(None); rp.replay(pen)
        new = 'u%04X' % cp
        glyphs[new] = pen.glyph(); metrics[new] = t['hmtx'][gn]; cmap[cp] = new
missing = sorted(chars - set(cmap))
print(fam, 'glyphs', len(cmap), 'missing', len(missing), ''.join(chr(c) for c in missing[:40]))
upm = base['head'].unitsPerEm
pen = TTGlyphPen(None); glyphs['.notdef'] = pen.glyph(); metrics['.notdef'] = (upm // 2, 0)
order = ['.notdef'] + sorted(k for k in glyphs if k != '.notdef')
fb = FontBuilder(upm, isTTF=True)
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap)
fb.setupGlyf({k: glyphs[k] for k in order})
fb.setupHorizontalMetrics({k: metrics[k] for k in order})
hh = base['hhea']; fb.setupHorizontalHeader(ascent=hh.ascent, descent=hh.descent)
o = base['OS/2']
fb.setupOS2(sTypoAscender=o.sTypoAscender, sTypoDescender=o.sTypoDescender, sTypoLineGap=o.sTypoLineGap, usWinAscent=o.usWinAscent, usWinDescent=o.usWinDescent, fsType=0)
fb.setupNameTable({'familyName': fam, 'styleName': 'Regular', 'copyright': base['name'].getDebugName(0) or '', 'licenseDescription': 'SIL Open Font License 1.1', 'licenseInfoURL': 'https://openfontlicense.org'})
fb.setupPost()
fb.font.flavor = 'woff2'; fb.save(out)
