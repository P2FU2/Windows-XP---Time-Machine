"""Gera conteúdo original e autorizado para testar cada motor de emulação."""

from __future__ import annotations

import struct
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public" / "emulation" / "content"


def write(path: Path, data: bytes | str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data, str):
        path.write_text(data, encoding="utf-8")
    else:
        path.write_bytes(data)


class Asm:
    def __init__(self) -> None:
        self.code = bytearray()
        self.labels: dict[str, int] = {}
        self.fix8: list[tuple[int, str]] = []
        self.fix16: list[tuple[int, str]] = []
        self.abs16: list[tuple[int, str]] = []

    def label(self, name: str) -> None:
        self.labels[name] = len(self.code)

    def emit(self, *values: int) -> None:
        self.code.extend(values)

    def rel8(self, opcode: int, name: str) -> None:
        self.emit(opcode)
        self.fix8.append((len(self.code), name))
        self.emit(0)

    def rel16(self, name: str) -> None:
        self.emit(0xE9)
        self.fix16.append((len(self.code), name))
        self.emit(0, 0)

    def call(self, name: str) -> None:
        self.emit(0xE8)
        self.fix16.append((len(self.code), name))
        self.emit(0, 0)

    def mov_dx_label(self, name: str) -> None:
        self.emit(0xBA)
        self.abs16.append((len(self.code), name))
        self.emit(0, 0)

    def finish(self) -> bytes:
        for at, name in self.fix8:
            rel = self.labels[name] - (at + 1)
            if rel < -128 or rel > 127:
                raise RuntimeError(f"salto curto longe demais: {name}")
            self.code[at] = rel & 0xFF
        for at, name in self.fix16:
            rel = self.labels[name] - (at + 2)
            self.code[at] = rel & 0xFF
            self.code[at + 1] = (rel >> 8) & 0xFF
        for at, name in self.abs16:
            addr = 0x100 + self.labels[name]
            self.code[at] = addr & 0xFF
            self.code[at + 1] = (addr >> 8) & 0xFF
        return bytes(self.code)


