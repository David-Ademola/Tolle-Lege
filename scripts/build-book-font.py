"""Build assets/fonts/BookCaslon.ttf.

Caslon Antique only covers basic ASCII. Android falls back per glyph to the
system sans-serif, which looks wrong next to it, so this script copies every
glyph Caslon Antique lacks (curly quotes, dashes, section sign, accents, ...)
from Libre Caslon Text into a single merged font.

Usage (needs fonttools):
    python3 scripts/build-book-font.py
"""

from pathlib import Path

from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem

ROOT = Path(__file__).resolve().parent.parent
ANTIQUE = ROOT / "assets/fonts/src/caslon-antique-normal.ttf"
LIBRE = ROOT / "node_modules/@expo-google-fonts/libre-caslon-text/400Regular/LibreCaslonText_400Regular.ttf"
OUT = ROOT / "assets/fonts/BookCaslon.ttf"
TMP = ROOT / "node_modules/.cache/book-font"

FAMILY = "Book Caslon"
# Libre Caslon is drawn larger than Caslon Antique; shrink borrowed glyphs so
# their x-height sits closer to the Antique text around them.
LIBRE_SCALE = 0.86


def strip_layout(font: TTFont) -> None:
    for tag in ("GSUB", "GPOS", "GDEF", "kern", "DSIG", "fpgm", "prep", "cvt ", "gasp", "hdmx", "LTSH", "VDMX"):
        if tag in font:
            del font[tag]


def main() -> None:
    TMP.mkdir(parents=True, exist_ok=True)
    antique = TTFont(ANTIQUE)
    have = set(antique.getBestCmap())

    libre = TTFont(LIBRE)
    missing = sorted(set(libre.getBestCmap()) - have)

    opts = subset.Options()
    opts.layout_features = []
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.hinting = False
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=missing)
    sub.subset(libre)

    upm = antique["head"].unitsPerEm
    scale_upem(libre, round(upm * LIBRE_SCALE))
    libre["head"].unitsPerEm = upm
    strip_layout(libre)
    strip_layout(antique)

    a_path, l_path = TMP / "a.ttf", TMP / "l.ttf"
    antique.save(a_path)
    libre.save(l_path)

    merged = Merger().merge([str(a_path), str(l_path)])
    name = merged["name"]
    for rec in list(name.names):
        if rec.nameID in (1, 4, 16):
            rec.string = FAMILY
        elif rec.nameID == 6:
            rec.string = FAMILY.replace(" ", "") + "-Regular"
        elif rec.nameID == 3:
            rec.string = f"{FAMILY}; merged from Caslon Antique and Libre Caslon Text"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    merged.save(OUT)
    print(f"{OUT.relative_to(ROOT)}: {len(have)} Antique + {len(missing)} Libre Caslon codepoints")


if __name__ == "__main__":
    main()
