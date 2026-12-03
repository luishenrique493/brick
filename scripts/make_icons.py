"""Gera os ícones PNG do BRICK sem dependências extras."""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "icons"
BG = (224, 106, 58, 255)
LETTER = (255, 236, 224, 255)


def png(width: int, height: int, pixels: bytearray) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    row = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * row : (y + 1) * row])

    return b"".join(
        [
            b"\x89PNG\r\n\x1a\n",
            chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)),
            chunk(b"IDAT", zlib.compress(bytes(raw), 9)),
            chunk(b"IEND", b""),
        ]
    )


def fill_rect(pixels: bytearray, size: int, x: int, y: int, w: int, h: int, color: tuple[int, int, int, int]) -> None:
    x0 = max(0, x)
    y0 = max(0, y)
    x1 = min(size, x + w)
    y1 = min(size, y + h)
    color_bytes = bytes(color)
    for py in range(y0, y1):
        start = (py * size + x0) * 4
        end = (py * size + x1) * 4
        pixels[start:end] = color_bytes * (x1 - x0)


def make_icon(size: int, padded: bool = False) -> bytes:
    pixels = bytearray(size * size * 4)
    margin = int(size * 0.12) if padded else 0
    fill_rect(pixels, size, margin, margin, size - margin * 2, size - margin * 2, BG)

    s = size / 512
    bars = [
        (150, 110, 70, 292),
        (150, 110, 210, 62),
        (150, 226, 198, 54),
        (150, 340, 210, 62),
        (318, 172, 62, 108),
        (318, 280, 62, 108),
    ]
    for x, y, w, h in bars:
        fill_rect(pixels, size, round(x * s), round(y * s), round(w * s), round(h * s), LETTER)
    return png(size, size, pixels)


def main() -> None:
    ROOT.mkdir(exist_ok=True)
    (ROOT / "icon-192.png").write_bytes(make_icon(192))
    (ROOT / "icon-512.png").write_bytes(make_icon(512))
    (ROOT / "icon-512-maskable.png").write_bytes(make_icon(512, padded=True))
    (ROOT / "apple-touch-icon.png").write_bytes(make_icon(180))
    print("icons ok")


if __name__ == "__main__":
    main()
