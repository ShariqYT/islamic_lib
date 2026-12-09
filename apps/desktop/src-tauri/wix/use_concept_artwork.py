#!/usr/bin/env python3
"""Copy the approved preview artwork into WiX-compatible 24-bit BMPs.

Run nsis/make_installer_images.py afterwards to update the NSIS artwork.
Requires Pillow; generated BMP files are checked in for Windows builds.
"""
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
preview = here.parent.parent / 'installer-preview' / 'assets'
Image.open(preview / 'concept-msi-dialog.png').convert('RGB').save(here / 'dialog.bmp', 'BMP')

# WiX overlays its own long destination instructions on the banner. Reserve
# more room for that text than in the browser mockup; keep the artwork at the
# far right so it does not obscure native controls.
source = Image.open(preview / 'concept-msi-banner.png').convert('RGB')
banner = Image.new('RGB', source.size, source.getpixel((0, 0)))
banner.paste(source.crop((0, 56, 493, 58)), (0, 56))
banner.paste(Image.new('RGB', (75, 56), (21, 30, 53)), (418, 0))
art = source.crop((373, 0, 493, 56)).resize((75, 35), Image.Resampling.LANCZOS)
banner.paste(art, (418, 10))
banner.save(here / 'banner.bmp', 'BMP')
