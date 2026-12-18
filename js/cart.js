const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const cartItems = document.getElementById("cartItems");
const summary = document.getElementById("summary");
const subtotalEl = document.getElementById("subtotal");
const commissionEl = document.getElementById("commission");
const totalEl = document.getElementById("total");

function getCart() {
  return JSON.parse(localStorage.getItem("apex_cart") || "[]");
}

function saveCart(cart) {
  localStorage.setItem("apex_cart", JSON.stringify(cart));
}

async function renderCart() {
  const cart = getCart();
  if (cart.length === 0) {
    cartItems.innerHTML = "<p style='color:#6B7280;'>Tu carrito está vacío.</p>";
    summary.classList.add("hidden");
    return;
  }

  let html = "";
  let subtotal = 0;

  for (const item of cart) {
    const { data: p } = await sb.from("products").select("title, price, images").eq("id", item.id).single();
    if (!p) continue;
    const lineTotal = p.price * (item.qty || 1);
    subtotal += lineTotal;
    html += `
      <div class="cart-item">
        ${p.images?.[0] ? `<img src="${p.images[0]}">` : `<div style="width:80px;height:80px;background:#f4f4f5;border-radius:8px;"></div>`}
        <div style="flex:1;">
          <strong>${p.title}</strong>
          <div style="color:#6B7280; font-size:14px;">$${Number(p.price).toFixed(2)} × ${item.qty || 1}</div>
        </div>
        <button onclick="removeItem('${item.id}')" style="background:none;border:none;color:#DC2626;cursor:pointer;">Eliminar</button>
      </div>`;
  }

  cartItems.innerHTML = html || "<p>No se pudieron cargar los productos.</p>";

  const commission = subtotal * 0.15;
  const total = subtotal;
  subtotalEl.textContent = "$" + subtotal.toFixed(2);
  commissionEl.textContent = "$" + commission.toFixed(2);
  totalEl.textContent = "$" + total.toFixed(2);
  summary.classList.remove("hidden");
}

window.removeItem = function(id) {
  const cart = getCart().filter(i => i.id !== id);
  saveCart(cart);
  renderCart();
};

renderCart();
