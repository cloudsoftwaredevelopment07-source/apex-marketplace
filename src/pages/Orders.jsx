import { useCallback, useEffect, useState } from "react";
import Layout from "../components/Layout";
import { formatCents, money } from "../constants";
import { useAuth } from "../context/AuthContext";
import {
  confirmProtectedDelivery,
  getStage4Schema,
  issueDeliveryCodes,
  listBuyerOrders,
  listProtectedOrders,
  listSellerOrderItems,
} from "../lib/api";

const STATUS = {
  pending_payment: { label: "Pendiente de pago", color: "#F59E0B" },
  protected: { label: "Pago Protegido", color: "#3B82F6" },
  held: { label: "Pago Protegido", color: "#3B82F6" },
  released: { label: "Liberado al vendedor", color: "#10B981" },
  cancelled: { label: "Cancelado", color: "#DC2626" },
};

function orderTitle(order) {
  const titles = (order.order_items || []).map((item) => item.products?.title).filter(Boolean);
  return titles.join(", ") || "Producto";
}

export default function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("loading");
  const [codes, setCodes] = useState({});
  const [confirm, setConfirm] = useState({});

  const load = useCallback(async () => {
    const schema = await getStage4Schema();
    if (schema.orderColumns) {
      const rows = await listProtectedOrders(user.id);
      setOrders((rows || []).map((order) => ({
        ...order,
        title: orderTitle(order),
        role: order.buyer_id === user.id ? "buyer" : "seller",
      })));
      setStatus(rows?.length ? "ready" : "empty");
      return;
    }

    const [buyerOrders, sellerItems] = await Promise.all([
      listBuyerOrders(user.id),
      listSellerOrderItems(user.id),
    ]);
    const rows = [];
    buyerOrders.forEach((order) => {
      rows.push({
        ...order,
        title: order.order_items?.[0]?.products?.title || "Producto",
        role: "buyer",
      });
    });
    sellerItems.forEach((item) => {
      if (item.orders && !rows.find((row) => row.id === item.orders.id)) {
        rows.push({
          id: item.orders.id,
          total: item.orders.total,
          status: item.orders.status,
          created_at: item.orders.created_at,
          title: item.products?.title || "Producto",
          role: "seller",
        });
      }
    });
    rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    setOrders(rows);
    setStatus(rows.length ? "ready" : "empty");
  }, [user.id]);

  useEffect(() => {
    document.title = "Mis pedidos • APEX";
    load().catch(() => setStatus("empty"));
  }, [load]);

  async function showCodes(orderId) {
    try {
      const next = await issueDeliveryCodes(orderId);
      setCodes((current) => ({ ...current, [orderId]: next }));
    } catch (err) {
      window.alert(err.message);
    }
  }

  async function submitDelivery(orderId) {
    const form = confirm[orderId] || {};
    try {
      await confirmProtectedDelivery(orderId, form.pin || "", form.qr || "");
      await load();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <Layout footer={false}>
      <main className="container page">
        <h1 className="page-title" style={{ fontSize: 28 }}>Mis pedidos</h1>
        <p className="page-subtitle">Pago Protegido: cada vendedor tiene su propia orden.</p>
        {status === "loading" && <p className="muted">Cargando...</p>}
        {status === "empty" && <p className="muted">No tienes pedidos aún.</p>}
        {status === "ready" && orders.map((order) => {
          const state = STATUS[order.status] || { label: order.status, color: "#6B7280" };
          const amount = order.buyer_total_cents != null
            ? formatCents(order.role === "seller" ? order.seller_payout_cents : order.buyer_total_cents)
            : money(order.total);
          const protectedOrder = order.status === "protected" || order.status === "held";
          return (
            <div className="owned-card" key={`${order.role}-${order.id}`} style={{ alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <strong>{order.title}</strong>
                <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>
                  {amount} · {order.role === "buyer" ? "Compra" : "Venta"}
                </div>
                <div style={{ fontSize: 13, marginTop: 6, color: state.color, fontWeight: 500 }}>{state.label}</div>
                {order.role === "buyer" && protectedOrder && order.buyer_total_cents != null && (
                  <button type="button" className="btn btn-outline" style={{ marginTop: 10 }} onClick={() => showCodes(order.id)}>
                    Mostrar PIN y QR
                  </button>
                )}
                {codes[order.id] && (
                  <div className="muted" style={{ marginTop: 8 }}>
                    <div>PIN: {codes[order.id].delivery_pin}</div>
                    <div>QR: {codes[order.id].qr_token}</div>
                  </div>
                )}
                {order.role === "seller" && protectedOrder && order.buyer_total_cents != null && (
                  <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
                    <input
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="PIN de 6 dígitos"
                      value={confirm[order.id]?.pin || ""}
                      onChange={(event) => setConfirm((current) => ({
                        ...current,
                        [order.id]: { ...current[order.id], pin: event.target.value },
                      }))}
                    />
                    <input
                      placeholder="Código QR"
                      value={confirm[order.id]?.qr || ""}
                      onChange={(event) => setConfirm((current) => ({
                        ...current,
                        [order.id]: { ...current[order.id], qr: event.target.value },
                      }))}
                    />
                    <button type="button" className="btn btn-primary" onClick={() => submitDelivery(order.id)}>
                      Verificar entrega
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </main>
    </Layout>
  );
}
