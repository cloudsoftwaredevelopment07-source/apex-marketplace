import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import Spinner from "../components/Spinner";
import { formatCents } from "../constants";
import { createProtectedCheckout, getStage4Schema, quoteProtectedCheckout } from "../lib/api";
import { clearCart, getCart } from "../lib/cart";

export default function Checkout() {
  const navigate = useNavigate();
  const [quote, setQuote] = useState(null);
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);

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
    getStage4Schema()
      .then(async (schema) => {
        if (!schema.checkout) {
          if (active) setStatus("pending-migration");
          return;
        }
        const nextQuote = await quoteProtectedCheckout(cart);
        if (!active) return;
        setQuote(nextQuote);
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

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
      const result = await createProtectedCheckout(getCart(), address.trim());
      clearCart();
      setCreated(result);
      setMessage("Pago Protegido creado. Guarda el PIN y el código QR de cada orden.");
      setMessageType("success");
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
        <p className="page-subtitle">Pago Protegido: el dinero queda retenido hasta verificar la entrega. Cada vendedor genera su propia orden.</p>

        {status === "loading" && <p className="muted">Cargando...</p>}
        {status === "error" && <p>No se pudo cotizar el pedido.</p>}
        {status === "empty" && <p>Tu carrito está vacío.</p>}
        {status === "pending-migration" && (
          <p>El checkout de Pago Protegido queda listo cuando se aplique la migración SQL de la Etapa 4. El carrito no se cobró.</p>
        )}
        {status === "ready" && quote && !created && (
          <>
            <div style={{ marginBottom: 32 }}>
              <h3 style={{ marginBottom: 12 }}>Resumen por vendedor</h3>
              {(quote.groups || []).map((group, index) => (
                <div className="summary-block" key={group.seller_id}>
                  <strong>Orden del vendedor {index + 1}</strong>
                  {(group.lines || []).map((line) => (
                    <div className="summary-row" key={line.product_id}>
                      <span>{line.title} × {line.quantity}</span>
                      <span>{formatCents(line.line_total_cents)}</span>
                    </div>
                  ))}
                  <div className="summary-row note"><span>Comisión del vendedor (6%)</span><span>{formatCents(group.seller_fee_cents)}</span></div>
                  <div className="summary-row note"><span>Cargo del comprador (5% + $0.50)</span><span>{formatCents(group.buyer_fee_cents)}</span></div>
                  <div className="summary-row"><span>Total de esta orden</span><span>{formatCents(group.buyer_total_cents)}</span></div>
                </div>
              ))}
              <div className="summary-row total"><span>Total a pagar</span><span>{formatCents(quote.buyer_total_cents)}</span></div>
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
              <button type="submit" className="btn btn-primary btn-full" disabled={busy}>Confirmar Pago Protegido</button>
              <div className={`form-message ${messageType}`}>
                {message === "creating" ? <Spinner label="Creando órdenes..." /> : message}
              </div>
            </form>
          </>
        )}
        {created && (
          <div>
            <p className="form-message success">{message}</p>
            {(created.orders || []).map((order) => (
              <div className="owned-card" key={order.order_id}>
                <div>
                  <strong>Orden {order.order_id.slice(0, 8)}</strong>
                  <div className="muted">Total {formatCents(order.buyer_total_cents)}</div>
                  <div>PIN de entrega: {order.delivery_pin}</div>
                  <div>Código QR: {order.qr_token}</div>
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-primary" onClick={() => navigate("/pedidos")}>Ver pedidos</button>
          </div>
        )}
      </main>
    </Layout>
  );
}
