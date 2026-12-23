import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { formatCents, money } from "../constants";
import { useAuth } from "../context/AuthContext";
import { getCartProduct, getStage4Schema, quoteProtectedCheckout } from "../lib/api";
import { getCart, removeFromCart } from "../lib/cart";

function groupBySeller(lines) {
  const groups = [];
  lines.forEach((line) => {
    const key = line.seller_id || "sin-vendedor";
    let group = groups.find((row) => row.sellerId === key);
    if (!group) {
      group = { sellerId: key, lines: [] };
      groups.push(group);
    }
    group.lines.push(line);
  });
  return groups;
}

export default function Cart() {
  const { user } = useAuth();
  const [lines, setLines] = useState([]);
  const [quote, setQuote] = useState(null);
  const [quoteNote, setQuoteNote] = useState("");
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
      .then(async (rows) => {
        if (!active) return;
        const present = rows.filter(Boolean);
        setLines(present);
        setStatus(present.length ? "ready" : "empty");
        if (!present.length) return;
        if (!user) {
          setQuote(null);
          setQuoteNote("Inicia sesión para ver el total de Pago Protegido.");
          return;
        }
        const schema = await getStage4Schema();
        if (!schema.checkout) {
          setQuote(null);
          setQuoteNote("El total de Pago Protegido se calcula en el servidor cuando la migración de la Etapa 4 esté aplicada.");
          return;
        }
        const nextQuote = await quoteProtectedCheckout(present);
        if (active) {
          setQuote(nextQuote);
          setQuoteNote("");
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [user]);

  async function remove(id) {
    removeFromCart(id);
    const next = lines.filter((line) => line.id !== id);
    setLines(next);
    setStatus(next.length ? "ready" : "empty");
    if (!next.length || !user) {
      setQuote(null);
      return;
    }
    try {
      const schema = await getStage4Schema();
      if (!schema.checkout) {
        setQuote(null);
        return;
      }
      setQuote(await quoteProtectedCheckout(next));
    } catch {
      setQuote(null);
    }
  }

  const groups = groupBySeller(lines);

  return (
    <Layout footer={false}>
      <main className="container page page-narrow">
        <h1 className="page-title">Tu carrito</h1>
        <p className="page-subtitle">Los productos se agrupan por vendedor. Al pagar se crea una orden por vendedor.</p>
        {status === "loading" && <p className="muted">Cargando...</p>}
        {status === "error" && <p>No se pudieron cargar los productos.</p>}
        {status === "empty" && <p className="muted">Tu carrito está vacío.</p>}
        {status === "ready" && (
          <>
            {groups.map((group, index) => (
              <section key={group.sellerId} className="seller-group">
                <h2>Vendedor {index + 1}</h2>
                {group.lines.map((line) => (
                  <div className="cart-item" key={line.id}>
                    {line.images?.[0] ? <img src={line.images[0]} alt="" /> : <div className="cart-fallback" />}
                    <div style={{ flex: 1 }}>
                      <strong>{line.title}</strong>
                      <div className="muted" style={{ fontSize: 14 }}>{money(line.price)} × {line.qty}</div>
                    </div>
                    <button type="button" className="link-danger" onClick={() => remove(line.id)}>Eliminar</button>
                  </div>
                ))}
              </section>
            ))}
            <div className="summary">
              {quote && (
                <>
                  {(quote.groups || []).map((group, index) => (
                    <div className="summary-block" key={group.seller_id}>
                      <div className="summary-row"><span>Vendedor {index + 1}</span><span>{formatCents(group.merchandise_cents)}</span></div>
                      <div className="summary-row note"><span>Comisión del vendedor (6%)</span><span>{formatCents(group.seller_fee_cents)}</span></div>
                      <div className="summary-row note"><span>Cargo del comprador (5% + $0.50)</span><span>{formatCents(group.buyer_fee_cents)}</span></div>
                      <div className="summary-row"><span>Total de esta orden</span><span>{formatCents(group.buyer_total_cents)}</span></div>
                    </div>
                  ))}
                  <div className="summary-row total"><span>Total a pagar</span><span>{formatCents(quote.buyer_total_cents)}</span></div>
                </>
              )}
              {quoteNote && <p className="muted">{quoteNote}</p>}
              <Link to="/checkout" className="btn btn-primary btn-full">Proceder al pago</Link>
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
