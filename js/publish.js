const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function sanitizeFileName(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9.\-_]/g, "_").replace(/_+/g, "_").slice(0, 60);
}

async function uploadFile(file) {
  const safe = sanitizeFileName(file.name);
  const path = `${currentUser.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safe}`;
  const { error } = await sb.storage.from("product-images").upload(path, file);
  if (error) throw error;
  return sb.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

async function trimVideo(file, start, end) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = "anonymous";

    const cleanup = () => URL.revokeObjectURL(objectUrl);

    video.onloadedmetadata = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(video.videoWidth || 640, 1280);
      canvas.height = Math.min(video.videoHeight || 360, 720);
      const ctx = canvas.getContext("2d");
      const stream = canvas.captureStream(24);
      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" });
      } catch {
        recorder = new MediaRecorder(stream);
      }
      const chunks = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        cleanup();
        const blob = new Blob(chunks, { type: "video/webm" });
        resolve(new File([blob], "trimmed.webm", { type: "video/webm" }));
      };
      recorder.onerror = () => { cleanup(); reject(new Error("Error al recortar")); };

      video.currentTime = start;
      video.onseeked = () => {
        recorder.start();
        const draw = () => {
          if (video.currentTime >= end || video.ended) {
            video.pause();
            recorder.stop();
            return;
          }
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          requestAnimationFrame(draw);
        };
        video.play().then(draw).catch(() => { recorder.stop(); cleanup(); reject(new Error("No se pudo reproducir")); });
      };
    };
    video.onerror = () => { cleanup(); reject(new Error("Video no válido")); };
  });
}

const productForm = document.getElementById("productForm");
const titleEl = document.getElementById("title");
const descriptionEl = document.getElementById("description");
const priceEl = document.getElementById("price");
const categoryEl = document.getElementById("category");
const fileInput = document.getElementById("fileInput");
const dropZone = document.getElementById("dropZone");
const mediaList = document.getElementById("mediaList");
const videoEditor = document.getElementById("videoEditor");
const formMessage = document.getElementById("formMessage");
const submitBtn = document.getElementById("submitBtn");
const myProducts = document.getElementById("myProducts");
const userNameEl = document.getElementById("userName");
const logoutBtn = document.getElementById("logoutBtn");

const editModal = document.getElementById("editModal");
const editForm = document.getElementById("editForm");
const editId = document.getElementById("editId");
const editTitle = document.getElementById("editTitle");
const editDescription = document.getElementById("editDescription");
const editPrice = document.getElementById("editPrice");
const editCategory = document.getElementById("editCategory");
const editMediaList = document.getElementById("editMediaList");
const editDropZone = document.getElementById("editDropZone");
const editFileInput = document.getElementById("editFileInput");
const editVideoEditor = document.getElementById("editVideoEditor");
const editMessage = document.getElementById("editMessage");
const closeEdit = document.getElementById("closeEdit");

let currentUser = null;
let mediaItems = [];
let editMedia = [];

function showSpinner(el, text = "Cargando...") {
  el.innerHTML = `<div style="display:flex;align-items:center;gap:10px;"><div class="spinner"></div><span>${text}</span></div>`;
}

const spinnerStyle = document.createElement("style");
spinnerStyle.textContent = `
.spinner { width:18px; height:18px; border:2px solid #e5e7eb; border-top-color:#00A86B; border-radius:50%; animation:spin 0.8s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }
.timeline { position:relative; height:48px; background:#1f2937; border-radius:6px; margin:12px 0; user-select:none; overflow:hidden; }
.timeline-bar { position:absolute; top:0; height:100%; background:rgba(0,168,107,0.35); border-left:3px solid #00A86B; border-right:3px solid #00A86B; }
.handle { position:absolute; top:0; width:14px; height:100%; background:#00A86B; cursor:ew-resize; z-index:2; }
.handle::after { content:''; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:2px; height:16px; background:white; border-radius:1px; }
.filmstrip { display:flex; height:100%; }
.filmstrip .frame { flex:1; background:#374151; border-right:1px solid #1f2937; }
`;
document.head.appendChild(spinnerStyle);

async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.href = "index.html"; return; }
  currentUser = session.user;
  const { data: p } = await sb.from("profiles").select("full_name").eq("id", currentUser.id).single();
  if (userNameEl) userNameEl.textContent = p?.full_name || "Usuario";
  loadMyProducts();
}

