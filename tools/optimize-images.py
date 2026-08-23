#!/usr/bin/env python3
"""Regenerate the responsive image derivatives in assets/img/.

The photos in images/ are raw phone captures (~4128x3096, ~3MB each) and most
carry EXIF orientation 6. Browsers honour that tag for <img> but NOT for CSS
background-image, which is why the same photo used to appear upright in the
hero and rotated in the before/after slider. This script bakes the rotation in,
crops to the aspect ratio each layout slot actually uses, and writes a small
ladder of widths as WebP (primary) plus JPEG (fallback for older WebKit).

Run after adding or swapping a photo:

    pip install pillow
    python3 tools/optimize-images.py

Then update the matching <picture> block in index.html if the widths changed.
"""

import os
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "img")

# output name -> (source path, target aspect ratio W/H, widths to emit)
JOBS = {
    "hero":           ("images/HOME/20200221_201831.jpg",                       4 / 3, [640, 960, 1280, 1600]),
    "project-bank":   ("images/BANKS/NationalBankKalamata/20171222_124615.jpg",  1.25,  [400, 600, 900, 1200]),
    "project-villa":  ("images/OvalVilla/20170328_132643.jpg",                   1.25,  [400, 600, 900, 1200]),
    "project-office": ("images/GermanDoc/20170321_084236.jpg",                   1.25,  [400, 600, 900, 1200]),
    "project-koroni": ("images/RANDOMS/koroni.jpg",                              1.25,  [400, 600, 900, 1200]),
    "compare-before": ("images/HOME/20190623_095841.jpg",                        4 / 3, [640, 960, 1280]),
    "compare-after":  ("images/HOME/20200221_201831.jpg",                        4 / 3, [640, 960, 1280]),
}

# Crop slightly above centre: these are interiors, and the ceiling work is the
# part worth keeping when a tall frame is cut down to a wide one.
CENTERING = (0.5, 0.42)


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    total = 0

    for name, (rel, ratio, widths) in JOBS.items():
        src = os.path.join(ROOT, rel)
        img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        img = ImageOps.fit(img, (img.width, round(img.width / ratio)),
                           Image.LANCZOS, centering=CENTERING)

        for width in widths:
            height = round(img.height * width / img.width)
            resized = img.resize((width, height), Image.LANCZOS)
            for ext, opts in (("webp", dict(quality=76, method=6)),
                              ("jpg", dict(quality=78, optimize=True, progressive=True))):
                path = os.path.join(OUT, f"{name}-{width}.{ext}")
                resized.save(path, **opts)
                total += os.path.getsize(path)

        print(f"{name:16} {img.width}x{img.height} -> {widths}")

    print(f"\n{total / 1024 / 1024:.2f} MB of derivatives written to assets/img/")


if __name__ == "__main__":
    main()
