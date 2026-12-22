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
  const sort = params.get("sort") || "recent";
  const onlyVideo = params.get("video") === "1";
  const minPrice = params.get("min") || "";
  const maxPrice = params.get("max") || "";
  const [search, setSearch] = useState(params.get("q") || "");
  const [debounced, setDebounced] = useState(search);
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("loading");
  const categories = useCategories();

  useEffect(() => {
    document.title = "Explorar • APEX";
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 200);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const next = new URLSearchParams(params);
    if (debounced) next.set("q", debounced);
    else next.delete("q");
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
  }, [debounced]);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    listProducts({
      search: debounced,
      category,
      minPrice,
      maxPrice,
      sort,
      onlyVideo,
    })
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
  }, [debounced, category, minPrice, maxPrice, sort, onlyVideo]);

  function updateParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  return (
    <Layout footer={false}>
      <main className="container page">
        <h1 className="page-title">Explorar productos</h1>
        <p className="page-subtitle">Busca sin preocuparte por tildes o un error de tipeo.</p>
        <div className="filters">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar productos..."
            aria-label="Buscar productos"
          />
          <CategoryFilter value={category} onChange={(value) => updateParam("cat", value)} categories={categories} />
          <input
            type="number"
            min="0"
            inputMode="decimal"
            placeholder="Precio mín."
            aria-label="Precio mínimo"
            value={minPrice}
            onChange={(event) => updateParam("min", event.target.value)}
          />
          <input
            type="number"
            min="0"
            inputMode="decimal"
            placeholder="Precio máx."
            aria-label="Precio máximo"
            value={maxPrice}
            onChange={(event) => updateParam("max", event.target.value)}
          />
          <select value={sort} aria-label="Orden" onChange={(event) => updateParam("sort", event.target.value === "recent" ? "" : event.target.value)}>
            <option value="recent">Más recientes</option>
            <option value="price-asc">Precio: menor a mayor</option>
            <option value="price-desc">Precio: mayor a menor</option>
          </select>
          <label className="filter-check">
            <input
              type="checkbox"
              checked={onlyVideo}
              onChange={(event) => updateParam("video", event.target.checked ? "1" : "")}
            />
            Solo con video
          </label>
          <Link to="/reels" className="btn btn-primary">Ver Reels</Link>
        </div>
        {status === "loading" && <p className="muted">Cargando productos...</p>}
        {status === "empty" && <p className="muted">No se encontraron productos.</p>}
        {status === "ready" && (
          <>
            <p className="muted results-count">{products.length} producto{products.length === 1 ? "" : "s"}</p>
            <div className="product-grid">
              {products.map((product) => <ProductCard key={product.id} product={product} preferVideo />)}
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
