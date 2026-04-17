// ─── State ───────────────────────────────────────────────────────────────────
const state = {
  currentView: 'timeline',
  lightbox: { photos: [], index: 0 },
  currentAlbumId: null,
  selectedFiles: [],
};

// ─── API ───────────────────────────────────────────────────────────────────
const api = {
  async get(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async post(url, body) {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async patch(url, body) {
    const r = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async delete(url) {
    const r = await fetch(url, { method: 'DELETE' });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function thumbUrl(photo) {
  return `/thumbnails/${photo.filename.replace(/\.[^.]+$/, '')}.jpg`;
}
function origUrl(photo) {
  return `/uploads/${photo.filename}`;
}
function formatDate(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function formatMonth(m) {
  const names = ['一月','二月','三月','四月','五月','六月','七月','八月','九月','十月','十一月','十二月'];
  return names[parseInt(m, 10) - 1] || m;
}

// ─── Navigation ──────────────────────────────────────────────────────────────
function navigate(view) {
  state.currentView = view;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`view-${view}`)?.classList.add('active');
  document.querySelector(`.nav-btn[data-view="${view}"]`)?.classList.add('active');

  if (view === 'timeline') loadTimeline();
  if (view === 'albums') loadAlbums();
  if (view === 'upload') loadAlbumSelect();
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => navigate(btn.dataset.view));
});

// ─── Timeline ─────────────────────────────────────────────────────────────────
async function loadTimeline() {
  const content = document.getElementById('timeline-content');
  const empty = document.getElementById('timeline-empty');
  content.innerHTML = '';
  try {
    const groups = await api.get('/api/photos/timeline');
    if (!groups.length) { empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');

    let allPhotos = [];
    groups.forEach(yg => yg.months.forEach(mg => allPhotos = allPhotos.concat(mg.photos)));

    groups.forEach(yg => {
      const yearEl = document.createElement('div');
      yearEl.className = 'year-group';
      yearEl.innerHTML = `<div class="year-label">${yg.year}</div>`;

      yg.months.forEach(mg => {
        const monthEl = document.createElement('div');
        monthEl.className = 'month-group';
        monthEl.innerHTML = `<div class="month-label">${formatMonth(mg.month)}</div>`;
        const grid = document.createElement('div');
        grid.className = 'photos-grid';
        mg.photos.forEach(p => {
          grid.appendChild(makeThumb(p, allPhotos));
        });
        monthEl.appendChild(grid);
        yearEl.appendChild(monthEl);
      });
      content.appendChild(yearEl);
    });
  } catch (e) {
    content.innerHTML = `<p style="color:red">加载失败: ${e.message}</p>`;
  }
}

function makeThumb(photo, photoList, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'photo-thumb';
  if (opts.selectable) wrap.classList.add('selectable-item');

  const img = document.createElement('img');
  img.src = thumbUrl(photo);
  img.alt = photo.original_name;
  img.loading = 'lazy';
  wrap.appendChild(img);

  // 悬停遮罩
  const overlay = document.createElement('div');
  overlay.className = 'thumb-overlay';
  if (!opts.noDelete) {
    const delBtn = document.createElement('button');
    delBtn.className = 'thumb-del';
    delBtn.textContent = '✕';
    delBtn.title = '删除';
    delBtn.addEventListener('click', async e => {
      e.stopPropagation();
      if (!confirm(`确定删除「${photo.original_name}」？`)) return;
      await api.delete(`/api/photos/${photo.id}`);
      wrap.remove();
    });
    overlay.appendChild(delBtn);
  }
  wrap.appendChild(overlay);

  wrap.addEventListener('click', () => {
    if (opts.onSelect) { opts.onSelect(photo, wrap); return; }
    openLightbox(photoList, photoList.findIndex(p => p.id === photo.id));
  });
  return wrap;
}

// ─── Lightbox ─────────────────────────────────────────────────────────────────
function openLightbox(photos, index) {
  state.lightbox.photos = photos;
  state.lightbox.index = index;
  renderLightbox();
  document.getElementById('lightbox').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
function closeLightbox() {
  document.getElementById('lightbox').classList.add('hidden');
  document.body.style.overflow = '';
}
function renderLightbox() {
  const { photos, index } = state.lightbox;
  const p = photos[index];
  document.getElementById('lb-img').src = origUrl(p);
  document.getElementById('lb-name').textContent = p.original_name;
  document.getElementById('lb-date').textContent = formatDate(p.taken_at);
  document.getElementById('lb-counter').textContent = `${index + 1} / ${photos.length}`;
}
function lbStep(dir) {
  const { photos } = state.lightbox;
  state.lightbox.index = (state.lightbox.index + dir + photos.length) % photos.length;
  renderLightbox();
}

document.querySelector('.lb-close').addEventListener('click', closeLightbox);
document.querySelector('.lb-prev').addEventListener('click', () => lbStep(-1));
document.querySelector('.lb-next').addEventListener('click', () => lbStep(1));
document.querySelector('.lightbox-backdrop').addEventListener('click', closeLightbox);
document.addEventListener('keydown', e => {
  if (document.getElementById('lightbox').classList.contains('hidden')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') lbStep(-1);
  if (e.key === 'ArrowRight') lbStep(1);
});

// ─── Albums ───────────────────────────────────────────────────────────────────
async function loadAlbums() {
  const grid = document.getElementById('albums-grid');
  const empty = document.getElementById('albums-empty');
  const detail = document.getElementById('album-detail');
  grid.innerHTML = '';
  detail.classList.add('hidden');
  document.getElementById('albums-grid').closest('.view') && (document.getElementById('albums-grid').style.display = '');
  document.querySelector('.albums-header').style.display = '';

  try {
    const albums = await api.get('/api/albums');
    if (!albums.length) { empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');

    albums.forEach(album => {
      const card = document.createElement('div');
      card.className = 'album-card';
      const coverHtml = album.cover_url
        ? `<img class="album-cover" src="${album.cover_url}" alt="${album.name}">`
        : `<div class="album-cover-placeholder">相册</div>`;
      card.innerHTML = `
        ${coverHtml}
        <div class="album-info">
          <h3>${album.name}</h3>
          <p>${album.photo_count} 张照片</p>
        </div>`;
      card.addEventListener('click', () => openAlbum(album));
      grid.appendChild(card);
    });
  } catch (e) {
    grid.innerHTML = `<p style="color:red">加载失败: ${e.message}</p>`;
  }
}

async function openAlbum(album) {
  state.currentAlbumId = album.id;
  document.querySelector('.albums-header').style.display = 'none';
  document.getElementById('albums-grid').style.display = 'none';
  document.getElementById('albums-empty').classList.add('hidden');

  const detail = document.getElementById('album-detail');
  detail.classList.remove('hidden');
  document.getElementById('album-detail-name').textContent = album.name;

  await refreshAlbumDetail();
}

async function refreshAlbumDetail() {
  const grid = document.getElementById('album-photos-grid');
  const empty = document.getElementById('album-empty');
  grid.innerHTML = '';
  try {
    const data = await api.get(`/api/albums/${state.currentAlbumId}`);
    document.getElementById('album-detail-name').textContent = data.name;
    if (!data.photos.length) { empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    data.photos.forEach(p => {
      const el = makeThumb(p, data.photos, {
        noDelete: true,
      });
      // 额外：从相册移除
      const overlay = el.querySelector('.thumb-overlay');
      const removeBtn = document.createElement('button');
      removeBtn.className = 'thumb-del';
      removeBtn.textContent = '✕';
      removeBtn.title = '从相册移除';
      removeBtn.style.marginRight = '4px';
      removeBtn.addEventListener('click', async e => {
        e.stopPropagation();
        await api.delete(`/api/albums/${state.currentAlbumId}/photos/${p.id}`);
        await refreshAlbumDetail();
      });
      overlay.prepend(removeBtn);
      grid.appendChild(el);
    });
  } catch (e) {
    grid.innerHTML = `<p style="color:red">加载失败: ${e.message}</p>`;
  }
}

document.getElementById('btn-back-albums').addEventListener('click', () => {
  state.currentAlbumId = null;
  loadAlbums();
});

document.getElementById('btn-delete-album').addEventListener('click', async () => {
  if (!confirm('确定删除这个相册吗？（照片不会被删除）')) return;
  await api.delete(`/api/albums/${state.currentAlbumId}`);
  state.currentAlbumId = null;
  loadAlbums();
});

// 新建相册
document.getElementById('btn-create-album').addEventListener('click', () => {
  document.getElementById('album-name-input').value = '';
  document.getElementById('album-desc-input').value = '';
  document.getElementById('modal-album').classList.remove('hidden');
});
document.getElementById('btn-modal-cancel').addEventListener('click', () => {
  document.getElementById('modal-album').classList.add('hidden');
});
document.getElementById('btn-modal-confirm').addEventListener('click', async () => {
  const name = document.getElementById('album-name-input').value.trim();
  if (!name) { alert('请输入相册名称'); return; }
  const desc = document.getElementById('album-desc-input').value.trim();
  await api.post('/api/albums', { name, description: desc });
  document.getElementById('modal-album').classList.add('hidden');
  loadAlbums();
});

// 添加照片到相册
document.getElementById('btn-add-to-album').addEventListener('click', async () => {
  const grid = document.getElementById('add-photos-grid');
  grid.innerHTML = '';
  const photos = await api.get('/api/photos?limit=200');
  // 获取已在相册中的照片 id
  const albumData = await api.get(`/api/albums/${state.currentAlbumId}`);
  const inAlbum = new Set(albumData.photos.map(p => p.id));
  const selected = new Set();

  photos.forEach(p => {
    const el = makeThumb(p, photos, {
      noDelete: true,
      onSelect(photo, wrap) {
        if (inAlbum.has(photo.id)) return; // 已在相册中，忽略
        if (selected.has(photo.id)) {
          selected.delete(photo.id);
          wrap.classList.remove('selected');
        } else {
          selected.add(photo.id);
          wrap.classList.add('selected');
        }
      }
    });
    if (inAlbum.has(p.id)) {
      el.classList.add('selected');
      el.style.opacity = '.5';
      el.title = '已在相册中';
    }
    grid.appendChild(el);
  });

  document.getElementById('modal-add-photos').classList.remove('hidden');

  document.getElementById('btn-add-photos-confirm').onclick = async () => {
    if (!selected.size) { alert('请选择照片'); return; }
    await api.post(`/api/albums/${state.currentAlbumId}/photos`, [...selected]);
    document.getElementById('modal-add-photos').classList.add('hidden');
    await refreshAlbumDetail();
  };
});
document.getElementById('btn-add-photos-cancel').addEventListener('click', () => {
  document.getElementById('modal-add-photos').classList.add('hidden');
});

// ─── Upload ───────────────────────────────────────────────────────────────────
async function loadAlbumSelect() {
  const sel = document.getElementById('upload-album-select');
  sel.innerHTML = '<option value="">不加入相册</option>';
  const albums = await api.get('/api/albums');
  albums.forEach(a => {
    const opt = document.createElement('option');
    opt.value = a.id;
    opt.textContent = a.name;
    sel.appendChild(opt);
  });
}

const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const previewEl = document.getElementById('upload-preview');
const submitBtn = document.getElementById('btn-upload-submit');

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  addFiles([...e.dataTransfer.files]);
});
fileInput.addEventListener('change', () => addFiles([...fileInput.files]));

function addFiles(files) {
  files.filter(f => f.type.startsWith('image/')).forEach(f => {
    if (!state.selectedFiles.find(s => s.name === f.name && s.size === f.size)) {
      state.selectedFiles.push(f);
    }
  });
  renderPreview();
}

function renderPreview() {
  if (!state.selectedFiles.length) {
    previewEl.classList.add('hidden');
    submitBtn.classList.add('hidden');
    return;
  }
  previewEl.classList.remove('hidden');
  submitBtn.classList.remove('hidden');
  previewEl.innerHTML = '';
  state.selectedFiles.forEach((f, i) => {
    const item = document.createElement('div');
    item.className = 'preview-item';
    const img = document.createElement('img');
    img.src = URL.createObjectURL(f);
    const rm = document.createElement('button');
    rm.className = 'preview-remove';
    rm.textContent = '✕';
    rm.addEventListener('click', () => {
      state.selectedFiles.splice(i, 1);
      renderPreview();
    });
    item.appendChild(img);
    item.appendChild(rm);
    previewEl.appendChild(item);
  });
}

submitBtn.addEventListener('click', async () => {
  if (!state.selectedFiles.length) return;
  const albumId = document.getElementById('upload-album-select').value;
  const progressWrap = document.getElementById('upload-progress');
  const fill = document.getElementById('progress-fill');
  const text = document.getElementById('progress-text');
  progressWrap.classList.remove('hidden');
  submitBtn.disabled = true;

  const total = state.selectedFiles.length;
  let done = 0;
  const uploadedIds = [];

  for (const file of state.selectedFiles) {
    const fd = new FormData();
    fd.append('files', file);
    try {
      const res = await fetch('/api/photos', { method: 'POST', body: fd });
      if (res.ok) {
        const photos = await res.json();
        photos.forEach(p => uploadedIds.push(p.id));
      }
    } catch {}
    done++;
    fill.style.width = `${Math.round(done / total * 100)}%`;
    text.textContent = `已上传 ${done} / ${total}`;
  }

  // 加入相册
  if (albumId && uploadedIds.length) {
    await api.post(`/api/albums/${albumId}/photos`, uploadedIds);
  }

  text.textContent = `上传完成！共 ${uploadedIds.length} 张`;
  state.selectedFiles = [];
  fileInput.value = '';
  renderPreview();
  submitBtn.disabled = false;

  setTimeout(() => {
    progressWrap.classList.add('hidden');
    fill.style.width = '0';
  }, 2000);
});

// ─── Init ─────────────────────────────────────────────────────────────────────
navigate('timeline');
