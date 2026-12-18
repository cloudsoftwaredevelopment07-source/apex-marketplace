import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { COMMISSION_RATE, money } from "../constants";
import { getCartProduct } from "../lib/api";
import { getCart, removeFromCart } from "../lib/cart";

export default function Cart() {
  const [lines, setLines] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    document.title = "Carrito • APEX";
  }, []);

  useEffect(() => {
    let active = true;
    const cart = getCart();
    if (!cart.length) {
      setLines([]);
      setStatus("empty");
      return undefined;
    }
    setStatus("loading");
    Promise.all(cart.map(async (item) => {
      const product = await getCartProduct(item.id);
      if (!product) return null;
      return { ...product, qty: item.qty || 1 };
    }))
      .then((rows) => {
        if (!active) return;
        const present = rows.filter(Boolean);
        setLines(present);
        setStatus(present.length ? "ready" : "empty");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  function remove(id) {
    removeFromCart(id);
    const next = lines.filter((line) => line.id !== id);
    setLines(next);
    setStatus(next.length ? "ready" : "empty");
  }

  const subtotal = lines.reduce((sum, line) => sum + Number(line.price) * line.qty, 0);
  const commission = subtotal * COMMISSION_RATE;

  return (
    <Layout footer={false}>
      <main className="container page page-narrow">
        <h1 className="page-title">Tu carrito</h1>
        {status === "loading" && <p className="muted">Cargando...</p>}
        {status === "error" && <p>No se pudieron cargar los productos.</p>}
        {status === "empty" && <p className="muted">Tu carrito está vacío.</p>}
        {status === "ready" && (
          <>
            {lines.map((line) => (
              <div className="cart-item" key={line.id}>
                {line.images?.[0] ? <img src={line.images[0]} alt="" /> : <div className="cart-fallback" />}
                <div style={{ flex: 1 }}>
                  <strong>{line.title}</strong>
                  <div className="muted" style={{ fontSize: 14 }}>{money(line.price)} × {line.qty}</div>
                </div>
                <button type="button" className="link-danger" onClick={() => remove(line.id)}>Eliminar</button>
              </div>
            ))}
            <div className="summary">
              <div className="summary-row"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
              <div className="summary-row note"><span>Comisión APEX (15%)</span><span>{money(commission)}</span></div>
              <div className="summary-row total"><span>Total</span><span>{money(subtotal)}</span></div>
              <Link to="/checkout" className="btn btn-primary btn-full">Proceder al pago</Link>
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