function createTimeline(container, file, onChange) {
  const url = URL.createObjectURL(file);
  container.classList.remove("hidden");
  container.innerHTML = `
    <video src="${url}" controls style="width:100%; max-height:180px; border-radius:8px;" id="pv"></video>
    <div class="timeline" id="tl">
      <div class="filmstrip" id="fs"></div>
      <div class="timeline-bar" id="bar"></div>
      <div class="handle" id="hStart" style="left:0;"></div>
      <div class="handle" id="hEnd" style="right:0;"></div>
    </div>
    <div style="display:flex; justify-content:space-between; font-size:13px; margin-top:4px;">
      <span id="durLabel">0s – 90s</span>
      <span id="selLabel">Seleccionado: 90s</span>
    </div>
  `;

  const video = container.querySelector("#pv");
  const tl = container.querySelector("#tl");
  const bar = container.querySelector("#bar");
  const hStart = container.querySelector("#hStart");
  const hEnd = container.querySelector("#hEnd");
  const durLabel = container.querySelector("#durLabel");
  const selLabel = container.querySelector("#selLabel");
  const fs = container.querySelector("#fs");

  let duration = 90;
  let start = 0;
  let end = 90;

  video.onloadedmetadata = () => {
    duration = Math.min(video.duration, 120);
    end = Math.min(duration, 90);
    for (let i = 0; i < 10; i++) fs.innerHTML += `<div class="frame"></div>`;
    updateUI();
    onChange(start, end);
  };

  function updateUI(seekTo) {
    const w = tl.offsetWidth;
    const left = (start / duration) * w;
    const right = (end / duration) * w;
    bar.style.left = left + "px";
    bar.style.width = (right - left) + "px";
    hStart.style.left = left + "px";
    hEnd.style.left = (right - 14) + "px";
    durLabel.textContent = `${Math.floor(start)}s – ${Math.floor(end)}s`;
    selLabel.textContent = `Seleccionado: ${Math.floor(end - start)}s`;
    if (seekTo !== undefined && video.readyState >= 1) {
      video.currentTime = seekTo;
    }
  }

  function makeDraggable(handle, isStart) {
    let dragging = false;
    handle.onmousedown = (e) => { dragging = true; e.preventDefault(); };
    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const rect = tl.getBoundingClientRect();
      let ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      let t = ratio * duration;
      if (isStart) {
        start = Math.min(t, end - 15);
        start = Math.max(0, start);
        updateUI(start);
      } else {
        end = Math.max(t, start + 15);
        end = Math.min(duration, end);
        updateUI(end);
      }
      if (end - start > 90) {
        if (isStart) { start = end - 90; updateUI(start); }
        else { end = start + 90; updateUI(end); }
      }
      onChange(start, end);
    });
    window.addEventListener("mouseup", () => dragging = false);
  }

  makeDraggable(hStart, true);
  makeDraggable(hEnd, false);

  container._cleanup = () => URL.revokeObjectURL(url);
}

dropZone.onclick = () => fileInput.click();
dropZone.ondragover = (e) => { e.preventDefault(); dropZone.classList.add("dragover"); };
dropZone.ondragleave = () => dropZone.classList.remove("dragover");
dropZone.ondrop = (e) => { e.preventDefault(); dropZone.classList.remove("dragover"); handleFiles(e.dataTransfer.files); };
fileInput.onchange = () => handleFiles(fileInput.files);

function handleFiles(files) {
  const remaining = 10 - mediaItems.length;
  if (remaining <= 0) {
    alert("Máximo 10 medios por publicación");
    return;
  }
  const toAdd = Array.from(files).slice(0, remaining);
  for (const file of toAdd) {
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => {
        mediaItems.push({ type: "image", file, preview: e.target.result });
        renderMedia();
      };
      reader.readAsDataURL(file);
    } else if (file.type.startsWith("video/")) {
      const item = { type: "video", file, start: 0, end: 90 };
      mediaItems.push(item);
      createTimeline(videoEditor, file, (s, e) => { item.start = s; item.end = e; });
      renderMedia();
    }
  }
}

