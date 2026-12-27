from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "public" / "icons" / "xp"


def card(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], fill: tuple[int, int, int, int], pip: str) -> None:
    draw.rounded_rectangle(box, radius=2, fill=fill, outline=(30, 30, 30, 255))
    x0, y0, x1, y1 = box
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    if pip == "h":
        draw.polygon([(cx, cy + 5), (cx - 5, cy - 1), (cx - 2, cy - 4), (cx, cy - 2), (cx + 2, cy - 4), (cx + 5, cy - 1)], fill=(196, 18, 18, 255))
    elif pip == "s":
        draw.polygon([(cx, cy - 5), (cx - 5, cy + 1), (cx + 5, cy + 1)], fill=(20, 20, 20, 255))
        draw.rectangle((cx - 1, cy + 1, cx + 1, cy + 5), fill=(20, 20, 20, 255))
    elif pip == "d":
        draw.polygon([(cx, cy - 5), (cx + 4, cy), (cx, cy + 5), (cx - 4, cy)], fill=(196, 18, 18, 255))
    else:
        draw.ellipse((cx - 3, cy - 4, cx + 3, cy + 2), fill=(20, 20, 20, 255))
        draw.polygon([(cx, cy + 1), (cx - 4, cy + 5), (cx + 4, cy + 5)], fill=(20, 20, 20, 255))


def save(name: str, painter) -> None:
    img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    painter(ImageDraw.Draw(img), img)
    dest = ROOT / name
    img.save(dest)
    print(dest)


def freecell(draw: ImageDraw.ImageDraw, _img: Image.Image) -> None:
    card(draw, (3, 8, 16, 28), (255, 255, 255, 255), "s")
    card(draw, (14, 4, 28, 24), (255, 255, 255, 255), "h")
    draw.rectangle((4, 2, 10, 7), fill=(0, 128, 0, 255), outline=(0, 70, 0, 255))
    draw.rectangle((12, 2, 18, 7), fill=(0, 128, 0, 255), outline=(0, 70, 0, 255))


def hearts(draw: ImageDraw.ImageDraw, _img: Image.Image) -> None:
    card(draw, (2, 6, 15, 26), (255, 255, 255, 255), "h")
    card(draw, (10, 3, 23, 23), (255, 255, 255, 255), "h")
    card(draw, (17, 8, 30, 28), (255, 255, 255, 255), "s")


def spider(draw: ImageDraw.ImageDraw, _img: Image.Image) -> None:
    card(draw, (2, 10, 13, 28), (20, 50, 110, 255), "s")
    card(draw, (9, 6, 20, 24), (255, 255, 255, 255), "s")
    card(draw, (16, 3, 28, 21), (255, 255, 255, 255), "s")
    draw.ellipse((20, 22, 30, 30), fill=(30, 30, 30, 255))
    draw.line((18, 24, 14, 20), fill=(30, 30, 30, 255), width=1)
    draw.line((22, 22, 20, 18), fill=(30, 30, 30, 255), width=1)
    draw.line((28, 22, 30, 18), fill=(30, 30, 30, 255), width=1)
    draw.line((30, 26, 31, 22), fill=(30, 30, 30, 255), width=1)


def pinball(draw: ImageDraw.ImageDraw, _img: Image.Image) -> None:
    draw.rounded_rectangle((4, 2, 28, 30), radius=3, fill=(18, 42, 92, 255), outline=(12, 20, 48, 255))
    draw.ellipse((8, 6, 16, 14), fill=(220, 60, 50, 255), outline=(255, 210, 80, 255))
    draw.ellipse((17, 10, 25, 18), fill=(50, 170, 90, 255), outline=(255, 210, 80, 255))
    draw.ellipse((10, 16, 16, 22), fill=(230, 230, 230, 255), outline=(80, 80, 80, 255))
    draw.polygon([(7, 26), (14, 22), (14, 25)], fill=(240, 200, 60, 255))
    draw.polygon([(25, 26), (18, 22), (18, 25)], fill=(240, 200, 60, 255))


if __name__ == "__main__":
    save("freecell.png", freecell)
    save("hearts.png", hearts)
    save("spider.png", spider)
    save("pinball.png", pinball)
