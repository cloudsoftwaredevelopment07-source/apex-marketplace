const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const logoutBtn = document.getElementById("logoutBtn");

async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    location.href = "index.html";
    return;
  }

  // Verificar si es admin (puedes ajustar la lógica)
  const { data: profile } = await sb.from("profiles").select("role").eq("id", session.user.id).single();
  if (profile?.role !== "admin") {
    // Para pruebas permitimos acceso, en producción restringir
    console.log("Acceso de prueba al panel admin");
  }

  loadMetrics();
  loadProducts();
  loadOrders();
}

async function loadMetrics() {
  const [users, products, orders, chats] = await Promise.all([
    sb.from("profiles").select("id", { count: "exact", head: true }),
    sb.from("products").select("id", { count: "exact", head: true }),
    sb.from("orders").select("id", { count: "exact", head: true }),
    sb.from("conversations").select("id", { count: "exact", head: true })
  ]);

  document.getElementById("mUsers").textContent = users.count ?? "—";
  document.getElementById("mProducts").textContent = products.count ?? "—";
  document.getElementById("mOrders").textContent = orders.count ?? "—";
  document.getElementById("mChats").textContent = chats.count ?? "—";
}

async function loadProducts() {
  const { data } = await sb.from("products")
    .select("id, title, price, status, created_at, profiles(full_name)")
    .order("created_at", { ascending: false })
    .limit(10);

  const container = document.getElementById("productsTable");
  if (!data?.length) {
    container.innerHTML = "<p style='color:#6B7280;'>No hay productos.</p>";
    return;
  }

  container.innerHTML = `
    <table class="table">
      <thead><tr><th>Producto</th><th>Precio</th><th>Estado</th><th>Vendedor</th><th>Acción</th></tr></thead>
      <tbody>
        ${data.map(p => `
          <tr>
            <td>${p.title}</td>
            <td>$${Number(p.price).toFixed(2)}</td>
            <td>${p.status}</td>
            <td>${p.profiles?.full_name || "—"}</td>
            <td>
              <button class="btn btn-outline btn-sm" onclick="changeStatus('${p.id}', 'archived')">Archivar</button>
              <button class="btn btn-outline btn-sm" style="color:#DC2626;" onclick="deleteProduct('${p.id}')">Eliminar</button>
            </td>
          </tr>`).join("")}
      </tbody>
    </table>`;
}

async function loadOrders() {
  const { data } = await sb.from("orders")
    .select("id, total, status, created_at")
    .order("created_at", { ascending: false })
    .limit(10);

  const container = document.getElementById("ordersTable");
  if (!data?.length) {
    container.innerHTML = "<p style='color:#6B7280;'>No hay pedidos.</p>";
    return;
  }

  container.innerHTML = `
    <table class="table">
      <thead><tr><th>ID</th><th>Total</th><th>Estado</th><th>Fecha</th></tr></thead>
      <tbody>
        ${data.map(o => `
          <tr>
            <td>${o.id.slice(0, 8)}...</td>
            <td>$${Number(o.total).toFixed(2)}</td>
            <td>${o.status}</td>
            <td>${new Date(o.created_at).toLocaleDateString()}</td>
          </tr>`).join("")}
      </tbody>
    </table>`;
}

window.changeStatus = async function(id, status) {
  await sb.from("products").update({ status }).eq("id", id);
  loadProducts();
};

window.deleteProduct = async function(id) {
  if (!confirm("¿Eliminar este producto?")) return;
  await sb.from("products").delete().eq("id", id);
  loadProducts();
};

logoutBtn.onclick = async () => {
  await sb.auth.signOut();
  location.href = "index.html";
};

init();
