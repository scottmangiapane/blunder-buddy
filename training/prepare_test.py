"""Resizes the test photos, as the app does, to img/01.jpg, 02.jpg and so on, in name order: python prepare_test.py <folder>"""
import glob
import os
import sys
from PIL import Image, ImageOps

os.makedirs('img', exist_ok=True)
photos = sorted(p for p in glob.glob(sys.argv[1] + '/*') if not os.path.basename(p).startswith('.'))
for i, path in enumerate(photos, 1):
    photo = ImageOps.exif_transpose(Image.open(path)).convert('RGB')
    photo = ImageOps.contain(photo, (900, 900), Image.Resampling.LANCZOS)
    photo.save(f'img/{i:02}.jpg', quality=95)
