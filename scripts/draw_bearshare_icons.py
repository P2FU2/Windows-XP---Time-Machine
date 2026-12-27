from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "public" / "icons" / "bearshare"


def save(name: str, draw_fn, size: int = 20) -> None:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(img), size)
    img.save(OUT / name)


def library(d: ImageDraw.ImageDraw, s: int) -> None:
    d.rounded_rectangle((2, 2, 17, 17), 3, fill=(46, 160, 67, 255))
    d.ellipse((5, 12, 10, 16), fill=(255, 255, 255, 255))
    d.rectangle((9, 5, 11, 14), fill=(255, 255, 255, 255))
    d.polygon([(11, 5), (16, 4), (16, 8), (11, 9)], fill=(255, 255, 255, 255))


def search(d: ImageDraw.ImageDraw, s: int) -> None:
    d.ellipse((2, 2, 13, 13), outline=(240, 196, 48, 255), width=2)
    d.line((12, 12, 18, 18), fill=(240, 196, 48, 255), width=3)


def home(d: ImageDraw.ImageDraw, s: int) -> None:
    d.polygon([(10, 2), (18, 10), (15, 10), (15, 18), (5, 18), (5, 10), (2, 10)], fill=(72, 176, 74, 255))
    d.rectangle((8, 12, 12, 18), fill=(36, 92, 40, 255))


def discover(d: ImageDraw.ImageDraw, s: int) -> None:
    d.ellipse((2, 2, 18, 18), fill=(214, 92, 42, 255))
    d.polygon([(10, 5), (13, 12), (10, 10), (7, 12)], fill=(255, 236, 180, 255))
    d.ellipse((8, 8, 12, 12), fill=(255, 220, 120, 255))


def dj(d: ImageDraw.ImageDraw, s: int) -> None:
    d.arc((3, 2, 17, 16), 200, 340, fill=(70, 140, 210, 255), width=2)
    d.rounded_rectangle((2, 9, 7, 17), 2, fill=(70, 140, 210, 255))
    d.rounded_rectangle((13, 9, 18, 17), 2, fill=(70, 140, 210, 255))


def ipod(d: ImageDraw.ImageDraw, s: int) -> None:
    d.rounded_rectangle((5, 1, 15, 19), 2, fill=(210, 210, 214, 255), outline=(90, 90, 96, 255))
    d.rectangle((7, 3, 13, 9), fill=(40, 70, 110, 255))
    d.ellipse((7, 11, 13, 17), outline=(80, 80, 86, 255), width=1)
    d.ellipse((9, 13, 11, 15), fill=(80, 80, 86, 255))


def quick(d: ImageDraw.ImageDraw, s: int) -> None:
    d.ellipse((2, 2, 18, 18), fill=(56, 168, 72, 255))
    d.polygon([(8, 6), (15, 10), (8, 14)], fill=(255, 255, 255, 255))


def top25(d: ImageDraw.ImageDraw, s: int) -> None:
    d.rounded_rectangle((2, 2, 18, 18), 2, fill=(46, 110, 186, 255))
    d.rectangle((5, 12, 8, 16), fill=(255, 255, 255, 255))
    d.rectangle((9, 8, 12, 16), fill=(255, 255, 255, 255))
    d.rectangle((13, 5, 16, 16), fill=(255, 255, 255, 255))


def recent(d: ImageDraw.ImageDraw, s: int) -> None:
    d.rounded_rectangle((3, 2, 17, 14), 2, fill=(70, 160, 78, 255))
    d.polygon([(6, 15), (14, 15), (10, 19)], fill=(70, 160, 78, 255))
    d.polygon([(10, 5), (14, 9), (12, 9), (12, 12), (8, 12), (8, 9), (6, 9)], fill=(255, 255, 255, 255))


def purchased(d: ImageDraw.ImageDraw, s: int) -> None:
    d.polygon([(4, 7), (16, 7), (15, 17), (5, 17)], fill=(54, 112, 186, 255))
    d.arc((6, 3, 14, 11), 200, 340, fill=(54, 112, 186, 255), width=2)
    d.rectangle((8, 10, 12, 12), fill=(220, 230, 245, 255))


def friends(d: ImageDraw.ImageDraw, s: int) -> None:
    d.ellipse((2, 3, 9, 10), fill=(196, 176, 152, 255))
    d.ellipse((11, 3, 18, 10), fill=(196, 176, 152, 255))
    d.ellipse((0, 11, 11, 20), fill=(196, 176, 152, 255))
    d.ellipse((9, 11, 20, 20), fill=(196, 176, 152, 255))


