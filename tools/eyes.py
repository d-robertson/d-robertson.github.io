"""Cuts the hero picture, img/eyes.webp, out of the original headshot: the glasses, the eyes, nothing else.

The photo is in this repository's history:
  git show 7bd70d3:img/Derek-Robertson/20160602_Derek_Robertson_02022_BW.jpg > photo.jpg
  python tools/eyes.py photo.jpg && python tools/art.py
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

# In the photo's own pixels: the front of the frames, then the two pupils.
BOX, LEFT, RIGHT = (953, 440, 1571, 664), (1136, 546), (1392, 530)
# In the leveled and enlarged picture: the outline of the frames, then the part to keep.
W = 1600
OUTLINE = [(312, 290), (330, 280), (400, 274), (480, 272), (560, 277), (640, 287), (700, 299), (724, 317), (745, 337), (780, 348),
           (820, 350), (855, 342), (880, 325), (905, 308), (950, 297), (1020, 290), (1100, 286), (1180, 287), (1250, 291), (1301, 299),
           (1306, 320), (1306, 365), (1299, 396), (1281, 406), (1269, 436), (1251, 490), (1231, 540), (1201, 580), (1161, 609),
           (1110, 626), (1050, 631), (990, 625), (944, 606), (909, 571), (884, 520), (864, 465), (849, 425), (829, 407), (800, 402),
           (776, 410), (764, 440), (746, 500), (716, 555), (681, 591), (636, 613), (580, 622), (510, 619), (454, 601), (409, 566),
           (379, 510), (359, 450), (344, 411), (320, 379), (312, 366)]
KEEP = (240, 150, 1376, 746)


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


photo = np.asarray(Image.open(sys.argv[1]).convert('L'))
x0, y0, x1, y1 = BOX
center = ((x0 + x1) / 2, (y0 + y1) / 2)

# Turn the photo until the eyes are level, and enlarge it around the glasses.
width = (x1 - x0) * 1.62
zoom = W / width
H = int(round(width * .56 * zoom))
turn = cv2.getRotationMatrix2D(center, np.degrees(np.arctan2(RIGHT[1] - LEFT[1], RIGHT[0] - LEFT[0])), zoom)
turn[0, 2] += W / 2 - center[0]
turn[1, 2] += H / 2 - center[1]
gray = cv2.warpAffine(photo, turn, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) / 255

# Put back the edge that enlarging softened, then push skin toward white so the ink has something to leave out.
gray = np.clip(gray + 1.1 * (gray - cv2.GaussianBlur(gray, (0, 0), 5)), 0, 1)
local = cv2.createCLAHE(clipLimit=2.4, tileGridSize=(8, 5)).apply((gray * 255).astype('uint8')).astype(np.float32) / 255
tone = np.clip((.5 * gray + .5 * local - .12) / .62, 0, 1) ** .8

# A clean cut around the frames. Only the brows and the bridge of the nose are allowed to fade past them.
inside = np.zeros((H, W), np.uint8)
cv2.fillPoly(inside, [np.array(OUTLINE, np.int32)], 255, cv2.LINE_AA)
away = cv2.distanceTransform((inside < 128).astype(np.uint8), cv2.DIST_L2, 5)
middle = 1 - ramp(150, 230, np.abs(np.arange(W, dtype=np.float32) - 805))
tone = 1 - (1 - tone) * np.maximum(1 - ramp(1, 9, away), (1 - ramp(0, 95, away)) * middle * .9)

left, top, right, bottom = KEEP
out = Path(__file__).resolve().parent.parent / 'img' / 'eyes.webp'
Image.fromarray((tone[top:bottom, left:right] * 255).astype('uint8')).convert('RGB').save(out, quality=78, method=6)
print(out.name, out.stat().st_size)
