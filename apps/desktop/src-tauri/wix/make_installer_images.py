#!/usr/bin/env python3
"""Generates the MSI (WiX WixUI_InstallDir) artwork in the IslamicLib identity.

WiX draws the wizard's text (black, on light background) on top of these
bitmaps, so the layout MUST follow the stock geometry:

  banner.bmp 493x58   — page banner of the inner dialogs.
                        Left ~332 px: WHITE/light — WiX paints the page title
                        ("Destination Folder", "Ready to Install", …) and its
                        description there. Right ~161 px: brand art.
  dialog.bmp 493x312  — full dialog background of the welcome/summary/… pages.
                        Left 165 px: brand column. The rest: WHITE/light —
                        WiX paints the body copy there.

Deviating from this (e.g. full-bleed dark art) is why the previous build
rendered black-on-navy, overlapping the logo.
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, os

HERE = os.path.dirname(os.path.abspath(__file__))
ICON = os.path.join(HERE, "..", "icons", "icon.png")
SERIF_B = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SERIF_I = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

NAVY_TOP = (30, 38, 76)     # #1e264c
NAVY_BOT = (13, 17, 40)     # #0d1128
SPOT = (44, 53, 98)         # radial lift
GOLD_HI = (240, 212, 136)   # #f0d488
GOLD = (217, 178, 95)       # #d9b25f
GOLD_LO = (169, 127, 58)    # #a97f3a
CREAM = (246, 241, 228)     # #f6f1e4
MUTED = (169, 176, 216)     # #a9b0d8
DIM = (124, 133, 179)       # #7c85b3
IVORY = (252, 252, 250)     # light panel
HAIRLINE = (224, 222, 214)

def hgradient(w, h, top, bottom):
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        c = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img

def vgradient(w, h, top, bottom):
    return hgradient(w, h, top, bottom)

def spot(img, cx, cy, radius, color, strength):
    layer = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(layer)
    d.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=strength)
    layer = layer.filter(ImageFilter.GaussianBlur(radius / 2.2))
    gold = Image.new("RGB", img.size, color)
    img.paste(gold, (0, 0), layer)
    return img

def star8_points(cx, cy, outer, inner, rotation=0.0):
    pts = []
    for i in range(16):
        r = outer if i % 2 == 0 else inner
        a = math.radians(rotation + i * 22.5 - 90)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def draw_star8(d, cx, cy, outer, inner, rotation, fill):
    d.polygon(star8_points(cx, cy, outer, inner, rotation), fill=fill)

def lattice(d, w, h, alpha):
    color = (*GOLD, alpha)
    step_x, step_y = 58, 48
    for row, y in enumerate(range(-20, h + 30, step_y)):
        offset = (step_x // 2) if row % 2 else 0
        for x in range(-20 + offset, w + 30, step_x):
            draw_star8(d, x, y, 9, 3.8, 0, color)

def letterspace(d, xy, text, font, fill, tracking, center_w=None, center_cx=None):
    widths = [d.textlength(ch, font=font) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    if center_cx is not None:
        x = center_cx - total / 2
    elif center_w:
        x = xy[0] - total / 2
    else:
        x = xy[0]
    y = xy[1]
    for ch, w in zip(text, widths):
        d.text((x, y), ch, font=font, fill=fill)
        x += w + tracking
    return total

def load_icon(size):
    return Image.open(ICON).convert("RGBA").resize((size, size), Image.LANCZOS)

# ============ banner.bmp — 493x58 ============
BW, BH = 493, 58
TEXT_W = 332                       # reserved for WiX's title/description
img = Image.new("RGB", (BW, BH), IVORY)
# right brand block
right = hgradient(BW - TEXT_W, BH, NAVY_TOP, NAVY_BOT)
right = spot(right, (BW - TEXT_W) // 2, -30, 120, SPOT, 130)
d = ImageDraw.Draw(right, "RGBA")
lattice(d, BW - TEXT_W, BH, 8)
icon = load_icon(34)
right.paste(icon, ((BW - TEXT_W) // 2 - 17, 5), icon)
d = ImageDraw.Draw(right, "RGBA")
f_caps = ImageFont.truetype(SANS_B, 6)
letterspace(d, (0, 42), "ISLAMICLIB", f_caps, (*GOLD, 230), 2.2, center_cx=(BW - TEXT_W) / 2)
img.paste(right, (TEXT_W, 0))
# hairline dividers
d = ImageDraw.Draw(img)
d.line([(TEXT_W, 0), (TEXT_W, BH - 1)], fill=HAIRLINE, width=1)
d.line([(0, BH - 1), (BW - 1, BH - 1)], fill=GOLD_LO, width=1)
img.save(os.path.join(HERE, "banner.bmp"), "BMP")

# ============ dialog.bmp — 493x312 ============
DW, DH = 493, 312
LEFT = 165                          # brand column; WiX text goes right of it
img = Image.new("RGB", (DW, DH), IVORY)
col = hgradient(LEFT, DH, NAVY_TOP, NAVY_BOT)
col = spot(col, LEFT // 2, -70, 200, SPOT, 150)
d = ImageDraw.Draw(col, "RGBA")
lattice(d, LEFT, DH, 9)
draw_star8(d, LEFT - 16, 24, 20, 8, 0, (*GOLD, 40))
draw_star8(d, 16, DH - 22, 15, 6, 0, (*GOLD, 34))
icon = load_icon(64)
col.paste(icon, (LEFT // 2 - 32, 38), icon)
d = ImageDraw.Draw(col, "RGBA")
f_name = ImageFont.truetype(SERIF_B, 21)
name = "IslamicLib"
letterspace(d, (0, 116), name, f_name, CREAM, 0.4, center_cx=LEFT / 2)
f_caps = ImageFont.truetype(SANS_B, 8)
letterspace(d, (0, 144), "P L A Y E R", f_caps, GOLD, 3.0, center_cx=LEFT / 2)
# divider: line - star - line
cy = 178
d.line([(LEFT/2 - 46, cy), (LEFT/2 - 9, cy)], fill=(*GOLD, 170), width=1)
d.line([(LEFT/2 + 9, cy), (LEFT/2 + 46, cy)], fill=(*GOLD, 170), width=1)
draw_star8(d, LEFT/2, cy, 4.5, 1.9, 0, GOLD)
f_tag = ImageFont.truetype(SERIF_I, 8.5)
tag = "Made for stillness."
letterspace(d, (0, 194), tag, f_tag, (227, 224, 214), 0.2, center_cx=LEFT / 2)
f_url = ImageFont.truetype(SANS, 6.5)
url = "islamiclib.vercel.app"
letterspace(d, (0, DH - 22), url, f_url, DIM, 0.2, center_cx=LEFT / 2)
img.paste(col, (0, 0))
d = ImageDraw.Draw(img)
d.line([(LEFT, 0), (LEFT, DH - 1)], fill=GOLD_LO, width=1)
img.save(os.path.join(HERE, "dialog.bmp"), "BMP")

print("written:", os.path.join(HERE, "banner.bmp"), os.path.join(HERE, "dialog.bmp"))
