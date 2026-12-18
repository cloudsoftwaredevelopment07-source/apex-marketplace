import { useCallback, useEffect, useState } from "react";
import Layout from "../components/Layout";
import { money } from "../constants";
import { useAuth } from "../context/AuthContext";
import { listBuyerOrders, listSellerOrderItems, updateOrderStatus } from "../lib/api";

const STATUS = {
  pending_payment: { label: "Pendiente de pago", color: "#F59E0B" },
  held: { label: "Dinero retenido (escrow)", color: "#3B82F6" },
  released: { label: "Liberado al vendedor", color: "#10B981" },
  cancelled: { label: "Cancelado", color: "#DC2626" },
};

export default function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("loading");

  const load = useCallback(async () => {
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

  async function confirmDelivery(orderId) {
    if (!window.confirm("¿Confirmas que recibiste el producto? El 85% se liberará al vendedor.")) return;
    try {
      await updateOrderStatus(orderId, "released");
      await load();
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <Layout footer={false}>
      <main className="container page">
        <h1 className="page-title" style={{ fontSize: 28 }}>Mis pedidos</h1>
        <p className="page-subtitle">Seguimiento de tus compras y ventas.</p>
        {status === "loading" && <p className="muted">Cargando...</p>}
        {status === "empty" && <p className="muted">No tienes pedidos aún.</p>}
        {status === "ready" && orders.map((order) => {
          const state = STATUS[order.status] || { label: order.status, color: "#6B7280" };
          return (
            <div className="owned-card" key={`${order.role}-${order.id}`}>
              <div style={{ flex: 1 }}>
                <strong>{order.title}</strong>
                <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>
                  {money(order.total)} · {order.role === "buyer" ? "Compra" : "Venta"}
                </div>
                <div style={{ fontSize: 13, marginTop: 6, color: state.color, fontWeight: 500 }}>{state.label}</div>
              </div>
              {order.role === "buyer" && order.status === "held" && (
                <button type="button" className="btn btn-primary" style={{ padding: "8px 14px", fontSize: 13 }} onClick={() => confirmDelivery(order.id)}>
                  Confirmar entrega
                </button>
              )}
            </div>
          );
        })}
      </main>
    </Layout>
  );
}
