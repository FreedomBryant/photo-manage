import io
from datetime import datetime
from pathlib import Path
from PIL import Image, ExifTags

THUMBNAIL_WIDTH = 400


def generate_thumbnail(src_path: Path, dst_path: Path) -> tuple[int, int]:
    """生成缩略图，返回原图 (width, height)。同时处理 EXIF 旋转。"""
    with Image.open(src_path) as img:
        img = _apply_exif_rotation(img)
        width, height = img.size

        # 生成缩略图
        thumb = img.copy()
        thumb.thumbnail((THUMBNAIL_WIDTH, THUMBNAIL_WIDTH * 2), Image.LANCZOS)
        thumb = thumb.convert("RGB")
        thumb.save(dst_path, "JPEG", quality=85, optimize=True)

    return width, height


def _apply_exif_rotation(img: Image.Image) -> Image.Image:
    try:
        exif = img._getexif()
        if exif is None:
            return img
        orientation_key = next(
            (k for k, v in ExifTags.TAGS.items() if v == "Orientation"), None
        )
        if orientation_key is None:
            return img
        orientation = exif.get(orientation_key)
        rotations = {3: 180, 6: 270, 8: 90}
        if orientation in rotations:
            img = img.rotate(rotations[orientation], expand=True)
    except Exception:
        pass
    return img


def read_exif_date(src_path: Path) -> datetime | None:
    """从 EXIF 读取拍摄日期，失败返回 None。"""
    try:
        with Image.open(src_path) as img:
            exif = img._getexif()
            if exif is None:
                return None
            date_tags = ["DateTimeOriginal", "DateTimeDigitized", "DateTime"]
            tag_map = {v: k for k, v in ExifTags.TAGS.items()}
            for tag_name in date_tags:
                key = tag_map.get(tag_name)
                if key and key in exif:
                    raw = exif[key]
                    try:
                        return datetime.strptime(raw, "%Y:%m:%d %H:%M:%S")
                    except ValueError:
                        continue
    except Exception:
        pass
    return None
