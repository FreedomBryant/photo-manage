from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class PhotoBase(BaseModel):
    description: Optional[str] = ""


class PhotoOut(PhotoBase):
    id: int
    filename: str
    original_name: str
    taken_at: datetime
    uploaded_at: datetime
    size: int
    width: int
    height: int

    model_config = {"from_attributes": True}


class AlbumCreate(BaseModel):
    name: str
    description: Optional[str] = ""


class AlbumUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    cover_photo_id: Optional[int] = None


class AlbumOut(BaseModel):
    id: int
    name: str
    description: str
    cover_photo_id: Optional[int]
    created_at: datetime
    photo_count: int = 0
    cover_url: Optional[str] = None

    model_config = {"from_attributes": True}


class AlbumDetail(AlbumOut):
    photos: list[PhotoOut] = []