function renderMedia() {
  mediaList.innerHTML = mediaItems.map((m, i) => `
    <div class="media-item" style="cursor:${m.type==='video'?'pointer':'default'};" ${m.type==='video' ? `onclick="selectVideoForTrim(${i})"` : ''}>
      <div class="order">${i + 1}</div>
      ${m.type === "image" ? `<img src="${m.preview}">` : `<div style="width:64px;height:64px;background:#111;border-radius:6px;display:flex;align-items:center;justify-content:center;color:white;font-size:11px;">VIDEO</div>`}
      <div class="info">${m.type === "image" ? "Imagen" : `Video (${Math.floor((m.end||90)-(m.start||0))}s)`}</div>
      <button type="button" class="remove" onclick="event.stopPropagation(); removeMedia(${i})">×</button>
    </div>
  `).join("");
}

window.selectVideoForTrim = function(index) {
  const item = mediaItems[index];
  if (item.type !== "video") return;
  if (videoEditor._cleanup) videoEditor._cleanup();
  createTimeline(videoEditor, item.file, (s, e) => { item.start = s; item.end = e; renderMedia(); });
};

window.removeMedia = (i) => {
  const item = mediaItems[i];
  if (item.type === "video" && videoEditor._cleanup) videoEditor._cleanup();
  mediaItems.splice(i, 1);
  if (!mediaItems.some(m => m.type === "video")) videoEditor.classList.add("hidden");
  renderMedia();
};

async function loadMyProducts() {
  const { data } = await sb.from("products").select("*").eq("seller_id", currentUser.id).order("created_at", { ascending: false });
  if (!data?.length) { myProducts.innerHTML = "<p style='color:#6B7280;'>No tienes productos aún.</p>"; return; }
  myProducts.innerHTML = data.map(p => `
    <div class="product-card">
      ${p.images?.[0] ? `<img src="${p.images[0]}" style="width:64px;height:64px;object-fit:cover;border-radius:8px;">` : (p.video_url ? `<video src="${p.video_url}" style="width:64px;height:64px;object-fit:cover;border-radius:8px;" muted></video>` : `<div style="width:64px;height:64px;background:#eee;border-radius:8px;"></div>`)}
      <div style="flex:1;"><strong>${p.title}</strong><div style="font-size:13px;color:#6B7280;">$${Number(p.price).toFixed(2)}</div></div>
      <button type="button" onclick="openEdit('${p.id}')" class="btn btn-outline" style="padding:6px 12px;font-size:13px;">Editar</button>
      <button type="button" onclick="del('${p.id}')" style="background:none;border:none;color:#DC2626;cursor:pointer;">Eliminar</button>
    </div>
  `).join("");
}

window.del = async (id) => { if (confirm("¿Eliminar?")) { await sb.from("products").delete().eq("id", id); loadMyProducts(); } };

window.openEdit = async (id) => {
  const { data } = await sb.from("products").select("*").eq("id", id).single();
  if (!data) return;
  editId.value = data.id;
  editTitle.value = data.title;
  editDescription.value = data.description || "";
  editPrice.value = data.price;
  editCategory.value = data.category;
  editMedia = (data.images || []).map(url => ({ type: "image", url, isNew: false }));
  if (data.videos && data.videos.length) {
    data.videos.forEach(url => editMedia.push({ type: "video", url, isNew: false }));
  } else if (data.video_url) {
    editMedia.push({ type: "video", url: data.video_url, isNew: false });
  }
  renderEditMedia();
  editVideoEditor.classList.add("hidden");
  editMessage.textContent = "";
  editModal.classList.add("show");
};

function renderEditMedia() {
  editMediaList.innerHTML = editMedia.map((m, i) => `
    <div class="media-item" style="cursor:${m.type==='video' && m.isNew ? 'pointer' : 'default'};" ${m.type==='video' && m.isNew ? `onclick="selectEditVideo(${i})"` : ''}>
      <div class="order">${i + 1}</div>
      ${m.type === "image" ? `<img src="${m.url || m.preview}">` : `<div style="width:64px;height:64px;background:#111;border-radius:6px;display:flex;align-items:center;justify-content:center;color:white;font-size:11px;">VIDEO</div>`}
      <div class="info">${m.type === "image" ? "Imagen" : "Video"}</div>
      <button type="button" class="remove" onclick="event.stopPropagation(); removeEdit(${i})">×</button>
    </div>
  `).join("");
}

