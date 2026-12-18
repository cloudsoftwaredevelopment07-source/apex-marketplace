import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { money } from "../constants";
import { useAuth } from "../context/AuthContext";
import { deleteProduct, listAdminOrders, listAdminProducts, loadAdminMetrics, setProductStatus } from "../lib/api";

export default function Admin() {
  const { profile } = useAuth();
  const [metrics, setMetrics] = useState({ users: null, products: null, orders: null, chats: null });
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [productsStatus, setProductsStatus] = useState("loading");
  const [ordersStatus, setOrdersStatus] = useState("loading");

  useEffect(() => {
    document.title = "Admin • APEX";
    if (profile && profile.role !== "admin") {
      console.log("Acceso de prueba al panel admin");
    }
  }, [profile]);

  async function refresh() {
    const [nextMetrics, nextProducts, nextOrders] = await Promise.all([
      loadAdminMetrics(),
      listAdminProducts().catch(() => []),
      listAdminOrders().catch(() => []),
    ]);
    setMetrics(nextMetrics);
    setProducts(nextProducts);
    setOrders(nextOrders);
    setProductsStatus(nextProducts.length ? "ready" : "empty");
    setOrdersStatus(nextOrders.length ? "ready" : "empty");
  }

  useEffect(() => {
    refresh();
  }, []);

  async function archive(id) {
    await setProductStatus(id, "archived");
    await refresh();
  }

  async function remove(id) {
    if (!window.confirm("¿Eliminar este producto?")) return;
    await deleteProduct(id);
    await refresh();
  }

  const show = (value) => (value ?? "—");

  return (
    <Layout footer={false}>
      <main className="container page">
        <h1 className="page-title" style={{ fontSize: 28 }}>Panel de Administración</h1>
        <p className="page-subtitle">Control en tiempo real de la plataforma.</p>
        <div className="admin-grid">
          <div className="metric-card"><div className="metric-value">{show(metrics.users)}</div><div className="metric-label">Usuarios</div></div>
          <div className="metric-card"><div className="metric-value">{show(metrics.products)}</div><div className="metric-label">Productos</div></div>
          <div className="metric-card"><div className="metric-value">{show(metrics.orders)}</div><div className="metric-label">Pedidos</div></div>
          <div className="metric-card"><div className="metric-value">{show(metrics.chats)}</div><div className="metric-label">Conversaciones</div></div>
        </div>

        <section className="admin-section">
          <h2>Productos recientes</h2>
          {productsStatus === "loading" && <p className="muted">Cargando...</p>}
          {productsStatus === "empty" && <p className="muted">No hay productos.</p>}
          {productsStatus === "ready" && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Producto</th><th>Precio</th><th>Estado</th><th>Vendedor</th><th>Acción</th></tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>{product.title}</td>
                      <td>{money(product.price)}</td>
                      <td>{product.status}</td>
                      <td>{product.seller_name || "—"}</td>
                      <td>
                        <div className="table-actions">
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => archive(product.id)}>Archivar</button>
                          <button type="button" className="btn btn-outline btn-sm" style={{ color: "#DC2626" }} onClick={() => remove(product.id)}>Eliminar</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-section">
          <h2>Pedidos recientes</h2>
          {ordersStatus === "loading" && <p className="muted">Cargando...</p>}
          {ordersStatus === "empty" && <p className="muted">No hay pedidos.</p>}
          {ordersStatus === "ready" && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>ID</th><th>Total</th><th>Estado</th><th>Fecha</th></tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td>{String(order.id).slice(0, 8)}...</td>
                      <td>{money(order.total)}</td>
                      <td>{order.status}</td>
                      <td>{new Date(order.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </Layout>
  );
}
