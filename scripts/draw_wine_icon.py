from pathlib import Path

from PIL import Image, ImageDraw

dest = Path(__file__).resolve().parents[1] / "public" / "icons" / "xp" / "wine.png"
img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
draw = ImageDraw.Draw(img)
draw.rectangle((4, 3, 27, 28), fill=(236, 233, 216, 255), outline=(80, 80, 80, 255))
draw.rectangle((4, 3, 27, 10), fill=(12, 78, 168, 255))
draw.rectangle((8, 14, 23, 24), fill=(255, 255, 255, 255), outline=(40, 40, 40, 255))
draw.polygon([(11, 16), (11, 22), (20, 19)], fill=(12, 78, 168, 255))
img.save(dest)
print(dest)
