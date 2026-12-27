from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT_48 = ROOT / "public" / "icons" / "xp" / "cpl" / "security.png"
OUT_SHIELD = ROOT / "public" / "icons" / "xp" / "cpl" / "wsc-shield.png"
OUT_16 = ROOT / "public" / "icons" / "xp" / "wsc-shield-16.png"
OUT_32 = ROOT / "public" / "icons" / "xp" / "wsc-shield-32.png"
OUT_TRAY = {
    "ok": ROOT / "public" / "icons" / "xp" / "wsc-tray-ok.png",
    "warn": ROOT / "public" / "icons" / "xp" / "wsc-tray-warn.png",
    "bad": ROOT / "public" / "icons" / "xp" / "wsc-tray-bad.png",
}

RED = (206, 42, 38, 255)
GREEN = (38, 150, 58, 255)
BLUE = (32, 86, 188, 255)
GOLD = (226, 176, 28, 255)
RIM = (228, 232, 238, 255)
RIM_DARK = (78, 88, 104, 255)
RIM_MID = (168, 176, 188, 255)


def shield_mask(size: int, inset: float = 0.0) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    i = inset
    draw.polygon(
        [
            (size * 0.50, size * 0.05 + i),
            (size * 0.88 - i, size * 0.17 + i * 0.3),
            (size * 0.90 - i, size * 0.44),
            (size * 0.76 - i * 0.5, size * 0.70),
            (size * 0.50, size * 0.95 - i),
            (size * 0.24 + i * 0.5, size * 0.70),
            (size * 0.10 + i, size * 0.44),
            (size * 0.12 + i, size * 0.17 + i * 0.3),
        ],
        fill=255,
    )
    return mask


def draw_shield(size: int) -> Image.Image:
    scale = 6
    canvas = size * scale
    img = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    outer = shield_mask(canvas)
    mid = shield_mask(canvas, canvas * 0.035)
    inner = shield_mask(canvas, canvas * 0.09)

    rim = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    rim.paste(Image.new("RGBA", (canvas, canvas), RIM_DARK), mask=outer)
    rim_mid = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    rim_mid.paste(Image.new("RGBA", (canvas, canvas), RIM), mask=mid)
    img = Image.alpha_composite(img, rim)
    img = Image.alpha_composite(img, rim_mid)

    fill = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fill)
    mx = canvas * 0.50
    my = canvas * 0.48
    fd.rectangle((0, 0, mx, my), fill=RED)
    fd.rectangle((mx, 0, canvas, my), fill=GREEN)
    fd.rectangle((0, my, mx, canvas), fill=BLUE)
    fd.rectangle((mx, my, canvas, canvas), fill=GOLD)
    colored = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    colored.paste(fill, mask=inner)
    img = Image.alpha_composite(img, colored)

    shine = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shine)
    sd.polygon(
        [
            (canvas * 0.20, canvas * 0.20),
            (canvas * 0.46, canvas * 0.16),
            (canvas * 0.38, canvas * 0.32),
            (canvas * 0.18, canvas * 0.34),
        ],
        fill=(255, 255, 255, 78),
    )
    shine_masked = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    shine_masked.paste(shine, mask=inner)
    img = Image.alpha_composite(img, shine_masked)

    return img.resize((size, size), Image.Resampling.LANCZOS)


def put(img: Image.Image, x: int, y: int, color: tuple[int, int, int, int]) -> None:
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), color)


def draw_pixel_shield(kind: str = "app") -> Image.Image:
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    # Silver heater shield, 4 color panes. Original pixel art for 16px chrome.
    rows = {
        1: [(6, RIM_DARK), (7, RIM), (8, RIM), (9, RIM_DARK)],
        2: [(4, RIM_DARK), (5, RIM), (6, RIM), (7, RIM), (8, RIM), (9, RIM), (10, RIM), (11, RIM_DARK)],
        3: [(3, RIM_DARK), (4, RIM), (5, RED), (6, RED), (7, RED), (8, GREEN), (9, GREEN), (10, GREEN), (11, RIM), (12, RIM_DARK)],
        4: [(3, RIM_DARK), (4, RIM), (5, RED), (6, RED), (7, RED), (8, GREEN), (9, GREEN), (10, GREEN), (11, RIM), (12, RIM_DARK)],
        5: [(3, RIM_DARK), (4, RIM), (5, RED), (6, RED), (7, RED), (8, GREEN), (9, GREEN), (10, GREEN), (11, RIM), (12, RIM_DARK)],
        6: [(3, RIM_DARK), (4, RIM), (5, RED), (6, RED), (7, RED), (8, GREEN), (9, GREEN), (10, GREEN), (11, RIM), (12, RIM_DARK)],
        7: [(3, RIM_DARK), (4, RIM), (5, BLUE), (6, BLUE), (7, BLUE), (8, GOLD), (9, GOLD), (10, GOLD), (11, RIM), (12, RIM_DARK)],
        8: [(3, RIM_DARK), (4, RIM), (5, BLUE), (6, BLUE), (7, BLUE), (8, GOLD), (9, GOLD), (10, GOLD), (11, RIM), (12, RIM_DARK)],
        9: [(4, RIM_DARK), (5, RIM), (6, BLUE), (7, BLUE), (8, GOLD), (9, GOLD), (10, RIM), (11, RIM_DARK)],
        10: [(4, RIM_DARK), (5, RIM), (6, BLUE), (7, BLUE), (8, GOLD), (9, GOLD), (10, RIM), (11, RIM_DARK)],
        11: [(5, RIM_DARK), (6, RIM), (7, BLUE), (8, GOLD), (9, RIM), (10, RIM_DARK)],
        12: [(6, RIM_DARK), (7, RIM), (8, RIM), (9, RIM_DARK)],
        13: [(7, RIM_DARK), (8, RIM_DARK)],
    }
    for y, cells in rows.items():
        for x, color in cells:
            put(img, x, y, color)

    if kind == "ok":
        overlay = (28, 140, 54)
    elif kind == "warn":
        overlay = (214, 164, 24)
    elif kind == "bad":
        overlay = (196, 48, 40)
    else:
        return img

    tinted = img.copy()
    for y in range(16):
        for x in range(16):
            r, g, b, a = tinted.getpixel((x, y))
            if a == 0:
                continue
            if (r, g, b, a) in (RIM, RIM_DARK, RIM_MID):
                continue
            tinted.putpixel(
                (x, y),
                (
                    (r * 2 + overlay[0]) // 3,
                    (g * 2 + overlay[1]) // 3,
                    (b * 2 + overlay[2]) // 3,
                    a,
                ),
            )
    return tinted


def main() -> None:
    icon48 = draw_shield(48)
    icon32 = draw_shield(32)
    icon16 = draw_pixel_shield("app")
    icon48.save(OUT_48)
    icon48.save(OUT_SHIELD)
    icon32.save(OUT_32)
    icon16.save(OUT_16)
    for kind, path in OUT_TRAY.items():
        draw_pixel_shield(kind).save(path)
    print("wrote shield icons")


if __name__ == "__main__":
    main()
