import { useEffect, useState } from "react";
import { CategorySelect } from "../components/CategoryFields";
import DropZone from "../components/DropZone";
import Layout from "../components/Layout";
import MediaList from "../components/MediaList";
import Spinner from "../components/Spinner";
import VideoTimeline from "../components/VideoTimeline";
import { money } from "../constants";
import { useAuth } from "../context/AuthContext";
import {
  createProduct,
  deleteProduct,
  getProduct,
  listMyProducts,
  updateProduct,
  uploadProductFile,
} from "../lib/api";
import { appendMediaFiles } from "../lib/mediaItems";
import { trimVideo } from "../lib/trimVideo";

const EMPTY_EDIT = { id: "", title: "", description: "", price: "", category: "ropa" };

async function uploadMedia(items, userId, onProgress) {
  const images = [];
  const videoUrls = [];
  for (const item of items) {
    if (item.type === "image") {
      images.push(item.isNew ? await uploadProductFile(userId, item.file) : item.url);
    } else if (item.type === "video") {
      if (item.isNew) {
        onProgress?.();
        const trimmed = await trimVideo(item.file, item.start || 0, item.end || 90);
        videoUrls.push(await uploadProductFile(userId, trimmed));
      } else {
        videoUrls.push(item.url);
      }
    }
  }
  return { images, videoUrls };
}

