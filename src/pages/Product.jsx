import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import { categoryLabel, money } from "../constants";
import { useAuth } from "../context/AuthContext";
import { getProductByRef, getProductLike, recordProductView, toggleProductLike } from "../lib/api";
import { addToCart } from "../lib/cart";

export default function Product() {
  const { id, slug } = useParams();
  const productRef = slug || id;
  const navigate = useNavigate();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [status, setStatus] = useState("loading");
  const [active, setActive] = useState(null);
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    document.title = "Producto • APEX";
  }, []);

  useEffect(() => {
    let activeRequest = true;
    setStatus("loading");
    getProductByRef(productRef)
      .then((row) => {
        if (!activeRequest) return;
        if (!row) {
          setStatus("missing");
          return;
        }
        setProduct(row);
        const videos = row.videos?.length ? row.videos : (row.video_url ? [row.video_url] : []);
        const images = row.images || [];
        if (videos[0]) setActive({ src: videos[0], isVideo: true, key: "video-0" });
        else if (images[0]) setActive({ src: images[0], isVideo: false, key: "image-0" });
        else setActive(null);
        setStatus("ready");
        document.title = `${row.title} • APEX`;
      })
      .catch(() => {
        if (activeRequest) setStatus("missing");
      });
    return () => {
      activeRequest = false;
    };
  }, [productRef]);

  useEffect(() => {
    if (!user || !product) return undefined;
    recordProductView(user.id, product.id, product.views).catch(() => {});
    getProductLike(user.id, product.id)
      .then(setLiked)
      .catch(() => setLiked(false));
    return undefined;
  }, [user, product]);

  async function onLike() {
    if (!user || !product) return;
    try {
      const next = await toggleProductLike(product.id);
      setLiked(next);
    } catch (err) {
      window.alert(err.message);
    }
  }

  const videos = product?.videos?.length ? product.videos : (product?.video_url ? [product.video_url] : []);
  const images = product?.images || [];

  function onAdd() {
    addToCart(product.id);
    window.alert("Agregado al carrito");
    navigate("/cart");
  }

  return (
    <Layout footer={false}>
      <main className="product-detail">
        {status === "loading" && <p>Cargando producto...</p>}
        {status === "missing" && <p>Producto no encontrado.</p>}
        {status === "ready" && product && (
          <>
            <div>
              <div>
                {active?.isVideo && <video className="main-media" src={active.src} controls playsInline />}
                {active && !active.isVideo && <img className="main-media" src={active.src} alt={product.title} />}
                {!active && <div className="main-media" style={{ height: 300 }} />}
              </div>
              <div className="thumbs">
                {videos.map((src, index) => (
                  <video
                    key={`video-${src}`}
                    src={src}
                    muted
                    playsInline
                    className={active?.key === `video-${index}` ? "active" : ""}
                    onClick={() => setActive({ src, isVideo: true, key: `video-${index}` })}
                  />
                ))}
                {images.map((src, index) => (
                  <img
                    key={`image-${src}`}
                    src={src}
                    alt=""
                    className={active?.key === `image-${index}` ? "active" : ""}
                    onClick={() => setActive({ src, isVideo: false, key: `image-${index}` })}
                  />
                ))}
              </div>
            </div>
            <div>
              <h1 className="product-title">{product.title}</h1>
              <div className="product-price">{money(product.price)}</div>
              <p className="product-copy">{product.description || "Sin descripción."}</p>
              <div className="muted" style={{ marginBottom: 24 }}>Categoría: {categoryLabel(product.category)}</div>
              <div className="product-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={onAdd}>Agregar al carrito</button>
                <button type="button" className="btn btn-outline btn-lg" onClick={() => navigate(`/chat?product=${product.id}`)}>
                  Contactar vendedor
                </button>
                {user && (
                  <button type="button" className={`btn btn-outline btn-lg${liked ? " liked" : ""}`} onClick={onLike}>
                    {liked ? "Te gusta" : "Me gusta"}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
