"""Tiles captured frames into a filmstrip and reports how much changed between neighbours.
Usage: python3 -I sheet.py <dir> <prefix> <x0> <y0> <x1> <y1> <zoom> <out>  (box as fractions of the frame)"""
import sys, glob, os
from PIL import Image, ImageChops, ImageDraw

d, prefix, x0, y0, x1, y1, zoom, out = sys.argv[1:9]
x0, y0, x1, y1, zoom = float(x0), float(y0), float(x1), float(y1), float(zoom)
paths = sorted(glob.glob(os.path.join(d, f'{prefix}-[0-9][0-9].png')))
frames = []
for p in paths:
    im = Image.open(p).convert('RGB')
    w, h = im.size
    crop = im.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))
    frames.append(crop.resize((int(crop.width * zoom), int(crop.height * zoom)), Image.NEAREST))
fw, fh = frames[0].size
cols = min(len(frames), 7)
rows = (len(frames) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (fw + 6), rows * (fh + 18)), (40, 40, 48))
draw = ImageDraw.Draw(sheet)
for i, f in enumerate(frames):
    x, y = (i % cols) * (fw + 6), (i // cols) * (fh + 18)
    sheet.paste(f, (x, y + 16))
    draw.text((x + 2, y + 2), f'{prefix} #{i}', fill=(220, 220, 200))
sheet.save(out)
raw = [Image.open(p).convert('RGB') for p in paths]
diffs = []
for a, b in zip(raw, raw[1:]):
    bbox = ImageChops.difference(a, b).getbbox()
    px = sum(1 for v in ImageChops.difference(a, b).convert('L').getdata() if v > 8)
    diffs.append((px, bbox))
print(prefix, 'changed px between neighbours:', [p for p, _ in diffs])
