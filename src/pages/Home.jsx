import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import ProductCard from "../components/ProductCard";
import { useAuth } from "../context/AuthContext";
import { useCategories } from "../hooks/useCategories";
import { getRecommendedProducts } from "../lib/api";

export default function Home() {
  const { user, openAuth } = useAuth();
  const categories = useCategories();
  const [params] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [personalized, setPersonalized] = useState(false);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    document.title = "APEX Marketplace";
  }, []);

  const authOpened = useRef(false);
  useEffect(() => {
    if (authOpened.current) return;
    const requested = params.get("auth");
    if (requested === "login" || requested === "signup") {
      authOpened.current = true;
      openAuth(requested);
    }
  }, [params, openAuth]);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    getRecommendedProducts(user?.id)
      .then((result) => {
        if (!active) return;
        const rows = result.products || [];
        setProducts(rows);
        setPersonalized(Boolean(result.personalized));
        setStatus(rows.length ? "ready" : "empty");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <Layout>
      <section className="hero">
        <div className="container">
          <h1>Compra y vende<br />con confianza</h1>
          <p className="hero-subtitle">El dinero queda retenido hasta que confirmes la entrega. APEX cobra el 15%. Tú te quedas con el resto.</p>
          <div className="hero-actions">
            <Link to="/explorar" className="btn btn-primary btn-lg">Explorar productos</Link>
            <Link to="/reels" className="btn btn-outline btn-lg">Ver Reels</Link>
            <Link to="/publicar" className="btn btn-outline btn-lg">Publicar un artículo</Link>
          </div>
        </div>
      </section>

      <div className="categories-bar">
        <div className="container categories">
          {categories.map((category) => (
            <Link key={category.value} to={`/explorar?cat=${category.value}`} className="cat-pill">{category.label}</Link>
          ))}
        </div>
      </div>

      <div className="container">
        <section className="section">
          <div className="section-header">
            <h2>{personalized ? "Recomendados para ti" : "Productos recientes"}</h2>
            <Link to="/explorar" className="see-all">Ver todo →</Link>
          </div>
          {status === "loading" && <p className="muted">Cargando productos...</p>}
          {status === "error" && <p className="muted">Error de conexión</p>}
          {status === "empty" && <p className="muted">No hay productos aún.</p>}
          {status === "ready" && (
            <div className="product-grid">
              {products.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
