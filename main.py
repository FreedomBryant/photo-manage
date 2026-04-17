from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from database import Base, engine
from routers import photos, albums

# 确保目录存在
Path("uploads").mkdir(exist_ok=True)
Path("thumbnails").mkdir(exist_ok=True)

# 创建数据表
Base.metadata.create_all(bind=engine)

app = FastAPI(title="家庭相册", version="1.0.0")

# 路由
app.include_router(photos.router)
app.include_router(albums.router)

# 静态文件：原图和缩略图
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
app.mount("/thumbnails", StaticFiles(directory="thumbnails"), name="thumbnails")

# 前端静态资源
app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
def serve_index():
    return FileResponse("static/index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
