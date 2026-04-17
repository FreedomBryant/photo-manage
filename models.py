from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Table
from sqlalchemy.orm import relationship
from database import Base

album_photo = Table(
    "album_photo",
    Base.metadata,
    Column("album_id", Integer, ForeignKey("albums.id"), primary_key=True),
    Column("photo_id", Integer, ForeignKey("photos.id"), primary_key=True),
)


class Photo(Base):
    __tablename__ = "photos"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, unique=True, nullable=False)
    original_name = Column(String, nullable=False)
    taken_at = Column(DateTime, nullable=False)
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    size = Column(Integer)
    width = Column(Integer)
    height = Column(Integer)
    description = Column(String, default="")

    albums = relationship("Album", secondary=album_photo, back_populates="photos")


class Album(Base):
    __tablename__ = "albums"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(String, default="")
    cover_photo_id = Column(Integer, ForeignKey("photos.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    photos = relationship("Photo", secondary=album_photo, back_populates="albums")
    cover_photo = relationship("Photo", foreign_keys=[cover_photo_id])
