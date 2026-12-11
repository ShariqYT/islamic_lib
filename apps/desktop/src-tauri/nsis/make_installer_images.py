#!/usr/bin/env python3
"""Derive NSIS 24-bit BMP artwork from the existing branded MSI artwork.

Run after wix/make_installer_images.py; Pillow is needed only to regenerate
assets, not to build the installer. Keep NSIS text in its standard white area.
"""
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
wix = here.parent / "wix"
Image.open(wix / "dialog.bmp").convert("RGB").crop((0, 0, 165, 312)).resize((164, 314), Image.Resampling.LANCZOS).save(here / "sidebar.bmp", "BMP")
Image.open(wix / "banner.bmp").convert("RGB").crop((332, 0, 493, 58)).resize((150, 57), Image.Resampling.LANCZOS).save(here / "header.bmp", "BMP")
