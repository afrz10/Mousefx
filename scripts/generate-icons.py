"""Generate crisp, minimalist MOUSEFX desktop and tray icons."""
import os
from PIL import Image, ImageDraw

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "resources")
os.makedirs(OUT_DIR, exist_ok=True)


def draw_mousefx_icon(size: int = 2048, tray: bool = False) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    if not tray:
        # Outer dark tile with subtle chamfered border
        pad = int(size * 0.045)
        radius = int(size * 0.22)
        draw.rounded_rectangle(
            [pad, pad, size - pad, size - pad],
            radius=radius,
            fill=(11, 12, 16, 255),
            outline=(52, 56, 68, 255),
            width=max(2, int(size * 0.014)),
        )
        # Inner subtle dark surface elevation
        in_pad = int(size * 0.085)
        in_rad = int(size * 0.185)
        draw.rounded_rectangle(
            [in_pad, in_pad, size - in_pad, size - in_pad],
            radius=in_rad,
            fill=(17, 19, 24, 255),
            outline=(38, 42, 52, 200),
            width=max(1, int(size * 0.007)),
        )

    cx = size / 2
    mw = size * (0.43 if not tray else 0.60)
    mh = size * (0.64 if not tray else 0.84)
    top = size * (0.18 if not tray else 0.08)
    bottom = top + mh
    left = cx - mw / 2
    right = cx + mw / 2
    r_shell = mw / 2
    stroke_w = max(2, int(size * (0.026 if not tray else 0.072)))

    # Draw mouse interior onto a clipped mask layer so seams never protrude
    mask = Image.new("L", (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle([left, top, right, bottom], radius=r_shell, fill=255)

    interior = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    idraw = ImageDraw.Draw(interior)
    idraw.rounded_rectangle(
        [left, top, right, bottom],
        radius=r_shell,
        fill=(22, 24, 31, 255) if not tray else (18, 20, 26, 255),
    )

    # Subtle top-half lighting plane
    split_y = top + mh * 0.37
    idraw.rectangle([left, top, right, split_y], fill=(28, 31, 40, 255))

    # Crisp internal seam lines (clipped cleanly inside shell mask)
    seam_w = max(2, int(size * (0.016 if not tray else 0.055)))
    seam_col = (88, 96, 114, 255)
    idraw.line([(left, split_y), (right, split_y)], fill=seam_col, width=seam_w)
    idraw.line([(cx, top), (cx, split_y)], fill=seam_col, width=seam_w)

    # Composite clipped interior onto canvas
    img.paste(interior, (0, 0), mask)

    # Outer sleek shell border
    draw.rounded_rectangle(
        [left, top, right, bottom],
        radius=r_shell,
        fill=None,
        outline=(236, 238, 242, 255),
        width=stroke_w,
    )

    # Accent scroll wheel capsule (restrained steel blue)
    wheel_w = mw * 0.17
    wheel_h = mh * 0.19
    wheel_top = top + mh * 0.105
    draw.rounded_rectangle(
        [cx - wheel_w / 2, wheel_top, cx + wheel_w / 2, wheel_top + wheel_h],
        radius=wheel_w / 2,
        fill=(59, 130, 246, 255),
    )

    # Minimal palm chevron & DPI dot (for desktop icon)
    if not tray:
        dot_r = size * 0.015
        dot_y = top + mh * 0.455
        draw.ellipse(
            [cx - dot_r, dot_y - dot_r, cx + dot_r, dot_y + dot_r],
            fill=(228, 231, 236, 255),
        )

        ey = top + mh * 0.70
        ew = mw * 0.22
        eh = mh * 0.095
        chev_w = max(2, int(size * 0.025))
        pts = [(cx - ew, ey + eh * 0.55), (cx, ey - eh * 0.45), (cx + ew, ey + eh * 0.55)]
        draw.line(pts, fill=(59, 130, 246, 255), width=chev_w, joint="curve")
        # Rounded endcaps
        cap_r = chev_w / 2.0
        for px, py in [pts[0], pts[2]]:
            draw.ellipse([px - cap_r, py - cap_r, px + cap_r, py + cap_r], fill=(59, 130, 246, 255))

    return img


def main() -> None:
    master = draw_mousefx_icon(2048, tray=False)
    icon_png = master.resize((512, 512), Image.Resampling.LANCZOS)
    icon_png.save(os.path.join(OUT_DIR, "icon.png"))

    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    master.save(os.path.join(OUT_DIR, "icon.ico"), format="ICO", sizes=ico_sizes)

    tray_master = draw_mousefx_icon(512, tray=True)
    tray_png = tray_master.resize((32, 32), Image.Resampling.LANCZOS)
    tray_png.save(os.path.join(OUT_DIR, "tray.png"))

    print("Regenerated icons in", OUT_DIR)


if __name__ == "__main__":
    main()