window.selectEditVideo = function(index) {
  const item = editMedia[index];
  if (item.type !== "video" || !item.isNew) return;
  if (editVideoEditor._cleanup) editVideoEditor._cleanup();
  createTimeline(editVideoEditor, item.file, (s, e) => { item.start = s; item.end = e; });
};

window.removeEdit = (i) => { editMedia.splice(i, 1); renderEditMedia(); };

editDropZone.onclick = () => editFileInput.click();
editFileInput.onchange = () => {
  for (const file of editFileInput.files) {
    if (file.type.startsWith("image/")) {
      const r = new FileReader();
      r.onload = (e) => { editMedia.push({ type: "image", file, preview: e.target.result, isNew: true }); renderEditMedia(); };
      r.readAsDataURL(file);
    } else if (file.type.startsWith("video/")) {
      const item = { type: "video", file, isNew: true, start: 0, end: 90 };
      editMedia.push(item);
      createTimeline(editVideoEditor, file, (s, e) => { item.start = s; item.end = e; });
      renderEditMedia();
    }
  }
};

closeEdit.onclick = () => editModal.classList.remove("show");
editModal.onclick = (e) => { if (e.target === editModal) editModal.classList.remove("show"); };

editForm.onsubmit = async (e) => {
  e.preventDefault();
  showSpinner(editMessage, "Cargando...");
  try {
    const images = [];
    const videoUrls = [];
    for (const m of editMedia) {
      if (m.type === "image") {
        images.push(m.isNew ? await uploadFile(m.file) : m.url);
      } else if (m.type === "video") {
        if (m.isNew) {
          showSpinner(editMessage, "Cargando...");
          const trimmed = await trimVideo(m.file, m.start || 0, m.end || 90);
          videoUrls.push(await uploadFile(trimmed));
        } else {
          videoUrls.push(m.url);
        }
      }
    }
    const { error } = await sb.from("products").update({
      title: editTitle.value.trim(),
      description: editDescription.value.trim(),
      price: parseFloat(editPrice.value),
      category: editCategory.value,
      images,
      video_url: videoUrls[0] || null,
      videos: videoUrls
    }).eq("id", editId.value);
    if (error) throw error;
    editMessage.textContent = "Guardado correctamente";
    editMessage.style.color = "#00A86B";
    setTimeout(() => { editModal.classList.remove("show"); loadMyProducts(); }, 600);
  } catch (err) {
    editMessage.textContent = err.message || "Error";
    editMessage.style.color = "#DC2626";
  }
};

productForm.onsubmit = async (e) => {
  e.preventDefault();
  if (!mediaItems.length) { formMessage.textContent = "Agrega al menos un archivo"; formMessage.style.color = "#DC2626"; return; }
  showSpinner(formMessage, "Cargando...");
  submitBtn.disabled = true;
  try {
    const images = [];
    const videoUrls = [];
    for (const m of mediaItems) {
      if (m.type === "image") {
        images.push(await uploadFile(m.file));
      } else if (m.type === "video") {
        showSpinner(formMessage, "Cargando...");
        const trimmed = await trimVideo(m.file, m.start || 0, m.end || 90);
        videoUrls.push(await uploadFile(trimmed));
      }
    }
    const { error } = await sb.from("products").insert({
      seller_id: currentUser.id,
      title: titleEl.value.trim(),
      description: descriptionEl.value.trim(),
      price: parseFloat(priceEl.value),
      category: categoryEl.value,
      images,
      video_url: videoUrls[0] || null,
      videos: videoUrls,
      status: "active"
    });
    if (error) throw error;
    formMessage.textContent = "Publicado correctamente";
    formMessage.style.color = "#00A86B";
    productForm.reset();
    mediaItems = [];
    mediaList.innerHTML = "";
    if (videoEditor._cleanup) videoEditor._cleanup();
    videoEditor.classList.add("hidden");
    loadMyProducts();
  } catch (err) {
    formMessage.textContent = err.message || "Error al publicar";
    formMessage.style.color = "#DC2626";
  } finally {
    submitBtn.disabled = false;
  }
};

logoutBtn.onclick = async () => { await sb.auth.signOut(); location.href = "index.html"; };

init();
