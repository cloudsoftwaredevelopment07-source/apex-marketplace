import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CategoryFilter } from "../components/CategoryFields";
import Layout from "../components/Layout";
import ProductCard from "../components/ProductCard";
import { useCategories } from "../hooks/useCategories";
import { listProducts } from "../lib/api";

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const category = params.get("cat") || "";
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("loading");
  const categories = useCategories();

  useEffect(() => {
    document.title = "Explorar • APEX";
  }, []);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    listProducts({ search: search.trim(), category })
      .then((rows) => {
        if (!active) return;
        setProducts(rows);
        setStatus(rows.length ? "ready" : "empty");
      })
      .catch(() => {
        if (active) setStatus("empty");
      });
    return () => {
      active = false;
    };
  }, [search, category]);

  function setCategory(value) {
    const next = new URLSearchParams(params);
    if (value) next.set("cat", value);
    else next.delete("cat");
    setParams(next);
  }

  return (
    <Layout footer={false}>
      <main className="container page">
        <h1 className="page-title">Explorar productos</h1>
        <p className="page-subtitle">Encuentra lo que buscas.</p>
        <div className="filters">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar..."
          />
          <CategoryFilter value={category} onChange={setCategory} categories={categories} />
          <Link to="/reels" className="btn btn-primary">Ver Reels</Link>
        </div>
        {status === "loading" && <p className="muted">Cargando productos...</p>}
        {status === "empty" && <p className="muted">No se encontraron productos.</p>}
        {status === "ready" && (
          <div className="product-grid">
            {products.map((product) => <ProductCard key={product.id} product={product} preferVideo />)}
          </div>
        )}
      </main>
    </Layout>
  );
}