def signin(d: ImageDraw.ImageDraw, s: int) -> None:
    d.ellipse((4, 3, 16, 15), outline=(210, 200, 188, 255), width=2)
    d.ellipse((8, 6, 12, 10), fill=(210, 200, 188, 255))
    d.arc((6, 10, 14, 18), 200, 340, fill=(210, 200, 188, 255), width=2)


def star(d: ImageDraw.ImageDraw, s: int) -> None:
    d.polygon(
        [(10, 2), (12, 8), (18, 8), (13, 12), (15, 18), (10, 14), (5, 18), (7, 12), (2, 8), (8, 8)],
        fill=(196, 164, 72, 255),
    )


def note(d: ImageDraw.ImageDraw, s: int) -> None:
    d.ellipse((3, 12, 9, 17), fill=(90, 60, 20, 255))
    d.rectangle((8, 4, 10, 14), fill=(90, 60, 20, 255))
    d.polygon([(10, 4), (16, 3), (16, 7), (10, 8)], fill=(90, 60, 20, 255))


def art(d: ImageDraw.ImageDraw, s: int) -> None:
    d.rectangle((0, 0, s - 1, s - 1), fill=(28, 24, 20, 255))
    d.ellipse((8, 8, 55, 55), outline=(90, 78, 58, 255), width=2)
    d.ellipse((18, 18, 45, 45), outline=(140, 118, 72, 255), width=2)
    d.ellipse((26, 26, 37, 37), fill=(180, 150, 80, 255))


def prev(d: ImageDraw.ImageDraw, s: int) -> None:
    d.polygon([(14, 4), (6, 10), (14, 16)], fill=(230, 220, 200, 255))
    d.rectangle((4, 4, 6, 16), fill=(230, 220, 200, 255))


def play(d: ImageDraw.ImageDraw, s: int) -> None:
    d.polygon([(6, 4), (16, 10), (6, 16)], fill=(230, 220, 200, 255))


def pause(d: ImageDraw.ImageDraw, s: int) -> None:
    d.rectangle((5, 4, 8, 16), fill=(230, 220, 200, 255))
    d.rectangle((12, 4, 15, 16), fill=(230, 220, 200, 255))


def nxt(d: ImageDraw.ImageDraw, s: int) -> None:
    d.polygon([(6, 4), (14, 10), (6, 16)], fill=(230, 220, 200, 255))
    d.rectangle((14, 4, 16, 16), fill=(230, 220, 200, 255))


def stop(d: ImageDraw.ImageDraw, s: int) -> None:
    d.rectangle((5, 5, 15, 15), fill=(230, 220, 200, 255))


def speaker(d: ImageDraw.ImageDraw, s: int) -> None:
    d.polygon([(3, 8), (7, 8), (12, 4), (12, 16), (7, 12), (3, 12)], fill=(210, 200, 180, 255))
    d.arc((12, 6, 18, 14), 300, 60, fill=(210, 200, 180, 255), width=2)


def disc(d: ImageDraw.ImageDraw, s: int) -> None:
    d.ellipse((2, 2, 18, 18), fill=(180, 180, 186, 255), outline=(80, 80, 86, 255))
    d.ellipse((8, 8, 12, 12), fill=(40, 36, 32, 255))


def down(d: ImageDraw.ImageDraw, s: int) -> None:
    d.polygon([(10, 16), (4, 8), (8, 8), (8, 3), (12, 3), (12, 8), (16, 8)], fill=(70, 70, 74, 255))
    d.rectangle((4, 17, 16, 19), fill=(70, 70, 74, 255))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    save("library.png", library)
    save("search.png", search)
    save("home.png", home)
    save("discover.png", discover)
    save("dj.png", dj)
    save("ipod.png", ipod)
    save("quickplay.png", quick)
    save("top25.png", top25)
    save("recent.png", recent)
    save("purchased.png", purchased)
    save("friends.png", friends)
    save("signin.png", signin)
    save("star.png", star)
    save("note.png", note)
    save("art.png", art, 64)
    save("prev.png", prev)
    save("play.png", play)
    save("pause.png", pause)
    save("next.png", nxt)
    save("stop.png", stop)
    save("speaker.png", speaker)
    save("disc.png", disc)
    save("download.png", down)
    print(f"wrote {len(list(OUT.glob('*.png')))} icons")


if __name__ == "__main__":
    main()