def dos_com() -> bytes:
    a = Asm()
    a.label("start")
    a.emit(0xB8, 0x03, 0x00, 0xCD, 0x10)  # mode 03
    a.emit(0xB4, 0x01, 0xB5, 0x26, 0xB1, 0x07, 0xCD, 0x10)  # hide cursor
    a.emit(0xC6, 0x06)
    a.abs16.append((len(a.code), "px"))
    a.emit(0, 0, 40)
    a.emit(0xC6, 0x06)
    a.abs16.append((len(a.code), "py"))
    a.emit(0, 0, 12)
    a.emit(0xC6, 0x06)
    a.abs16.append((len(a.code), "fx"))
    a.emit(0, 0, 18)
    a.emit(0xC6, 0x06)
    a.abs16.append((len(a.code), "fy"))
    a.emit(0, 0, 8)
    a.emit(0xC7, 0x06)
    a.abs16.append((len(a.code), "score"))
    a.emit(0, 0, 0, 0)

    a.label("loop")
    a.call("draw")
    a.label("wait")
    a.emit(0xB4, 0x01, 0xCD, 0x16)  # key ready?
    a.rel8(0x74, "wait")  # jz wait
    a.emit(0xB4, 0x00, 0xCD, 0x16)
    a.emit(0x3C, 27)
    a.rel8(0x75, "not_quit")
    a.rel16("quit")
    a.label("not_quit")
    a.emit(0x3C, 0)
    a.rel8(0x75, "letter")
    a.emit(0x80, 0xFC, 0x48)
    a.rel8(0x74, "up")
    a.emit(0x80, 0xFC, 0x50)
    a.rel8(0x74, "down")
    a.emit(0x80, 0xFC, 0x4B)
    a.rel8(0x74, "left")
    a.emit(0x80, 0xFC, 0x4D)
    a.rel8(0x74, "right")
    a.rel16("loop")

    a.label("letter")
    a.emit(0x3C, ord("w"))
    a.rel8(0x74, "up")
    a.emit(0x3C, ord("W"))
    a.rel8(0x74, "up")
    a.emit(0x3C, ord("s"))
    a.rel8(0x74, "down")
    a.emit(0x3C, ord("S"))
    a.rel8(0x74, "down")
    a.emit(0x3C, ord("a"))
    a.rel8(0x74, "left")
    a.emit(0x3C, ord("A"))
    a.rel8(0x74, "left")
    a.emit(0x3C, ord("d"))
    a.rel8(0x74, "right")
    a.emit(0x3C, ord("D"))
    a.rel8(0x74, "right")
    a.rel16("loop")

    a.label("up")
    a.emit(0x80, 0x3E)
    a.abs16.append((len(a.code), "py"))
    a.emit(0, 0, 2)
    a.rel8(0x76, "loop_near")
    a.emit(0xFE, 0x0E)
    a.abs16.append((len(a.code), "py"))
    a.emit(0, 0)
    a.rel16("moved")

    a.label("down")
    a.emit(0x80, 0x3E)
    a.abs16.append((len(a.code), "py"))
    a.emit(0, 0, 22)
    a.rel8(0x73, "loop_near")
    a.emit(0xFE, 0x06)
    a.abs16.append((len(a.code), "py"))
    a.emit(0, 0)
    a.rel16("moved")

    a.label("left")
    a.emit(0x80, 0x3E)
    a.abs16.append((len(a.code), "px"))
    a.emit(0, 0, 1)
    a.rel8(0x76, "loop_near")
    a.emit(0xFE, 0x0E)
    a.abs16.append((len(a.code), "px"))
    a.emit(0, 0)
    a.rel16("moved")

    a.label("right")
    a.emit(0x80, 0x3E)
    a.abs16.append((len(a.code), "px"))
    a.emit(0, 0, 78)
    a.rel8(0x73, "loop_near")
    a.emit(0xFE, 0x06)
    a.abs16.append((len(a.code), "px"))
    a.emit(0, 0)
    a.rel16("moved")

    a.label("loop_near")
    a.rel16("loop")

    a.label("moved")
    a.emit(0xA0)
    a.abs16.append((len(a.code), "px"))
    a.emit(0, 0)
    a.emit(0x3A, 0x06)
    a.abs16.append((len(a.code), "fx"))
    a.emit(0, 0)
    a.rel8(0x75, "loop_near")
    a.emit(0xA0)
    a.abs16.append((len(a.code), "py"))
    a.emit(0, 0)
    a.emit(0x3A, 0x06)
    a.abs16.append((len(a.code), "fy"))
    a.emit(0, 0)
    a.rel8(0x75, "loop_near")
    a.emit(0xFF, 0x06)
    a.abs16.append((len(a.code), "score"))
    a.emit(0, 0)
    a.emit(0xA0)
    a.abs16.append((len(a.code), "fx"))
    a.emit(0, 0)
    a.emit(0x04, 17, 0x3C, 76)
    a.rel8(0x72, "fxok")
    a.emit(0x2C, 70)
    a.label("fxok")
    a.emit(0xA2)
    a.abs16.append((len(a.code), "fx"))
    a.emit(0, 0)
    a.emit(0xA0)
    a.abs16.append((len(a.code), "fy"))
    a.emit(0, 0)
    a.emit(0x04, 7, 0x3C, 21)
    a.rel8(0x72, "fyok")
    a.emit(0x2C, 16)
    a.label("fyok")
    a.emit(0xA2)
    a.abs16.append((len(a.code), "fy"))
    a.emit(0, 0)
    a.rel16("loop")

    a.label("quit")
    a.rel16("start")

    a.label("draw")
    a.emit(0xB8, 0x00, 0xB8, 0x8E, 0xC0)  # es = b800
    a.emit(0x31, 0xFF, 0xB8, 0x20, 0x07, 0xB9, 0xD0, 0x07, 0xF3, 0xAB)  # clear
    a.emit(0xBE)
    a.abs16.append((len(a.code), "title"))
    a.emit(0, 0)
    a.emit(0xBF, 0x00, 0x00)
    a.call("puts")
    a.emit(0xA0)
    a.abs16.append((len(a.code), "fy"))
    a.emit(0, 0)
    a.emit(0xB4, 80, 0xF6, 0xE4)  # ax = y * 80
    a.emit(0x8A, 0x1E)
    a.abs16.append((len(a.code), "fx"))
    a.emit(0, 0)
    a.emit(0x30, 0xFF, 0x01, 0xD8, 0xD1, 0xE0, 0x89, 0xC7)
    a.emit(0x26, 0xC7, 0x05, 0x2A, 0x0E)  # '*'
    a.emit(0xA0)
    a.abs16.append((len(a.code), "py"))
    a.emit(0, 0)
    a.emit(0xB4, 80, 0xF6, 0xE4)
    a.emit(0x8A, 0x1E)
    a.abs16.append((len(a.code), "px"))
    a.emit(0, 0)
    a.emit(0x30, 0xFF, 0x01, 0xD8, 0xD1, 0xE0, 0x89, 0xC7)
    a.emit(0x26, 0xC7, 0x05, 0x40, 0x0A)  # '@'
    a.emit(0xBE)
    a.abs16.append((len(a.code), "help"))
    a.emit(0, 0)
    a.emit(0xBF, 0x00, 0x0F)  # row 24, column 0
    a.call("puts")
    a.emit(0xBF, 0xA0, 0x00)  # row 1
    a.emit(0xBE)
    a.abs16.append((len(a.code), "score_label"))
    a.emit(0, 0)
    a.call("puts")
    a.emit(0xA1)
    a.abs16.append((len(a.code), "score"))
    a.emit(0, 0)
    a.call("print_num")
    a.emit(0xC3)

    a.label("print_num")
    a.emit(0x31, 0xD2, 0xB9, 0x0A, 0x00, 0xF7, 0xF1)  # ax / 10, dx remainder
    a.emit(0x80, 0xC2, 0x30, 0x88, 0xD6)  # units digit in DH
    a.emit(0x04, 0x30)  # tens digit in AL
    a.emit(0x3C, 0x30)
    a.rel8(0x74, "print_units")
    a.emit(0xB4, 0x0F, 0xAB)
    a.label("print_units")
    a.emit(0x88, 0xF0, 0xB4, 0x0F, 0xAB)  # AL = DH
    a.emit(0xC3)

    a.label("puts")
    a.emit(0xAC, 0x08, 0xC0)
    a.rel8(0x74, "puts_end")
    a.emit(0xB4, 0x0F, 0xAB)
    a.rel16("puts")
    a.label("puts_end")
    a.emit(0xC3)

    a.label("px")
    a.emit(0)
    a.label("py")
    a.emit(0)
    a.label("fx")
    a.emit(0)
    a.label("fy")
    a.emit(0)
    a.label("score")
    a.emit(0, 0)
    a.label("title")
    a.code.extend(b"COLETA DOS  setas ou WASD  pegue o *   ESC sai\0")
    a.label("score_label")
    a.code.extend(b"Pontos: \0")
    a.label("help")
    a.code.extend(b"Jogo original da simulacao. Mova o @ ate o *.\0")
    return a.finish()


