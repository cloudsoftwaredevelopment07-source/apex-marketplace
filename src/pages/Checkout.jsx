import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import Spinner from "../components/Spinner";
import { COMMISSION_RATE, money } from "../constants";
import { useAuth } from "../context/AuthContext";
import { createPendingOrder, getCheckoutProduct, insertOrderItem, updateOrderStatus } from "../lib/api";
import { clearCart, getCart } from "../lib/cart";

export default function Checkout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = "Checkout • APEX";
  }, []);

  useEffect(() => {
    let active = true;
    const cart = getCart();
    if (!cart.length) {
      setStatus("empty");
      return undefined;
    }
    Promise.all(cart.map(async (item) => {
      const product = await getCheckoutProduct(item.id);
      if (!product) return null;
      const qty = item.qty || 1;
      return { ...product, qty, line: Number(product.price) * qty };
    }))
      .then((rows) => {
        if (!active) return;
        setItems(rows.filter(Boolean));
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  const total = items.reduce((sum, item) => sum + item.line, 0);
  const commission = total * COMMISSION_RATE;

  async function onSubmit(event) {
    event.preventDefault();
    if (!address.trim()) {
      setMessage("Ingresa una dirección de entrega");
      setMessageType("error");
      return;
    }
    setBusy(true);
    setMessage("creating");
    setMessageType("");
    try {
      const order = await createPendingOrder({
        buyerId: user.id,
        total,
        address: address.trim(),
      });
      for (const item of items) {
        await insertOrderItem({
          order_id: order.id,
          product_id: item.id,
          seller_id: item.seller_id,
          quantity: item.qty,
          price: item.price,
        });
      }
      setMessage("processing");
      await new Promise((resolve) => setTimeout(resolve, 800));
      await updateOrderStatus(order.id, "held");
      clearCart();
      setMessage("Pago simulado exitoso. El dinero quedó retenido (escrow) hasta que confirmes la entrega.");
      setMessageType("success");
      setTimeout(() => navigate("/orders"), 1200);
    } catch (err) {
      setMessage(err.message || "Error al crear el pedido");
      setMessageType("error");
      setBusy(false);
    }
  }

  return (
    <Layout footer={false}>
      <main className="container page page-form">
        <h1 className="page-title">Finalizar compra</h1>
        <p className="page-subtitle">El pago quedará retenido hasta que confirmes la entrega.</p>

        {status === "loading" && <p className="muted">Cargando...</p>}
        {status === "error" && <p>No se pudo cargar el pedido.</p>}
        {status === "empty" && <p>Tu carrito está vacío.</p>}
        {status === "ready" && (
          <>
            <div style={{ marginBottom: 32 }}>
              <h3 style={{ marginBottom: 12 }}>Resumen del pedido</h3>
              {items.map((item) => (
                <div className="summary-row" key={item.id}>
                  <span>{item.title} × {item.qty}</span>
                  <span>{money(item.line)}</span>
                </div>
              ))}
              <div className="summary-block">
                <div className="summary-row"><span>Subtotal</span><span>{money(total)}</span></div>
                <div className="summary-row note"><span>Comisión APEX (15%)</span><span>{money(commission)}</span></div>
                <div className="summary-row total"><span>Total a pagar</span><span>{money(total)}</span></div>
              </div>
            </div>
            <form onSubmit={onSubmit}>
              <div className="field">
                <label htmlFor="address">Dirección de entrega</label>
                <textarea
                  id="address"
                  className="textarea"
                  rows={3}
                  required
                  placeholder="Calle, ciudad, referencias..."
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={busy}>Confirmar pedido</button>
              <div className={`form-message ${messageType}`}>
                {message === "creating" && <Spinner label="Creando pedido..." />}
                {message === "processing" && <Spinner label="Procesando pago..." />}
                {message !== "creating" && message !== "processing" && message}
              </div>
            </form>
          </>
        )}
      </main>
    </Layout>
  );
}
