from pathlib import Path

from PIL import Image, ImageDraw

dest = Path(__file__).resolve().parents[1] / "public" / "icons" / "xp" / "live-browser.png"
img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
draw = ImageDraw.Draw(img)
draw.ellipse((2, 2, 29, 29), fill=(28, 92, 168, 255), outline=(16, 52, 104, 255))
draw.ellipse((8, 4, 24, 28), outline=(186, 220, 255, 255))
draw.arc((4, 10, 28, 22), 0, 360, fill=(186, 220, 255, 255))
draw.line((16, 4, 16, 28), fill=(186, 220, 255, 255))
draw.rectangle((18, 18, 30, 29), fill=(244, 244, 240, 255), outline=(40, 40, 40, 255))
draw.rectangle((18, 18, 30, 21), fill=(46, 122, 64, 255))
draw.rectangle((20, 23, 28, 27), fill=(255, 255, 255, 255), outline=(90, 90, 90, 255))
img.save(dest)
print(dest)
