from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1] / "public" / "icons" / "xp"


def font(size: int) -> ImageFont.ImageFont:
    for name in ("tahomabd.ttf", "arialbd.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def save(name: str, painter) -> None:
    img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    painter(img)
    dest = ROOT / name
    img.save(dest)
    print(dest)


def button_base(img: Image.Image, top, bot, edge) -> ImageDraw.ImageDraw:
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((1, 1, 30, 30), radius=3, fill=(255, 255, 255, 255))
    draw.rounded_rectangle((2, 2, 29, 29), radius=2, fill=edge)
    for y in range(3, 29):
        t = (y - 3) / 25
        color = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
        draw.line((3, y, 28, y), fill=color)
    draw.line((4, 3, 27, 3), fill=(255, 255, 255, 90))
    return draw


def go(img: Image.Image) -> None:
    draw = button_base(img, (92, 176, 78), (18, 122, 28), (22, 108, 32, 255))
    draw.rectangle((7, 14, 17, 18), fill=(255, 255, 255, 255))
    draw.polygon([(16, 9), (25, 16), (16, 23)], fill=(255, 255, 255, 255))


def help_icon(img: Image.Image) -> None:
    draw = button_base(img, (92, 156, 246), (28, 86, 214), (24, 72, 186, 255))
    face = font(18)
    bbox = draw.textbbox((0, 0), "?", font=face)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((32 - tw) / 2 - bbox[0], (32 - th) / 2 - bbox[1] - 1), "?", fill=(255, 255, 255, 255), font=face)


def power(img: Image.Image) -> None:
    draw = button_base(img, (232, 112, 72), (196, 52, 28), (168, 42, 22, 255))
    draw.ellipse((7, 7, 24, 24), outline=(255, 255, 255, 255), width=2)
    draw.rectangle((15, 9, 16, 18), fill=(255, 255, 255, 255))


if __name__ == "__main__":
    save("welcome-go.png", go)
    save("welcome-help.png", help_icon)
    save("welcome-power.png", power)
