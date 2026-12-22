import { useState } from "react";
import { MAX_PHOTOS, MAX_VIDEO_SECONDS } from "../constants";
import { appendMediaFiles } from "../lib/mediaItems";
import { CategorySelect } from "./CategoryFields";
import DropZone from "./DropZone";
import Spinner from "./Spinner";
import VideoTimeline from "./VideoTimeline";

export default function ProductEditor({
  categories,
  initial,
  submitLabel,
  requirePhoto,
  onSubmit,
}) {
  const [title, setTitle] = useState(initial?.title || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [price, setPrice] = useState(initial?.price ?? "");
  const [category, setCategory] = useState(initial?.category || "ropa");
  const [items, setItems] = useState(initial?.items || []);
  const [activeKey, setActiveKey] = useState(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [busy, setBusy] = useState(false);

  const photos = items.filter((item) => item.type === "image");
  const video = items.find((item) => item.type === "video");
  const activeVideo = items.find((item) => item.key === activeKey && item.type === "video" && item.file);

  async function onAdd(fileList) {
    try {
      const result = await appendMediaFiles(items, fileList);
      setItems(result.items);
      if (result.activeKey) setActiveKey(result.activeKey);
    } catch (err) {
      setMessage(err.message || "No se pudo agregar el archivo");
      setMessageType("error");
    }
  }

  function removeItem(key) {
    setItems((current) => current.filter((item) => item.key !== key));
    if (activeKey === key) setActiveKey(null);
  }

  function movePhoto(key, direction) {
    setItems((current) => {
      const photoIndexes = current
        .map((item, index) => (item.type === "image" ? index : -1))
        .filter((index) => index >= 0);
      const from = current.findIndex((item) => item.key === key);
      const position = photoIndexes.indexOf(from);
      const target = photoIndexes[position + direction];
      if (target == null) return current;
      const next = [...current];
      [next[from], next[target]] = [next[target], next[from]];
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("loading");
    setMessageType("");
    try {
      await onSubmit({ title, description, price, category, items, requirePhoto });
      setMessage("Guardado correctamente");
      setMessageType("success");
      if (!initial?.id) {
        setTitle("");
        setDescription("");
        setPrice("");
        setCategory(categories[0]?.value || "ropa");
        setItems([]);
        setActiveKey(null);
      }
    } catch (err) {
      setMessage(err.message || "No se pudo guardar");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="field">
        <label>Fotos</label>
        <p className="drop-hint">Hasta {MAX_PHOTOS} fotos. Se guardan en WebP y sin datos EXIF. La primera es la portada.</p>
        <DropZone
          title="Arrastra fotos o haz clic para seleccionar"
          hint={`${photos.length}/${MAX_PHOTOS} fotos`}
          accept="image/*"
          onFiles={onAdd}
        />
        {photos.length > 0 && (
          <div className="photo-grid">
            {photos.map((photo, index) => (
              <div className="photo-tile" key={photo.key}>
                <img src={photo.preview || photo.url} alt="" />
                {index === 0 && <span className="cover-badge">Portada</span>}
                <div className="photo-actions">
                  <button type="button" onClick={() => movePhoto(photo.key, -1)} disabled={index === 0}>←</button>
                  <button type="button" onClick={() => movePhoto(photo.key, 1)} disabled={index === photos.length - 1}>→</button>
                  <button type="button" onClick={() => removeItem(photo.key)}>×</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="field">
        <label>Video opcional</label>
        <p className="drop-hint">1 video, máximo {MAX_VIDEO_SECONDS} segundos. Si es más largo, recorta el tramo.</p>
        {!video && (
          <DropZone compact title="Agregar un video" accept="video/*" multiple={false} onFiles={onAdd} />
        )}
        {video && (
          <div className="owned-card">
            <div className="video-thumb">VIDEO</div>
            <div style={{ flex: 1 }}>
              {video.isNew
                ? `Video nuevo (${Math.floor((video.end || MAX_VIDEO_SECONDS) - (video.start || 0))}s)`
                : "Video actual"}
            </div>
            {video.isNew && (
              <button type="button" className="btn btn-outline" onClick={() => setActiveKey(video.key)}>Recortar</button>
            )}
            <button type="button" className="link-danger" onClick={() => removeItem(video.key)}>Quitar</button>
          </div>
        )}
        {activeVideo && (
          <VideoTimeline
            file={activeVideo.file}
            onChange={(start, end) => {
              setItems((current) => current.map((item) => (
                item.key === activeVideo.key ? { ...item, start, end } : item
              )));
            }}
          />
        )}
      </div>

      <div className="field">
        <label htmlFor="title">Título</label>
        <input id="title" required placeholder="Ej: Camisa Guayabera de Lino" value={title} onChange={(event) => setTitle(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="description">Descripción</label>
        <textarea id="description" rows={4} placeholder="Describe el estado, material, talla, etc." value={description} onChange={(event) => setDescription(event.target.value)} />
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="price">Precio (USD)</label>
          <input id="price" type="number" required min="0" step="0.01" placeholder="49.99" value={price} onChange={(event) => setPrice(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="category">Categoría</label>
          <CategorySelect id="category" value={category} onChange={setCategory} categories={categories} />
        </div>
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>{submitLabel}</button>
      <div className={`form-message ${messageType}`}>
        {message === "loading" ? <Spinner label="Preparando fotos y video..." /> : message}
      </div>
    </form>
  );
}
