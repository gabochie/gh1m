#!/usr/bin/env python3
"""Generate gh1m PWA icons from the brand palette.

Run from website/:  python3 scripts/generate-icons.py
Requires Pillow (>=10) and Open Sans (shipped in most Linux images).
Icons are committed, so this only needs re-running when the mark changes.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

INK = (6, 30, 26)
CANOPY = (32, 67, 56)
GOLD = (207, 181, 96)
PALE = (172, 196, 185)

FONT_BOLD = "/usr/share/fonts/opensans/OpenSans-ExtraBold.ttf"
FONT_SEMI = "/usr/share/fonts/opensans/OpenSans-SemiBold.ttf"

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
SS = 4  # supersampling factor
CANVAS = 512


def gradient(size: int) -> Image.Image:
    img = Image.new("RGB", (size, size), INK)
    px = img.load()
    for y in range(size):
        t = y / max(1, size - 1)
        color = tuple(round(INK[i] + (CANOPY[i] - INK[i]) * t) for i in range(3))
        for x in range(size):
            px[x, y] = color
    return img


def rounded_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def cedi_monogram(font_size: int) -> Image.Image:
    """Draw a synthetic cedi sign (C + bar) followed by "1m" on a transparent layer.

    Open Sans does not ship U+20B5, so the cedi glyph is drawn from a C plus a
    horizontal bar. Everything is measured from rendered pixels so centring and
    the bar position stay correct at any size.
    """
    box = int(font_size * 3.4)
    layer = Image.new("RGBA", (box, box), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    font = ImageFont.truetype(FONT_BOLD, font_size)
    gap = round(font_size * 0.06)

    c_bbox = draw.textbbox((0, 0), "C", font=font)
    c_width = c_bbox[2] - c_bbox[0]

    scratch = Image.new("RGBA", (box, box), (0, 0, 0, 0))
    ImageDraw.Draw(scratch).text((0, 0), "C", font=font, fill=GOLD)
    pixels = scratch.getbbox()
    if pixels is None:
        raise RuntimeError("could not render cedi glyph")

    c_top = pixels[1] - c_bbox[1]
    c_bottom = pixels[3] - c_bbox[1]
    bar_center = (c_top + c_bottom) / 2
    bar_height = max(2, round(font_size * 0.07))

    draw.text((-c_bbox[0], -c_bbox[1]), "C", font=font, fill=GOLD)
    draw.rectangle(
        (
            pixels[0] - c_width * 0.03,
            bar_center - bar_height / 2,
            pixels[2] + c_width * 0.05,
            bar_center + bar_height / 2,
        ),
        fill=GOLD,
    )

    rest_bbox = draw.textbbox((0, 0), "1m", font=font)
    rest_x = c_width + gap
    draw.text((rest_x - rest_bbox[0], -rest_bbox[1]), "1m", font=font, fill=GOLD)

    bounds = layer.getbbox()
    if bounds is None:
        raise RuntimeError("could not render monogram")
    return layer.crop(bounds)


def draw_mark(size: int, *, maskable: bool) -> Image.Image:
    s = size * SS
    base = gradient(s)
    draw = ImageDraw.Draw(base)

    margin = 0 if maskable else round(s * 0.02)
    radius = 0 if maskable else round(s * 0.23)
    inner = s - margin * 2

    # Thin gold frame (inset so it survives Android/iOS masking).
    frame_inset = round(inner * 0.055)
    draw.rounded_rectangle(
        (
            margin + frame_inset,
            margin + frame_inset,
            s - margin - frame_inset,
            s - margin - frame_inset,
        ),
        radius=max(1, radius - frame_inset),
        outline=GOLD,
        width=max(2, round(s * 0.012)),
    )

    monogram = cedi_monogram(round(inner * (0.34 if maskable else 0.37)))
    mono_x = (s - monogram.width) // 2
    mono_y = round(s * 0.46 - monogram.height / 2)
    base.paste(monogram, (mono_x, mono_y), monogram)

    label_font = ImageFont.truetype(FONT_SEMI, round(inner * 0.082))
    label = "G H 1 M"
    lb = draw.textbbox((0, 0), label, font=label_font)
    label_x = (s - (lb[2] - lb[0])) / 2 - lb[0]
    label_y = mono_y + monogram.height + round(inner * 0.04)
    draw.text((label_x, label_y), label, font=label_font, fill=PALE)

    out = base.resize((size, size), Image.LANCZOS)
    if not maskable:
        out = out.convert("RGBA")
        out.putalpha(rounded_mask(size, radius=round(size * 0.23)))
    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    draw_mark(CANVAS, maskable=False).save(OUT / "icon-512.png", optimize=True)
    draw_mark(192, maskable=False).save(OUT / "icon-192.png", optimize=True)
    draw_mark(CANVAS, maskable=True).save(OUT / "icon-maskable-512.png", optimize=True)

    # iOS ignores transparency and applies its own mask.
    draw_mark(180, maskable=True).save(OUT / "apple-touch-icon.png", optimize=True)
    draw_mark(32, maskable=True).save(OUT / "favicon-32.png", optimize=True)
    draw_mark(16, maskable=True).save(OUT / "favicon-16.png", optimize=True)

    draw_mark(64, maskable=True).save(
        OUT / "favicon.ico",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64)],
    )

    print(f"wrote PWA icons to {OUT}")


if __name__ == "__main__":
    main()
