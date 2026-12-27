from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "public" / "icons" / "xp"


def save(name: str, painter) -> None:
    img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    painter(ImageDraw.Draw(img))
    dest = ROOT / name
    img.save(dest)
    print(dest)


def standby(draw: ImageDraw.ImageDraw) -> None:
    draw.ellipse((2, 2, 30, 30), fill=(46, 92, 184, 255), outline=(20, 48, 120, 255))
    draw.ellipse((8, 7, 24, 25), fill=(232, 196, 64, 255))
    draw.ellipse((13, 6, 27, 22), fill=(46, 92, 184, 255))


def restart(draw: ImageDraw.ImageDraw) -> None:
    draw.ellipse((2, 2, 30, 30), fill=(46, 140, 64, 255), outline=(20, 80, 36, 255))
    draw.arc((8, 8, 24, 24), start=40, end=320, fill=(255, 255, 255, 255), width=3)
    draw.polygon([(22, 7), (27, 13), (18, 13)], fill=(255, 255, 255, 255))


if __name__ == "__main__":
    save("welcome-standby.png", standby)
    save("welcome-restart.png", restart)
