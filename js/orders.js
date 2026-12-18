const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const ordersList = document.getElementById("ordersList");
const logoutBtn = document.getElementById("logoutBtn");

const STATUS = {
  pending_payment: { label: "Pendiente de pago", color: "#F59E0B" },
  held: { label: "Dinero retenido (escrow)", color: "#3B82F6" },
  released: { label: "Liberado al vendedor", color: "#10B981" },
  cancelled: { label: "Cancelado", color: "#DC2626" }
};

async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    location.href = "index.html";
    return;
  }
  loadOrders(session.user.id);
}

async function loadOrders(userId) {
  // Órdenes como comprador
  const { data: buyerOrders } = await sb.from("orders")
    .select("id, total, status, created_at, order_items(product_id, products(title))")
    .eq("buyer_id", userId)
    .order("created_at", { ascending: false });

  // Órdenes como vendedor (vía order_items)
  const { data: sellerItems } = await sb.from("order_items")
    .select("order_id, orders(id, total, status, created_at, buyer_id), products(title)")
    .eq("seller_id", userId);

  const orders = [];

  (buyerOrders || []).forEach(o => {
    const title = o.order_items?.[0]?.products?.title || "Producto";
    orders.push({ ...o, title, role: "buyer" });
  });

  (sellerItems || []).forEach(si => {
    if (si.orders && !orders.find(x => x.id === si.orders.id)) {
      orders.push({
        id: si.orders.id,
        total: si.orders.total,
        status: si.orders.status,
        created_at: si.orders.created_at,
        title: si.products?.title || "Producto",
        role: "seller"
      });
    }
  });

  if (!orders.length) {
    ordersList.innerHTML = "<p style='color:#6B7280;'>No tienes pedidos aún.</p>";
    return;
  }

  orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  ordersList.innerHTML = orders.map(o => {
    const st = STATUS[o.status] || { label: o.status, color: "#6B7280" };
    return `
      <div class="product-card" style="margin-bottom:12px;">
        <div style="flex:1;">
          <strong>${o.title}</strong>
          <div style="font-size:14px; color:#6B7280; margin-top:4px;">
            $${Number(o.total).toFixed(2)} · ${o.role === "buyer" ? "Compra" : "Venta"}
          </div>
          <div style="font-size:13px; margin-top:6px; color:${st.color}; font-weight:500;">${st.label}</div>
        </div>
        ${o.role === "buyer" && o.status === "held" ? `<button class="btn btn-primary" style="padding:8px 14px; font-size:13px;" onclick="confirmDelivery('${o.id}')">Confirmar entrega</button>` : ""}
      </div>`;
  }).join("");
}

window.confirmDelivery = async function(orderId) {
  if (!confirm("¿Confirmas que recibiste el producto? El 85% se liberará al vendedor.")) return;
  const { error } = await sb.from("orders").update({ status: "released" }).eq("id", orderId);
  if (error) {
    alert(error.message);
    return;
  }
  const { data: { session } } = await sb.auth.getSession();
  loadOrders(session.user.id);
};

logoutBtn.onclick = async () => {
  await sb.auth.signOut();
  location.href = "index.html";
};

init();
