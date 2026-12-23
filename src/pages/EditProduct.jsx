import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import ProductEditor from "../components/ProductEditor";
import { useAuth } from "../context/AuthContext";
import { useCategories } from "../hooks/useCategories";
import { getProduct, listProductMedia } from "../lib/api";
import { savePublishedProduct } from "../lib/publishProduct";

function itemsFromProduct(product, media) {
  if (media.length) {
    return media.map((row) => ({
      key: row.id,
      type: row.kind === "video" ? "video" : "image",
      url: row.public_url,
      path: row.storage_path,
      provider: row.storage_provider,
      width: row.width,
      height: row.height,
      duration: row.duration_seconds,
      mime: row.mime_type,
      isNew: false,
    }));
  }

  const images = (product.images || []).map((url, index) => ({
    key: `img-${index}-${url}`,
    type: "image",
    url,
    isNew: false,
  }));
  const videos = product.videos?.length ? product.videos : (product.video_url ? [product.video_url] : []);
  videos.slice(0, 1).forEach((url, index) => {
    images.push({ key: `vid-${index}-${url}`, type: "video", url, isNew: false });
  });
  return images;
}

export default function EditProduct() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const categories = useCategories();
  const [product, setProduct] = useState(null);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    document.title = "Editar producto • APEX";
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getProduct(id), listProductMedia(id)])
      .then(([row, media]) => {
        if (!active) return;
        if (!row) {
          setStatus("missing");
          return;
        }
        if (row.seller_id !== user.id) {
          setStatus("forbidden");
          return;
        }
        setProduct(row);
        setItems(itemsFromProduct(row, media));
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("missing");
      });
    return () => {
      active = false;
    };
  }, [id, user.id]);

  return (
    <Layout>
      <main className="container page page-narrow">
        <h1 className="page-title">Editar producto</h1>
        <p className="page-subtitle">Las fotos nuevas se convierten a WebP. El video no puede pasar de 30 segundos.</p>
        {status === "loading" && <p className="muted">Cargando...</p>}
        {status === "missing" && <p>Producto no encontrado.</p>}
        {status === "forbidden" && <p>No puedes editar este producto.</p>}
        {status === "ready" && product && (
          <ProductEditor
            key={product.id}
            categories={categories}
            submitLabel="Guardar cambios"
            requirePhoto={!(product.video_url || product.videos?.length) || (product.images || []).length > 0}
            initial={{
              id: product.id,
              title: product.title,
              description: product.description || "",
              price: product.price,
              category: product.category,
              items,
            }}
            onSubmit={async (form) => {
              await savePublishedProduct({
                userId: user.id,
                productId: product.id,
                categories,
                ...form,
              });
              setTimeout(() => navigate("/publicar"), 600);
            }}
          />
        )}
        <p style={{ marginTop: 20 }}><Link to="/publicar">Volver a publicar</Link></p>
      </main>
    </Layout>
  );
}
