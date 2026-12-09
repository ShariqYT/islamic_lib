#!/usr/bin/env python3
"""Copy the approved preview artwork into WiX-compatible 24-bit BMPs.

Run nsis/make_installer_images.py afterwards to update the NSIS artwork.
Requires Pillow; generated BMP files are checked in for Windows builds.
"""
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
preview = here.parent.parent / 'installer-preview' / 'assets'
for name in ('dialog', 'banner'):
    Image.open(preview / f'concept-msi-{name}.png').convert('RGB').save(here / f'{name}.bmp', 'BMP')
