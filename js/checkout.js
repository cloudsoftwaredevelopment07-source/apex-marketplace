const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const orderSummary = document.getElementById("orderSummary");
const checkoutForm = document.getElementById("checkoutForm");
const addressInput = document.getElementById("address");
const payBtn = document.getElementById("payBtn");
const checkoutMessage = document.getElementById("checkoutMessage");

function getCart() {
  return JSON.parse(localStorage.getItem("apex_cart") || "[]");
}

function showSpinner(text) {
  checkoutMessage.innerHTML = `<div style="display:flex;align-items:center;gap:10px;"><div class="spinner"></div><span>${text}</span></div>`;
}

async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    location.href = "index.html";
    return;
  }

  const cart = getCart();
  if (!cart.length) {
    orderSummary.innerHTML = "<p>Tu carrito está vacío.</p>";
    checkoutForm.style.display = "none";
    return;
  }

  let html = "<h3 style='margin-bottom:12px;'>Resumen del pedido</h3>";
  let total = 0;
  const items = [];

  for (const item of cart) {
    const { data: p } = await sb.from("products").select("id, title, price, seller_id").eq("id", item.id).single();
    if (p) {
      const qty = item.qty || 1;
      const line = Number(p.price) * qty;
      total += line;
      items.push({ ...p, qty, line });
      html += `<div style="display:flex;justify-content:space-between;margin-bottom:8px;">
        <span>${p.title} × ${qty}</span>
        <span>$${line.toFixed(2)}</span>
      </div>`;
    }
  }

  const commission = total * 0.15;

  html += `
    <div style="border-top:1px solid var(--apex-border);padding-top:12px;margin-top:12px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Subtotal</span><span>$${total.toFixed(2)}</span></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;color:#6B7280;font-size:14px;"><span>Comisión APEX (15%)</span><span>$${commission.toFixed(2)}</span></div>
      <div style="display:flex;justify-content:space-between;font-weight:600;margin-top:8px;"><span>Total a pagar</span><span>$${total.toFixed(2)}</span></div>
    </div>
  `;
  orderSummary.innerHTML = html;
  window._checkoutItems = items;
  window._checkoutTotal = total;
}

checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const address = addressInput.value.trim();
  if (!address) {
    checkoutMessage.textContent = "Ingresa una dirección de entrega";
    checkoutMessage.style.color = "#DC2626";
    return;
  }

  payBtn.disabled = true;
  showSpinner("Creando pedido...");

  try {
    const { data: { session } } = await sb.auth.getSession();
    const buyerId = session.user.id;
    const items = window._checkoutItems || [];
    const total = window._checkoutTotal || 0;

    // Crear orden principal
    const { data: order, error: orderErr } = await sb.from("orders").insert({
      buyer_id: buyerId,
      total,
      status: "pending_payment",
      shipping_address: address
    }).select().single();

    if (orderErr) throw orderErr;

    // Crear order_items
    for (const item of items) {
      const { error: itemErr } = await sb.from("order_items").insert({
        order_id: order.id,
        product_id: item.id,
        seller_id: item.seller_id,
        quantity: item.qty,
        price: item.price
      });
      if (itemErr) throw itemErr;
    }

    // Simular pago → held
    showSpinner("Procesando pago...");
    await new Promise(r => setTimeout(r, 800));

    await sb.from("orders").update({ status: "held" }).eq("id", order.id);

    localStorage.removeItem("apex_cart");
    checkoutMessage.textContent = "Pago simulado exitoso. El dinero quedó retenido (escrow) hasta que confirmes la entrega.";
    checkoutMessage.style.color = "#00A86B";
    setTimeout(() => location.href = "orders.html", 1200);
  } catch (err) {
    checkoutMessage.textContent = err.message || "Error al crear el pedido";
    checkoutMessage.style.color = "#DC2626";
    payBtn.disabled = false;
  }
});

init();
