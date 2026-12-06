#!/usr/bin/env python3
"""Generates the MSI installer artwork (banner + dialog) in the IslamicLib
player's visual identity: deep-navy field, gold accents, cream type, matching
the app icon (crescent arch + equalizer)."""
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

def hgradient(w, h, top, bottom):
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        c = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img

def spot(img, cx, cy, radius, color, strength):
    layer = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(layer)
    d.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=strength)
    layer = layer.filter(ImageFilter.GaussianBlur(radius / 2.2))
    gold = Image.new("RGB", img.size, color)
    img.paste(Image.blend(img, gold, 0.0), (0, 0))  # noop keeps signature simple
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
    # faint 8-pointed star grid across the field
    color = (*GOLD, alpha)
    step_x, step_y = 92, 74
    for row, y in enumerate(range(-30, h + 40, step_y)):
        offset = (step_x // 2) if row % 2 else 0
        for x in range(-30 + offset, w + 40, step_x):
            draw_star8(d, x, y, 15, 6.2, 0, color)

def load_icon(size):
    icon = Image.open(ICON).convert("RGBA").resize((size, size), Image.LANCZOS)
    return icon

def letterspace(d, xy, text, font, fill, tracking, center_w=None):
    widths = [d.textlength(ch, font=font) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    x = xy[0] - (total / 2 if center_w else 0)
    y = xy[1]
    for ch, w in zip(text, widths):
        d.text((x, y), ch, font=font, fill=fill)
        x += w + tracking
    return total

# ---------- dialog image 493 x 312 ----------
W, H = 493, 312
img = hgradient(W, H, NAVY_TOP, NAVY_BOT)
img = spot(img, W // 2, -80, 320, SPOT, 150)
d = ImageDraw.Draw(img, "RGBA")
lattice(d, W, H, 9)
draw_star8(d, W - 34, 30, 46, 19, 0, (*GOLD, 26))
draw_star8(d, 22, H - 24, 30, 12.5, 0, (*GOLD, 20))

icon = load_icon(104)
img.paste(icon, (W // 2 - 52, 16), icon)
d = ImageDraw.Draw(img, "RGBA")

f_name = ImageFont.truetype(SERIF_B, 40)
name = "IslamicLib"
w_name = d.textlength(name, font=f_name)
d.text(((W - w_name) / 2, 128), name, font=f_name, fill=CREAM)

f_caps = ImageFont.truetype(SANS_B, 12)
letterspace(d, (W / 2, 178), "P L A Y E R", f_caps, GOLD, 6, center_w=True)

# divider: line - star - line
cy = 214
d.line([(W/2 - 92, cy), (W/2 - 18, cy)], fill=(*GOLD, 160), width=1)
d.line([(W/2 + 18, cy), (W/2 + 92, cy)], fill=(*GOLD, 160), width=1)
draw_star8(d, W/2, cy, 7, 3.0, 0, GOLD)

f_tag = ImageFont.truetype(SERIF_I, 13)
tag = "Made for stillness."
w_tag = d.textlength(tag, font=f_tag)
d.text(((W - w_tag) / 2, 228), tag, font=f_tag, fill=(227, 224, 214))

f_url = ImageFont.truetype(SANS, 9)
url = "islamiclib.vercel.app"
w_url = d.textlength(url, font=f_url)
d.text(((W - w_url) / 2, 286), url, font=f_url, fill=DIM)

img.save(os.path.join(HERE, "dialog.bmp"), "BMP")

# ---------- banner image 493 x 58 ----------
BW, BH = 493, 58
img = hgradient(BW, BH, NAVY_TOP, NAVY_BOT)
img = spot(img, 60, -40, 190, SPOT, 140)
d = ImageDraw.Draw(img, "RGBA")
lattice(d, BW, BH, 7)
icon = load_icon(38)
img.paste(icon, (10, 10), icon)
d = ImageDraw.Draw(img, "RGBA")
f_name = ImageFont.truetype(SERIF_B, 21)
d.text((56, 7), "IslamicLib", font=f_name, fill=CREAM)
f_caps = ImageFont.truetype(SANS_B, 8)
letterspace(d, (57, 33), "P L A Y E R", f_caps, GOLD, 4)
d.line([(331, BH - 1), (BW - 1, BH - 1)], fill=(*GOLD, 110), width=1)
draw_star8(d, 458, 29, 12, 5.0, 0, (*GOLD, 220))
img.save(os.path.join(HERE, "banner.bmp"), "BMP")
print("written:", os.path.join(HERE, "banner.bmp"), os.path.join(HERE, "dialog.bmp"))