def write_dos_bundle() -> None:
    bundle = ROOT / "dos" / "hello.jsdos"
    bundle.parent.mkdir(parents=True, exist_ok=True)
    conf = (
        "[sdl]\n"
        "autolock=false\n"
        "fullscreen=false\n"
        "[dosbox]\n"
        "machine=svga_s3\n"
        "memsize=16\n"
        "[autoexec]\n"
        "echo off\n"
        "mount c .\n"
        "c:\n"
        "cls\n"
        ":again\n"
        "COLETA.COM\n"
        "goto again\n"
    )
    with zipfile.ZipFile(bundle, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("COLETA.COM", dos_com())
        zf.writestr(".jsdos/dosbox.conf", conf)
        zf.writestr(".jsdos/jsdos.json", '{"version":"8"}')
        zf.writestr(
            "README.TXT",
            "Jogo COM original do Internet Time Machine. Nao e um jogo comercial.\r\n",
        )


class Bits:
    def __init__(self) -> None:
        self.bits: list[int] = []

    def write(self, value: int, n: int) -> None:
        for i in range(n - 1, -1, -1):
            self.bits.append((value >> i) & 1)

    def write_signed(self, value: int, n: int) -> None:
        if value < 0:
            value = (1 << n) + value
        self.write(value, n)

    def align(self) -> None:
        while len(self.bits) % 8:
            self.bits.append(0)

    def to_bytes(self) -> bytes:
        self.align()
        out = bytearray()
        for i in range(0, len(self.bits), 8):
            byte = 0
            for bit in self.bits[i : i + 8]:
                byte = (byte << 1) | bit
            out.append(byte)
        return bytes(out)


def swf_rect(xmin: int, xmax: int, ymin: int, ymax: int) -> bytes:
    values = [xmin, xmax, ymin, ymax]
    nbits = 1
    for value in values:
        nbits = max(nbits, abs(value).bit_length() + 1)
    bits = Bits()
    bits.write(nbits, 5)
    for value in values:
        bits.write_signed(value, nbits)
    return bits.to_bytes()


def swf_tag(code: int, payload: bytes) -> bytes:
    if len(payload) < 0x3F:
        header = struct.pack("<H", (code << 6) | len(payload))
        return header + payload
    header = struct.pack("<HI", (code << 6) | 0x3F, len(payload))
    return header + payload


def make_swf() -> bytes:
    width, height = 320, 240
    rect = swf_rect(0, width * 20, 0, height * 20)
    body = bytearray()
    body += rect
    body += struct.pack("<HH", 12 << 8, 1)  # 12 fps, 1 frame
    # SetBackgroundColor
    body += swf_tag(9, bytes([0x1B, 0x3A, 0x6B]))
    # DefineShape: red rectangle
    shape = bytearray()
    shape += struct.pack("<H", 1)
    shape += swf_rect(0, 200 * 20, 0, 140 * 20)
    bits = Bits()
    bits.write(1, 8)  # 1 fill style
    bits.write(0x00, 8)  # solid
    fill = bits.to_bytes() + bytes([0xC0, 0x39, 0x2B])
    shape += fill
    bits = Bits()
    bits.write(0, 8)  # 0 line styles
    bits.write(1, 4)  # fill bits
    bits.write(0, 4)  # line bits
    # StyleChange: move + fillstyle1
    bits.write(0, 1)  # not edge
    bits.write(0, 1)  # new styles
    bits.write(0, 1)  # line
    bits.write(1, 1)  # fill1
    bits.write(0, 1)  # fill0
    bits.write(1, 1)  # move
    bits.write(12, 5)  # move bits
    bits.write_signed(20 * 20, 12)
    bits.write_signed(20 * 20, 12)
    bits.write(1, 1)  # fillStyle1 = 1
    # rectangle edges
    def straight(dx: int, dy: int) -> None:
        bits.write(1, 1)  # edge
        bits.write(1, 1)  # straight
        bits.write(12, 4)  # NumBits = 12 => 14 bits of coord
        bits.write(1, 1)  # general line
        bits.write_signed(dx, 14)
        bits.write_signed(dy, 14)

    straight(160 * 20, 0)
    straight(0, 100 * 20)
    straight(-160 * 20, 0)
    straight(0, -100 * 20)
    bits.write(0, 6)  # end shape
    shape += bits.to_bytes()
    body += swf_tag(2, bytes(shape))
    # PlaceObject2
    place = bytearray()
    place += bytes([0x06])  # has character + matrix
    place += struct.pack("<H", 1)  # depth
    place += struct.pack("<H", 1)  # character
    matrix = Bits()
    matrix.write(0, 1)  # no scale
    matrix.write(0, 1)  # no rotate
    matrix.write(12, 5)
    matrix.write_signed(40 * 20, 12)
    matrix.write_signed(40 * 20, 12)
    place += matrix.to_bytes()
    body += swf_tag(26, bytes(place))
    body += swf_tag(1, b"")  # ShowFrame
    body += swf_tag(0, b"")  # End
    length = 8 + len(body)
    return b"FWS" + bytes([6]) + struct.pack("<I", length) + bytes(body)


class Cpu6502:
    def __init__(self) -> None:
        self.code = bytearray()
        self.labels: dict[str, int] = {}
        self.fix: list[tuple[int, str, str]] = []

    def label(self, name: str) -> None:
        self.labels[name] = len(self.code)

    def emit(self, *values: int) -> None:
        self.code.extend(values)

    def rel(self, opcode: int, name: str) -> None:
        self.emit(opcode, 0)
        self.fix.append((len(self.code) - 1, name, "rel"))

    def abs(self, opcode: int, name: str) -> None:
        self.emit(opcode, 0, 0)
        self.fix.append((len(self.code) - 2, name, "abs"))

    def finish(self, origin: int = 0xC000) -> bytes:
        for pos, name, kind in self.fix:
            addr = origin + self.labels[name]
            if kind == "rel":
                rel = addr - (origin + pos + 1)
                if rel < -128 or rel > 127:
                    raise RuntimeError(f"salto NES longe demais: {name}")
                self.code[pos] = rel & 0xFF
            else:
                self.code[pos] = addr & 0xFF
                self.code[pos + 1] = (addr >> 8) & 0xFF
        return bytes(self.code)


def nes_rom() -> bytes:
    header = bytes(
        [
            0x4E,
            0x45,
            0x53,
            0x1A,
            1,  # 16KB PRG
            1,  # 8KB CHR
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
        ]
    )
    cpu = Cpu6502()
    cpu.emit(0x78, 0xD8)  # sei / cld
    cpu.emit(0xA2, 0x40, 0x8E, 0x17, 0x40)
    cpu.emit(0xA2, 0xFF, 0x9A, 0xE8)
    cpu.emit(0x8E, 0x00, 0x20, 0x8E, 0x01, 0x20, 0x8E, 0x10, 0x40)
    cpu.emit(0x2C, 0x02, 0x20)
    cpu.label("vblank1")
    cpu.emit(0x2C, 0x02, 0x20)
    cpu.rel(0x10, "vblank1")
    cpu.label("vblank2")
    cpu.emit(0x2C, 0x02, 0x20)
    cpu.rel(0x10, "vblank2")

    cpu.emit(0xA9, 0x3F, 0x8D, 0x06, 0x20, 0xA9, 0x00, 0x8D, 0x06, 0x20)
    for color in (
        0x0F, 0x00, 0x10, 0x30,
        0x0F, 0x00, 0x10, 0x30,
        0x0F, 0x00, 0x10, 0x30,
        0x0F, 0x00, 0x10, 0x30,
        0x0F, 0x30, 0x16, 0x27,
        0x0F, 0x28, 0x16, 0x30,
        0x0F, 0x00, 0x10, 0x30,
        0x0F, 0x00, 0x10, 0x30,
    ):
        cpu.emit(0xA9, color, 0x8D, 0x07, 0x20)

    cpu.emit(0xA9, 0x20, 0x8D, 0x06, 0x20, 0xA9, 0x00, 0x8D, 0x06, 0x20)
    cpu.emit(0xA2, 0x00, 0xA0, 0x04, 0xA9, 0x00)
    cpu.label("clear_nt")
    cpu.emit(0x8D, 0x07, 0x20, 0xE8)
    cpu.rel(0xD0, "clear_nt")
    cpu.emit(0x88)
    cpu.rel(0xD0, "clear_nt")

    cpu.emit(0xA9, 120, 0x85, 0x00, 0xA9, 120, 0x85, 0x01)
    cpu.emit(0xA9, 72, 0x85, 0x02, 0xA9, 64, 0x85, 0x03)
    cpu.abs(0x20, "update_oam")
    cpu.emit(0xA9, 0x80, 0x8D, 0x00, 0x20)
    cpu.emit(0xA9, 0x1E, 0x8D, 0x01, 0x20)
    cpu.label("forever")
    cpu.abs(0x4C, "forever")

    cpu.label("nmi")
    cpu.emit(0x48, 0x8A, 0x48, 0x98, 0x48)
    cpu.emit(0xA9, 0x00, 0x8D, 0x03, 0x20, 0xA9, 0x02, 0x8D, 0x14, 0x40)
    cpu.abs(0x20, "read_pad")
    cpu.abs(0x20, "move")
    cpu.abs(0x20, "collide")
    cpu.abs(0x20, "update_oam")
    cpu.emit(0x68, 0xA8, 0x68, 0xAA, 0x68, 0x40)

    cpu.label("read_pad")
    cpu.emit(0xA9, 0x01, 0x8D, 0x16, 0x40, 0x4A, 0x8D, 0x16, 0x40)
    cpu.emit(0xA2, 0x08)
    cpu.label("pad_loop")
    cpu.emit(0xAD, 0x16, 0x40, 0x4A, 0x26, 0x04, 0xCA)
    cpu.rel(0xD0, "pad_loop")
    cpu.emit(0x60)

    cpu.label("move")
    cpu.emit(0xA5, 0x04, 0x29, 0x08)
    cpu.rel(0xF0, "not_up")
    cpu.emit(0xA5, 0x01, 0xC9, 0x10)
    cpu.rel(0x90, "not_up")
    cpu.emit(0xC6, 0x01, 0xC6, 0x01)
    cpu.label("not_up")
    cpu.emit(0xA5, 0x04, 0x29, 0x04)
    cpu.rel(0xF0, "not_down")
    cpu.emit(0xA5, 0x01, 0xC9, 0xD8)
    cpu.rel(0xB0, "not_down")
    cpu.emit(0xE6, 0x01, 0xE6, 0x01)
    cpu.label("not_down")
    cpu.emit(0xA5, 0x04, 0x29, 0x02)
    cpu.rel(0xF0, "not_left")
    cpu.emit(0xA5, 0x00, 0xC9, 0x10)
    cpu.rel(0x90, "not_left")
    cpu.emit(0xC6, 0x00, 0xC6, 0x00)
    cpu.label("not_left")
    cpu.emit(0xA5, 0x04, 0x29, 0x01)
    cpu.rel(0xF0, "not_right")
    cpu.emit(0xA5, 0x00, 0xC9, 0xE8)
    cpu.rel(0xB0, "not_right")
    cpu.emit(0xE6, 0x00, 0xE6, 0x00)
    cpu.label("not_right")
    cpu.emit(0x60)

    cpu.label("collide")
    cpu.emit(0xA5, 0x00, 0x38, 0xE5, 0x02)
    cpu.rel(0xB0, "dx_ok")
    cpu.emit(0x49, 0xFF, 0x18, 0x69, 0x01)
    cpu.label("dx_ok")
    cpu.emit(0xC9, 0x08)
    cpu.rel(0xB0, "no_hit")
    cpu.emit(0xA5, 0x01, 0x38, 0xE5, 0x03)
    cpu.rel(0xB0, "dy_ok")
    cpu.emit(0x49, 0xFF, 0x18, 0x69, 0x01)
    cpu.label("dy_ok")
    cpu.emit(0xC9, 0x08)
    cpu.rel(0xB0, "no_hit")
    cpu.emit(0xA5, 0x02, 0x18, 0x69, 0x1C, 0xC9, 0xE0)
    cpu.rel(0x90, "fx_ok")
    cpu.emit(0xA9, 0x28)
    cpu.label("fx_ok")
    cpu.emit(0x85, 0x02)
    cpu.emit(0xA5, 0x03, 0x18, 0x69, 0x14, 0xC9, 0xD0)
    cpu.rel(0x90, "fy_ok")
    cpu.emit(0xA9, 0x30)
    cpu.label("fy_ok")
    cpu.emit(0x85, 0x03)
    cpu.label("no_hit")
    cpu.emit(0x60)

    cpu.label("update_oam")
    cpu.emit(0xA5, 0x01, 0x8D, 0x00, 0x02)
    cpu.emit(0xA9, 0x01, 0x8D, 0x01, 0x02)
    cpu.emit(0xA9, 0x00, 0x8D, 0x02, 0x02)
    cpu.emit(0xA5, 0x00, 0x8D, 0x03, 0x02)
    cpu.emit(0xA5, 0x03, 0x8D, 0x04, 0x02)
    cpu.emit(0xA9, 0x02, 0x8D, 0x05, 0x02)
    cpu.emit(0xA9, 0x01, 0x8D, 0x06, 0x02)
    cpu.emit(0xA5, 0x02, 0x8D, 0x07, 0x02)
    cpu.emit(0xA2, 0x08, 0xA9, 0xFF)
    cpu.label("hide")
    cpu.emit(0x9D, 0x00, 0x02, 0xE8)
    cpu.rel(0xD0, "hide")
    cpu.emit(0x60)

    cpu.label("irq")
    cpu.emit(0x40)

    program = cpu.finish()
    prg = bytearray([0x00] * 16384)
    prg[0 : len(program)] = program
    nmi_addr = 0xC000 + cpu.labels["nmi"]
    irq_addr = 0xC000 + cpu.labels["irq"]
    prg[0x3FFA] = nmi_addr & 0xFF
    prg[0x3FFB] = nmi_addr >> 8
    prg[0x3FFC] = 0x00
    prg[0x3FFD] = 0xC0
    prg[0x3FFE] = irq_addr & 0xFF
    prg[0x3FFF] = irq_addr >> 8

    chr_rom = bytearray([0x00] * 8192)
    solid = [0xFF] * 8
    food = [0x18, 0x3C, 0x7E, 0xFF, 0xFF, 0x7E, 0x3C, 0x18]
    chr_rom[16:24] = bytes(solid)
    chr_rom[24:32] = bytes([0x00] * 8)
    chr_rom[32:40] = bytes(food)
    chr_rom[40:48] = bytes([0x00] * 8)
    return header + bytes(prg) + bytes(chr_rom)


def floppy_image() -> bytes:
    boot = bytearray([0x00] * 512)
    msg = b"NOSTALGIA v86\r\nDisco original da simulacao.\r\n"
    code = bytearray()
    code += b"\x31\xc0"  # xor ax, ax
    code += b"\x8e\xd8"  # mov ds, ax
    code += b"\xbe\x00\x7c"  # mov si, 7c00+msg
    code += b"\xac"  # lodsb
    code += b"\x08\xc0"  # or al, al
    code += b"\x74\x06"  # jz hang
    code += b"\xb4\x0e"  # mov ah, 0e
    code += b"\xcd\x10"  # int 10
    code += b"\xeb\xf5"  # jmp lodsb
    code += b"\xeb\xfe"  # hang
    msg_at = 0x7C00 + len(code)
    code[5] = msg_at & 0xFF
    code[6] = (msg_at >> 8) & 0xFF
    boot[0 : len(code)] = code
    boot[len(code) : len(code) + len(msg)] = msg
    boot[510] = 0x55
    boot[511] = 0xAA
    image = bytearray(boot)
    image += b"\x00" * (1474560 - 512)
    return bytes(image)


WASM_HTML = """<!doctype html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <title>Pong WASM/WebGL</title>
  <style>
    html, body { margin: 0; height: 100%; background: #081018; color: #d7e6c8; font-family: Tahoma, sans-serif; }
    canvas { display: block; width: 100%; height: 100%; }
    p { position: absolute; left: 8px; top: 8px; margin: 0; font-size: 12px; }
  </style>
</head>
<body>
  <p>Jogo original WebGL · setas ou W/S · progresso salvo neste navegador</p>
  <canvas id="c"></canvas>
  <script>
    const canvas = document.getElementById('c');
    const gl = canvas.getContext('webgl');
    const keys = new Set();
    const state = JSON.parse(localStorage.getItem('nostalgia-wasm-pong') || '{"left":0,"right":0}');
    let ball = { x: 0, y: 0, vx: 0.012, vy: 0.009 };
    let left = 0, right = 0;
    addEventListener('keydown', (e) => keys.add(e.key));
    addEventListener('keyup', (e) => keys.delete(e.key));
    function resize() {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    addEventListener('resize', resize);
    resize();
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, 'attribute vec2 p; void main(){ gl_Position=vec4(p,0.0,1.0);}');
    gl.compileShader(vs);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, 'precision mediump float; uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.0);}');
    gl.compileShader(fs);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const color = gl.getUniformLocation(prog, 'c');
    function rect(x, y, w, h, rgb) {
      gl.uniform3fv(color, rgb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x,y, x+w,y, x,y+h, x+w,y, x+w,y+h, x,y+h]), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    function tick() {
      if (keys.has('w') || keys.has('W') || keys.has('ArrowUp')) left += 0.03;
      if (keys.has('s') || keys.has('S') || keys.has('ArrowDown')) left -= 0.03;
      left = Math.max(-0.7, Math.min(0.7, left));
      right += (ball.y - right) * 0.04;
      ball.x += ball.vx; ball.y += ball.vy;
      if (ball.y > 0.95 || ball.y < -0.95) ball.vy *= -1;
      if (ball.x < -0.86 && Math.abs(ball.y - left) < 0.22) { ball.vx = Math.abs(ball.vx); state.left++; }
      if (ball.x > 0.86 && Math.abs(ball.y - right) < 0.22) { ball.vx = -Math.abs(ball.vx); state.right++; }
      if (ball.x < -1 || ball.x > 1) ball = { x: 0, y: 0, vx: 0.012 * (ball.x < 0 ? 1 : -1), vy: 0.009 };
      localStorage.setItem('nostalgia-wasm-pong', JSON.stringify(state));
      gl.clearColor(0.03, 0.06, 0.1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      rect(-0.92, left - 0.18, 0.04, 0.36, [0.6, 0.85, 1]);
      rect(0.88, right - 0.18, 0.04, 0.36, [1, 0.7, 0.4]);
      rect(ball.x - 0.02, ball.y - 0.03, 0.04, 0.06, [0.9, 0.95, 0.7]);
      requestAnimationFrame(tick);
    }
    tick();
  </script>
</body>
</html>
"""

IFRAME_HTML = """<!doctype html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <title>Clique original</title>
  <style>
    html, body { margin: 0; height: 100%; background: #102018; color: #e8f6d8; font-family: Tahoma, sans-serif; display: grid; place-items: center; }
    button { font-size: 22px; padding: 12px 18px; }
  </style>
</head>
<body>
  <main>
    <h1>Clique original</h1>
    <p>Aplicação local incorporada em iframe. Conteúdo original da simulação.</p>
    <button id="b">Cliques: 0</button>
  </main>
  <script>
    const key = 'nostalgia-iframe-clicks';
    let n = Number(localStorage.getItem(key) || '0');
    const b = document.getElementById('b');
    const draw = () => { b.textContent = 'Cliques: ' + n; };
    b.onclick = () => { n += 1; localStorage.setItem(key, String(n)); draw(); };
    draw();
  </script>
</body>
</html>
"""

STREAM_HTML = """<!doctype html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <title>Streaming remoto</title>
  <style>
    html, body { margin: 0; height: 100%; background: #0b0d12; color: #dce6f5; font-family: Tahoma, sans-serif; }
    main { padding: 16px; max-width: 640px; }
    code { color: #9cf; }
    video { width: 100%; background: #000; min-height: 180px; }
  </style>
</head>
<body>
  <main>
    <h1>Adaptador de streaming</h1>
    <p>Esta janela prepara a execução de jogos em servidor remoto. O cliente local só recebe o vídeo e envia teclado, mouse e gamepad.</p>
    <p>Contrato: <code>RTCPeerConnection</code> + canal de input. Nenhum servidor de streaming está ligado nesta instalação.</p>
    <video id="v" playsinline muted></video>
    <p id="s">Estado: aguardando URL de sessão remota.</p>
  </main>
  <script>
    const status = document.getElementById('s');
    const params = new URLSearchParams(location.search);
    const session = params.get('session');
    if (!session) {
      status.textContent = 'Estado: pronto para receber uma sessão. Informe session= na URL quando o servidor existir.';
    } else if (!window.RTCPeerConnection) {
      status.textContent = 'Estado: este navegador não oferece WebRTC.';
    } else {
      const pc = new RTCPeerConnection();
      pc.ontrack = (event) => { document.getElementById('v').srcObject = event.streams[0]; };
      status.textContent = 'Estado: adaptador WebRTC criado para a sessão ' + session + '. Falta o sinalizador remoto.';
      window.nostalgiaStream = { pc, sendInput(payload) { return payload; } };
    }
  </script>
</body>
</html>
"""


def main() -> None:
    write_dos_bundle()
    write(ROOT / "nes" / "nostalgia.nes", nes_rom())
    write(ROOT / "flash" / "nostalgia.swf", make_swf())
    write(ROOT / "v86" / "boot.img", floppy_image())
    write(ROOT / "wasm" / "pong.html", WASM_HTML)
    write(ROOT / "iframe" / "click.html", IFRAME_HTML)
    write(ROOT / "iframe" / "stream.html", STREAM_HTML)
    write(
        ROOT / "README.txt",
        "Conteudo original ou de dominio do projeto para testar os motores.\n"
        "Nenhum ROM, SWF, ISO ou executavel comercial e distribuido.\n"
        "Jogos protegidos devem ser fornecidos pelo usuario.\n",
    )
    print("generated", ROOT)


if __name__ == "__main__":
    main()
