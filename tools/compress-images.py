#!/usr/bin/env python3
"""Compress photos for the website.

Drop full-size phone photos into tools/incoming/, then run:

    pip install pillow
    python3 tools/compress-images.py

For each photo it writes compressed JPEG + WebP derivatives into
assets/img/ at a few widths (400/800/1200/1600, skipping any wider than
the original), named <photo-name>-<width>.jpg / .webp — the same
convention already used by index.html's <picture> tags. Originals in
tools/incoming/ are left untouched, so it's safe to re-run.

Run with --selftest to verify the compression logic without touching
real files.
"""

import os
import sys

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "tools", "incoming")
OUT = os.path.join(ROOT, "assets", "img")
WIDTHS = [400, 800, 1200, 1600]
EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def compress(path, name, out_dir):
    img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    written = 0
    for width in WIDTHS:
        if width > img.width:
            continue
        height = round(img.height * width / img.width)
        resized = img.resize((width, height), Image.LANCZOS)
        for ext, opts in (("webp", dict(quality=76, method=6)),
                          ("jpg", dict(quality=78, optimize=True, progressive=True))):
            out_path = os.path.join(out_dir, f"{name}-{width}.{ext}")
            resized.save(out_path, **opts)
            written += os.path.getsize(out_path)
    return written


def main():
    if not os.path.isdir(SRC):
        os.makedirs(SRC, exist_ok=True)
        print(f"Drop photos into {SRC} and run this again.")
        return

    photos = [f for f in sorted(os.listdir(SRC))
              if os.path.splitext(f)[1].lower() in EXTS]
    if not photos:
        print(f"No photos found in {SRC}")
        return

    os.makedirs(OUT, exist_ok=True)
    total = 0
    for filename in photos:
        name = os.path.splitext(filename)[0]
        total += compress(os.path.join(SRC, filename), name, OUT)
        print(f"{filename} -> {name}-<width>.{{jpg,webp}}")

    print(f"\n{total / 1024 / 1024:.2f} MB written to assets/img/")


def _selftest():
    import shutil
    import tempfile

    tmp = tempfile.mkdtemp()
    try:
        src = os.path.join(tmp, "test.jpg")
        Image.new("RGB", (2000, 1500), (120, 60, 30)).save(src, quality=95)
        out_dir = os.path.join(tmp, "out")
        os.makedirs(out_dir)

        written = compress(src, "test", out_dir)
        assert written > 0

        for width in WIDTHS:
            for ext in ("jpg", "webp"):
                p = os.path.join(out_dir, f"test-{width}.{ext}")
                assert os.path.exists(p), f"missing {p}"

        assert os.path.getsize(src) > os.path.getsize(os.path.join(out_dir, "test-1600.jpg")), \
            "compressed output should be smaller than the source"

        print("selftest OK")
    finally:
        shutil.rmtree(tmp)


if __name__ == "__main__":
    if "--selftest" in sys.argv:
        _selftest()
    else:
        main()
