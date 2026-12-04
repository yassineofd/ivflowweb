"""Generates the website's images and the subset web font.

Run from the repository root:  python website/tools/make-assets.py
Needs Pillow, fonttools and brotli (pip install pillow fonttools brotli).
Sources: assets/icon/app_icon.png and assets/fonts/Manrope.ttf (the app's own).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "website"
OUT = SITE / "assets" / "img"
OUT.mkdir(parents=True, exist_ok=True)
(SITE / "assets" / "fonts").mkdir(parents=True, exist_ok=True)

NAVY, NAVY_RAISED = (7, 20, 38), (13, 32, 56)
CYAN, SLATE = (19, 203, 239), (156, 176, 200)

# ---------------------------------------------------------------- icon ----
src = Image.open(ROOT / "assets/icon/app_icon.png").convert("RGB")
w = src.width
# The source has opaque black corners. Cut the rounded square out of it.
mask = Image.new("L", (w * 4, w * 4), 0)
inset, radius = 34, 200
ImageDraw.Draw(mask).rounded_rectangle(
    (inset * 4, (inset - 4) * 4, (w - inset) * 4, (w - inset + 4) * 4),
    radius=radius * 4, fill=255)
mask = mask.resize((w, w), Image.LANCZOS)
icon = src.copy()
icon.putalpha(mask)
icon = icon.crop(icon.getbbox())
side = max(icon.size)
square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
square.paste(icon, ((side - icon.width) // 2, (side - icon.height) // 2))
icon = square


def sized(px):
    return icon.resize((px, px), Image.LANCZOS)


sized(96).save(OUT / "icon-96.webp", quality=88, method=6)
sized(384).save(OUT / "icon-384.webp", quality=88, method=6)
sized(192).save(OUT / "icon-192.png", optimize=True)
sized(512).save(OUT / "icon-512.png", optimize=True)
sized(32).save(OUT / "favicon-32.png", optimize=True)
sized(48).save(OUT / "favicon-48.png", optimize=True)
sized(16).save(OUT / "favicon-16.png", optimize=True)
# Apple touch icons must be opaque: put the icon on the brand navy.
tile = Image.new("RGB", (180, 180), NAVY)
small = sized(156)
tile.paste(small, (12, 12), small)
tile.save(OUT / "apple-touch-icon.png", optimize=True)
sized(48).save(SITE / "assets" / "favicon.ico",
               sizes=[(16, 16), (32, 32), (48, 48)])

# ------------------------------------------------------------ font -------
font_src = ROOT / "assets/fonts/Manrope.ttf"
unicodes = list(range(0x20, 0x7F)) + [
    0xA0, 0xA9, 0xB0, 0xB7, 0xD7, 0xF7, 0x2013, 0x2014, 0x2018, 0x2019,
    0x201C, 0x201D, 0x2022, 0x2026, 0x2192, 0x2248, 0x2212, 0x2264, 0x2265,
    0x2715, 0x00E9, 0x00E8, 0x00E0, 0x00E7]
opts = subset.Options()
opts.flavor = "woff2"
opts.layout_features = ["kern", "liga", "calt", "tnum", "ss01", "case"]
opts.notdef_outline = True
f = subset.load_font(str(font_src), opts)
s = subset.Subsetter(opts)
s.populate(unicodes=unicodes)
s.subset(f)
subset.save_font(f, str(SITE / "assets/fonts/manrope-latin.woff2"), opts)

# ----------------------------------------------------------- og images ---
def manrope(size, weight):
    font = ImageFont.truetype(str(font_src), size)
    try:
        font.set_variation_by_axes([weight])
    except Exception:
        pass
    return font


def background(width, height):
    img = Image.new("RGB", (width, height), NAVY)
    glow = Image.new("RGB", (width, height), NAVY)
    d = ImageDraw.Draw(glow)
    d.ellipse((width * 0.55, -height * 0.35, width * 1.25, height * 0.85),
              fill=(10, 70, 100))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img = Image.blend(img, glow, 0.9)
    return img


def og(name, headline_lines, sub):
    img = background(1200, 630)
    d = ImageDraw.Draw(img)
    img.paste(sized(300), (810, 165), sized(300))
    d.text((72, 78), "IV Flow", font=manrope(34, 800), fill=CYAN)
    y = 170
    for line in headline_lines:
        d.text((72, y), line, font=manrope(64, 800), fill=(255, 255, 255))
        y += 80
    d.text((72, y + 24), sub, font=manrope(28, 500), fill=SLATE)
    d.text((72, 548), "Calculation aid and educational simulation. "
           "Not a medical device.", font=manrope(21, 500), fill=SLATE)
    d.rectangle((0, 622, 1200, 630), fill=CYAN)
    img.save(OUT / name, optimize=True)


og("og-home.png", ["Calculate IV drip", "rates with", "confidence"],
   "ml/hour, drops/minute and drop interval")
og("og-calculator.png", ["IV Drip Rate", "Calculator"],
   "Free, private, and calculated in your browser")
og("og-guide.png", ["IV Drip Rate", "Guide"],
   "Formulas, drop factors and worked examples")
print("assets written to", OUT)