export default function Publish() {
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("ropa");
  const [items, setItems] = useState([]);
  const [activeKey, setActiveKey] = useState(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState([]);
  const [mineStatus, setMineStatus] = useState("loading");

  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState(EMPTY_EDIT);
  const [editItems, setEditItems] = useState([]);
  const [editActiveKey, setEditActiveKey] = useState(null);
  const [editMessage, setEditMessage] = useState("");
  const [editType, setEditType] = useState("");

  useEffect(() => {
    document.title = "Publicar producto • APEX";
  }, []);

  async function refreshMine() {
    const rows = await listMyProducts(user.id);
    setMine(rows);
    setMineStatus(rows.length ? "ready" : "empty");
  }

  useEffect(() => {
    refreshMine().catch(() => setMineStatus("empty"));
  }, [user.id]);

  const activeItem = items.find((item) => item.key === activeKey && item.type === "video" && item.file);
  const editActive = editItems.find((item) => item.key === editActiveKey && item.type === "video" && item.file);

  async function onAdd(fileList) {
    const result = await appendMediaFiles(items, fileList);
    setItems(result.items);
    if (result.activeKey) setActiveKey(result.activeKey);
  }

  function removeItem(key) {
    const next = items.filter((item) => item.key !== key);
    setItems(next);
    if (activeKey === key) setActiveKey(next.find((item) => item.type === "video" && item.file)?.key || null);
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!items.length) {
      setMessage("Agrega al menos un archivo");
      setMessageType("error");
      return;
    }
    setBusy(true);
    setMessageType("");
    setMessage("loading");
    try {
      const { images, videoUrls } = await uploadMedia(items, user.id, () => setMessage("loading"));
      await createProduct({
        seller_id: user.id,
        title: title.trim(),
        description: description.trim(),
        price: parseFloat(price),
        category,
        images,
        video_url: videoUrls[0] || null,
        videos: videoUrls,
        status: "active",
      });
      setMessage("Publicado correctamente");
      setMessageType("success");
      setTitle("");
      setDescription("");
      setPrice("");
      setCategory("ropa");
      setItems([]);
      setActiveKey(null);
      await refreshMine();
    } catch (err) {
      setMessage(err.message || "Error al publicar");
      setMessageType("error");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id) {
    if (!window.confirm("¿Eliminar?")) return;
    await deleteProduct(id);
    await refreshMine();
  }

  async function openEdit(id) {
    const data = await getProduct(id);
    if (!data) return;
    const media = (data.images || []).map((url, index) => ({
      key: `img-${index}-${url}`,
      type: "image",
      url,
      isNew: false,
    }));
    const videos = data.videos?.length ? data.videos : (data.video_url ? [data.video_url] : []);
    videos.forEach((url, index) => {
      media.push({ key: `vid-${index}-${url}`, type: "video", url, isNew: false });
    });
    setEdit({
      id: data.id,
      title: data.title,
      description: data.description || "",
      price: data.price,
      category: data.category,
    });
    setEditItems(media);
    setEditActiveKey(null);
    setEditMessage("");
    setEditType("");
    setEditOpen(true);
  }

  async function onEditFiles(fileList) {
    const result = await appendMediaFiles(editItems, fileList);
    setEditItems(result.items);
    if (result.activeKey) setEditActiveKey(result.activeKey);
  }

  async function onEditSubmit(event) {
    event.preventDefault();
    setEditMessage("loading");
    setEditType("");
    try {
      const { images, videoUrls } = await uploadMedia(editItems, user.id, () => setEditMessage("loading"));
      await updateProduct(edit.id, {
        title: edit.title.trim(),
        description: edit.description.trim(),
        price: parseFloat(edit.price),
        category: edit.category,
        images,
        video_url: videoUrls[0] || null,
        videos: videoUrls,
      });
      setEditMessage("Guardado correctamente");
      setEditType("success");
      setTimeout(() => {
        setEditOpen(false);
        refreshMine();
      }, 600);
    } catch (err) {
      setEditMessage(err.message || "Error");
      setEditType("error");
    }
  }

  return (
    <Layout>
      <main className="container page page-narrow">
        <h1 className="page-title">Publicar un producto</h1>
        <p className="page-subtitle">Agrega fotos y/o un video. El orden determina cuál se muestra primero.</p>

        <form onSubmit={onSubmit}>
          <div className="field">
            <label>Fotos y video</label>
            <DropZone
              title="Arrastra archivos o haz clic para seleccionar"
              hint="Puedes combinar imágenes y 1 video (15–90 segundos)"
              onFiles={onAdd}
            />
            <MediaList items={items} onRemove={removeItem} onPickVideo={setActiveKey} />
            {activeItem && (
              <VideoTimeline
                file={activeItem.file}
                onChange={(start, end) => {
                  setItems((current) => current.map((item) => (
                    item.key === activeItem.key ? { ...item, start, end } : item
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
              <CategorySelect id="category" value={category} onChange={setCategory} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>Publicar producto</button>
          <div className={`form-message ${messageType}`}>
            {message === "loading" ? <Spinner label="Cargando..." /> : message}
          </div>
        </form>

        <div className="stack-lg">
          <h2 style={{ fontSize: 22, marginBottom: 16 }}>Mis productos</h2>
          {mineStatus === "loading" && <p className="muted">Cargando...</p>}
          {mineStatus === "empty" && <p className="muted">No tienes productos aún.</p>}
          {mineStatus === "ready" && mine.map((product) => (
            <div className="owned-card" key={product.id}>
              {product.images?.[0] && <img src={product.images[0]} alt="" />}
              {!product.images?.[0] && product.video_url && <video src={product.video_url} muted />}
              {!product.images?.[0] && !product.video_url && <div className="thumb-fallback" />}
              <div style={{ flex: 1 }}>
                <strong>{product.title}</strong>
                <div className="muted" style={{ fontSize: 13 }}>{money(product.price)}</div>
              </div>
              <button type="button" className="btn btn-outline" style={{ padding: "6px 12px", fontSize: 13 }} onClick={() => openEdit(product.id)}>Editar</button>
              <button type="button" className="link-danger" onClick={() => onDelete(product.id)}>Eliminar</button>
            </div>
          ))}
        </div>
      </main>

      {editOpen && (
        <div className="modal" onClick={(event) => { if (event.target === event.currentTarget) setEditOpen(false); }}>
          <div className="modal-content wide">
            <h2>Editar producto</h2>
            <form onSubmit={onEditSubmit}>
              <div className="field">
                <label>Medios actuales</label>
                <MediaList
                  items={editItems}
                  onRemove={(key) => {
                    const next = editItems.filter((item) => item.key !== key);
                    setEditItems(next);
                    if (editActiveKey === key) setEditActiveKey(null);
                  }}
                  onPickVideo={setEditActiveKey}
                />
                <DropZone compact title="Agregar más imágenes o video" onFiles={onEditFiles} />
                {editActive && (
                  <VideoTimeline
                    file={editActive.file}
                    onChange={(start, end) => {
                      setEditItems((current) => current.map((item) => (
                        item.key === editActive.key ? { ...item, start, end } : item
                      )));
                    }}
                  />
                )}
              </div>
              <div className="field">
                <label htmlFor="editTitle">Título</label>
                <input id="editTitle" required value={edit.title} onChange={(event) => setEdit({ ...edit, title: event.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="editDescription">Descripción</label>
                <textarea id="editDescription" rows={3} value={edit.description} onChange={(event) => setEdit({ ...edit, description: event.target.value })} />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="editPrice">Precio</label>
                  <input id="editPrice" type="number" step="0.01" value={edit.price} onChange={(event) => setEdit({ ...edit, price: event.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="editCategory">Categoría</label>
                  <CategorySelect id="editCategory" value={edit.category} onChange={(value) => setEdit({ ...edit, category: value })} />
                </div>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button type="submit" className="btn btn-primary">Guardar cambios</button>
                <button type="button" className="btn btn-outline" onClick={() => setEditOpen(false)}>Cancelar</button>
              </div>
              <div className={`form-message ${editType}`}>
                {editMessage === "loading" ? <Spinner label="Cargando..." /> : editMessage}
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
