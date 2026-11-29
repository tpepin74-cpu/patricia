"""Build Lustre Atelier: a precise brush-inflected derivative of Manrope Medium.

The original OFL font remains untouched. Native outlines, not a bitmap texture,
keep the signature crisp. COLRv0 paints only the two small pigment marks; the
letter strokes use the foreground colour, so the film's light/dark ink survives.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.svgLib.path import parse_path
from fontTools.colorLib.builder import buildCOLR, buildCPAL
import json

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / 'dist/assets/fonts'
font = TTFont(FONTS / 'font-7.woff', recalcTimestamp=False)

# Font coordinates: 2,000 units/em. Straight stems and open counters retain the
# geometric sans rhythm. Only selected stroke endings receive a brush gesture.
PATHS = {
    'P': 'M140 18V1440H709Q730 1440 759 1438.5Q788 1437 815 1432Q932 1414 1011.5 1352Q1091 1290 1131 1195.5Q1171 1101 1171 986Q1171 872 1130.5 777.5Q1090 683 1010.5 620.5Q931 558 815 540Q788 536 759 534Q730 532 709 532H318V12L299 3L283 51L272 7L252 25L235 0Z M318 701H703Q749 701 793 712Q862 728 905.5 770Q949 812 970 869Q991 926 989 986Q985 1048 963 1105Q941 1163 901 1205Q857 1249 790 1263Q746 1271 701 1271H318Z',
    'L': 'M160 16V1440L338 1424V177Q590 172 777 165L1006 153L975 134L1008 119L967 106L998 87L960 71L989 48L972 28L1006 12L1006 0H320Z',
    't': 'M743 0Q647 -19 553.5 -15.5Q460 -12 387 22.5Q314 57 276 130Q244 194 241.5 259.5Q239 325 239 408V1358L258 1376L274 1343L289 1380L309 1353L328 1388L417 1366V416Q417 350 418.5 303Q420 256 439 222Q475 158 553.5 147Q632 136 743 153Z M20 943L20 1080H743L729 1048L744 1023L718 1006L742 980L724 950L743 933H20Z',
    'r': 'M140 0V1080L299 1066V819L273 853Q292 903 322.5 945Q353 987 391 1014Q433 1048 486 1066Q539 1084 594 1087.5Q649 1091 697 1080L682 1033L692 1008L677 979L687 948L673 917Q622 928 574 921Q507 914 450 872Q398 835 369.5 782Q341 729 330 667.5Q319 606 319 542V0Z',
    'i.body': 'M165 13L160 1080L335 1062L338 22L314 6L298 42L284 4L263 22L249 0L230 28L214 6Z',
    # A compact flat-brush dab, slightly turned. The narrow separations are
    # deliberate bristle endings, not arbitrary distressing or a rough filter.
    'i.dab': 'M148 1291Q137 1309 144 1335L176 1464Q217 1471 263 1454L355 1423L342 1394L350 1376L330 1368L338 1345L316 1340L322 1319L303 1318L301 1297L280 1302L268 1279Q202 1275 148 1291Z',
}

def glyph(path):
    pen = TTGlyphPen(None)
    parse_path(path, Cu2QuPen(pen, max_err=0.5))
    return pen.glyph()

for name in ('P', 'L', 't', 'r'):
    font['glyf'][name] = glyph(PATHS[name])
font['glyf']['i'] = glyph(PATHS['i.body'] + ' ' + PATHS['i.dab'])

# Layer glyphs have no cmap entry: the text remains the ordinary letter i.
order = font.getGlyphOrder()
for name in ('i.body', 'i.dab'):
    font['glyf'][name] = glyph(PATHS[name])
    font['hmtx'][name] = font['hmtx']['i']
    if name not in order:
        order.append(name)
font.setGlyphOrder(order)
font['COLR'] = buildCOLR({'i': [('i.body', 0xFFFF), ('i.dab', 0)]}, version=0, glyphMap=font.getReverseGlyphMap())

def rgba(hex_color):
    return tuple(int(hex_color[i:i+2], 16)/255 for i in (1, 3, 5)) + (1.0,)

# Pale pigments on the film, deeper pigments during the white-gallery shot.
palette_hex = ['#D8BC78', '#CA8E9A', '#8A642F', '#943D55']
font['CPAL'] = buildCPAL([[rgba(color)] for color in palette_hex])
license_text = (FONTS / 'lustre-atelier/OFL.txt').read_text()
names = font['name']
for name_id, value in {
    1: 'Lustre Atelier',
    2: 'Medium',
    3: 'LustreAtelier-Medium-1.000',
    4: 'Lustre Atelier Medium',
    5: 'Version 1.000; Patricia Lustre hero lettering',
    6: 'LustreAtelier-Medium',
    16: 'Lustre Atelier',
    17: 'Medium',
    13: 'Based on Manrope Medium, Copyright 2019 The Manrope Project Authors. Modified brush terminals and pigment dabs for the Patricia Lustre gallery.\n\n' + license_text,
    14: 'https://openfontlicense.org',
}.items():
    names.removeNames(nameID=name_id)
    names.setName(value, name_id, 3, 1, 0x409)
    names.setName(value, name_id, 1, 0, 0)
font['head'].fontRevision = 1.0
font['OS/2'].usWeightClass = 500
font['hhea'].numberOfHMetrics = len(order)

out = FONTS / 'lustre-atelier'
out.mkdir(exist_ok=True)
font.flavor = None
font.save(out / 'LustreAtelier-Medium.ttf')
font.flavor = 'woff'
font.save(out / 'lustre-atelier-medium.woff')

manifest = {
    'family': 'Lustre Atelier', 'base_family': 'Manrope Medium',
    'base_file': 'dist/assets/fonts/font-7.woff', 'weight': 500,
    'license': 'SIL Open Font License 1.1',
    'source_license': 'https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt',
    'modified_glyphs': ['P', 'L', 't', 'r', 'i'],
    'palette': palette_hex, 'color_format': 'COLRv0 / CPAL',
    'foreground_color': 'inherited from CSS, palette index 0xFFFF',
    'glyph_count': len(order), 'scope': 'Homepage hero artist name only',
    'woff_bytes': (out / 'lustre-atelier-medium.woff').stat().st_size,
}
(ROOT / 'research/lustre-atelier-font.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n')
print(f'Lustre Atelier ready: {manifest["woff_bytes"]:,} bytes, {len(order)} glyphs; 5 letter designs customized.')
