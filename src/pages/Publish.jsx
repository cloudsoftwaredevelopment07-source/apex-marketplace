import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import ProductEditor from "../components/ProductEditor";
import { money } from "../constants";
import { useAuth } from "../context/AuthContext";
import { useCategories } from "../hooks/useCategories";
import { deleteProduct, listMyProducts } from "../lib/api";
import { savePublishedProduct } from "../lib/publishProduct";

export default function Publish() {
  const { user } = useAuth();
  const categories = useCategories();
  const [mine, setMine] = useState([]);
  const [mineStatus, setMineStatus] = useState("loading");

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

  async function onDelete(id) {
    if (!window.confirm("¿Eliminar?")) return;
    await deleteProduct(id);
    await refreshMine();
  }

  return (
    <Layout>
      <main className="container page page-narrow">
        <h1 className="page-title">Publicar un producto</h1>
        <p className="page-subtitle">Empieza por las fotos. Puedes sumar un video corto después.</p>
        <ProductEditor
          categories={categories}
          submitLabel="Publicar producto"
          requirePhoto
          onSubmit={async (form) => {
            await savePublishedProduct({
              userId: user.id,
              categories,
              ...form,
            });
            await refreshMine();
          }}
        />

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
              <Link to={`/editar/${product.id}`} className="btn btn-outline" style={{ padding: "6px 12px", fontSize: 13 }}>Editar</Link>
              <button type="button" className="link-danger" onClick={() => onDelete(product.id)}>Eliminar</button>
            </div>
          ))}
        </div>
      </main>
    </Layout>
  );
}
