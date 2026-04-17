import uuid
from datetime import datetime
from pathlib import Path
from typing import Optional
from collections import defaultdict

from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, Form
from sqlalchemy.orm import Session

from database import get_db
from models import Photo, Album
from schemas import PhotoOut
from utils.image import generate_thumbnail, read_exif_date

router = APIRouter(prefix="/api/photos", tags=["photos"])

UPLOADS_DIR = Path("uploads")
THUMBNAILS_DIR = Path("thumbnails")

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp", "image/heic", "image/heif"}


@router.post("", response_model=list[PhotoOut])
async def upload_photos(
    files: list[UploadFile] = File(...),
    description: Optional[str] = Form(""),
    db: Session = Depends(get_db),
):
    results = []
    for file in files:
        if file.content_type not in ALLOWED_TYPES and not (
            file.filename or "").lower().endswith((".jpg", ".jpeg", ".png", ".gif", ".webp")):
            continue

        ext = Path(file.filename).suffix.lower() or ".jpg"
        unique_name = f"{uuid.uuid4().hex}{ext}"
        file_path = UPLOADS_DIR / unique_name
        thumb_path = THUMBNAILS_DIR / f"{Path(unique_name).stem}.jpg"

        content = await file.read()
        file_path.write_bytes(content)

        taken_at = read_exif_date(file_path) or datetime.utcnow()
        try:
            width, height = generate_thumbnail(file_path, thumb_path)
        except Exception:
            width, height = 0, 0

        photo = Photo(
            filename=unique_name,
            original_name=file.filename,
            taken_at=taken_at,
            size=len(content),
            width=width,
            height=height,
            description=description or "",
        )
        db.add(photo)
        db.commit()
        db.refresh(photo)
        results.append(photo)

    return results


@router.get("/timeline")
def get_timeline(db: Session = Depends(get_db)):
    photos = db.query(Photo).order_by(Photo.taken_at.desc()).all()
    grouped: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))
    for p in photos:
        year = str(p.taken_at.year)
        month = f"{p.taken_at.month:02d}"
        grouped[year][month].append(_photo_dict(p))

    result = []
    for year in sorted(grouped.keys(), reverse=True):
        months = []
        for month in sorted(grouped[year].keys(), reverse=True):
            months.append({"month": month, "photos": grouped[year][month]})
        result.append({"year": year, "months": months})
    return result


@router.get("", response_model=list[PhotoOut])
def list_photos(
    skip: int = 0,
    limit: int = 100,
    album_id: int | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(Photo)
    if album_id is not None:
        query = query.join(Photo.albums).filter(Album.id == album_id)
    return query.order_by(Photo.taken_at.desc()).offset(skip).limit(limit).all()


@router.delete("/{photo_id}")
def delete_photo(photo_id: int, db: Session = Depends(get_db)):
    photo = db.query(Photo).filter(Photo.id == photo_id).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")

    file_path = UPLOADS_DIR / photo.filename
    thumb_path = THUMBNAILS_DIR / f"{Path(photo.filename).stem}.jpg"
    if file_path.exists():
        file_path.unlink()
    if thumb_path.exists():
        thumb_path.unlink()

    db.delete(photo)
    db.commit()
    return {"ok": True}


def _photo_dict(p: Photo) -> dict:
    return {
        "id": p.id,
        "filename": p.filename,
        "original_name": p.original_name,
        "taken_at": p.taken_at.isoformat(),
        "uploaded_at": p.uploaded_at.isoformat(),
        "size": p.size,
        "width": p.width,
        "height": p.height,
        "description": p.description,
    }
