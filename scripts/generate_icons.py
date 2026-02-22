#!/usr/bin/env python3
"""
NoteMute アイコン生成スクリプト
紫背景に白い「M」文字のシンプルなアイコンを生成する。
出力先: public/icons/icon-{16,48,128}.png

依存: Pillow (pip install Pillow)
"""

import os
import sys

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("Pillow が必要です: pip install Pillow")
    sys.exit(1)

# 出力ディレクトリ
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
OUTPUT_DIR = os.path.join(PROJECT_DIR, "public", "icons")

# アイコンサイズ
SIZES = [16, 48, 128]

# デザイン設定
BG_COLOR = (139, 92, 246)  # 紫（Tailwind violet-500 相当）
TEXT_COLOR = (255, 255, 255)  # 白
CORNER_RADIUS_RATIO = 0.2  # 角丸の半径比率


def create_rounded_rectangle(
    size: int, radius: int, color: tuple[int, int, int]
) -> Image.Image:
    """角丸矩形を生成"""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle(
        [(0, 0), (size - 1, size - 1)],
        radius=radius,
        fill=color,
    )
    return img


def draw_letter(
    img: Image.Image, letter: str, color: tuple[int, int, int], size: int
) -> None:
    """画像の中央に文字を描画"""
    draw = ImageDraw.Draw(img)

    # フォントサイズはアイコンサイズの60%
    font_size = int(size * 0.6)

    try:
        # システムフォントを試す
        font_candidates = [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
            "C:/Windows/Fonts/arial.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
        ]
        font = None
        for path in font_candidates:
            if os.path.exists(path):
                font = ImageFont.truetype(path, font_size)
                break
        if font is None:
            font = ImageFont.load_default()
    except (OSError, IOError):
        font = ImageFont.load_default()

    # テキストのバウンディングボックスを取得して中央揃え
    bbox = draw.textbbox((0, 0), letter, font=font)
    text_width = bbox[2] - bbox[0]
    text_height = bbox[3] - bbox[1]

    x = (size - text_width) / 2 - bbox[0]
    y = (size - text_height) / 2 - bbox[1]

    draw.text((x, y), letter, fill=color, font=font)


def generate_icons() -> None:
    """全サイズのアイコンを生成"""
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    for size in SIZES:
        radius = int(size * CORNER_RADIUS_RATIO)
        img = create_rounded_rectangle(size, radius, BG_COLOR)
        draw_letter(img, "M", TEXT_COLOR, size)

        output_path = os.path.join(OUTPUT_DIR, f"icon-{size}.png")
        img.save(output_path, "PNG")
        print(f"Generated: {output_path} ({size}x{size})")

    print(f"\nAll icons generated in {OUTPUT_DIR}")


if __name__ == "__main__":
    generate_icons()
