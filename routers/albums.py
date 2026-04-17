from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session

from database import get_db
from models import Album, Photo
from schemas import AlbumCreate, AlbumUpdate, AlbumOut, AlbumDetail, PhotoOut

router = APIRouter(prefix="/api/albums", tags=["albums"])


def _album_out(album: Album) -> dict:
    cover_url = None
    if album.cover_photo_id:
        cover_photo = album.cover_photo
        if cover_photo:
            stem = Path(cover_photo.filename).stem
            cover_url = f"/thumbnails/{stem}.jpg"
    elif album.photos:
        stem = Path(album.photos[0].filename).stem
        cover_url = f"/thumbnails/{stem}.jpg"

    return {
        "id": album.id,
        "name": album.name,
        "description": album.description,
        "cover_photo_id": album.cover_photo_id,
        "created_at": album.created_at,
        "photo_count": len(album.photos),
        "cover_url": cover_url,
    }


@router.post("", response_model=AlbumOut)
def create_album(data: AlbumCreate, db: Session = Depends(get_db)):
    album = Album(name=data.name, description=data.description or "")
    db.add(album)
    db.commit()
    db.refresh(album)
    return _album_out(album)


@router.get("", response_model=list[AlbumOut])
def list_albums(db: Session = Depends(get_db)):
    albums = db.query(Album).order_by(Album.created_at.desc()).all()
    return [_album_out(a) for a in albums]


@router.get("/{album_id}")
def get_album(album_id: int, db: Session = Depends(get_db)):
    album = db.query(Album).filter(Album.id == album_id).first()
    if not album:
        raise HTTPException(status_code=404, detail="Album not found")
    out = _album_out(album)
    out["photos"] = [
        {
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
        for p in sorted(album.photos, key=lambda x: x.taken_at, reverse=True)
    ]
    return out


@router.patch("/{album_id}", response_model=AlbumOut)
def update_album(album_id: int, data: AlbumUpdate, db: Session = Depends(get_db)):
    album = db.query(Album).filter(Album.id == album_id).first()
    if not album:
        raise HTTPException(status_code=404, detail="Album not found")
    if data.name is not None:
        album.name = data.name
    if data.description is not None:
        album.description = data.description
    if data.cover_photo_id is not None:
        album.cover_photo_id = data.cover_photo_id
    db.commit()
    db.refresh(album)
    return _album_out(album)


@router.delete("/{album_id}")
def delete_album(album_id: int, db: Session = Depends(get_db)):
    album = db.query(Album).filter(Album.id == album_id).first()
    if not album:
        raise HTTPException(status_code=404, detail="Album not found")
    db.delete(album)
    db.commit()
    return {"ok": True}


@router.post("/{album_id}/photos")
def add_photos_to_album(album_id: int, photo_ids: list[int] = Body(...), db: Session = Depends(get_db)):
    album = db.query(Album).filter(Album.id == album_id).first()
    if not album:
        raise HTTPException(status_code=404, detail="Album not found")
    photos = db.query(Photo).filter(Photo.id.in_(photo_ids)).all()
    for photo in photos:
        if photo not in album.photos:
            album.photos.append(photo)
    db.commit()
    return {"ok": True, "added": len(photos)}


@router.delete("/{album_id}/photos/{photo_id}")
def remove_photo_from_album(album_id: int, photo_id: int, db: Session = Depends(get_db)):
    album = db.query(Album).filter(Album.id == album_id).first()
    if not album:
        raise HTTPException(status_code=404, detail="Album not found")
    photo = db.query(Photo).filter(Photo.id == photo_id).first()
    if photo and photo in album.photos:
        album.photos.remove(photo)
        db.commit()
    return {"ok": True}
