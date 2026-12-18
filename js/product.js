const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const container = document.getElementById("productContainer");

const params = new URLSearchParams(location.search);
const productId = params.get("id");

async function loadProduct() {
  if (!productId) {
    container.innerHTML = "<p>Producto no encontrado.</p>";
    return;
  }

  const { data: p, error } = await sb.from("products").select("*").eq("id", productId).single();
  if (error || !p) {
    container.innerHTML = "<p>Producto no encontrado.</p>";
    return;
  }

  const images = p.images || [];
  const videos = p.videos && p.videos.length ? p.videos : (p.video_url ? [p.video_url] : []);

  let mainMedia = "";
  if (videos.length) {
    mainMedia = `<video id="mainMedia" class="main-media" src="${videos[0]}" controls playsinline></video>`;
  } else if (images[0]) {
    mainMedia = `<img id="mainMedia" class="main-media" src="${images[0]}" alt="${p.title}">`;
  } else {
    mainMedia = `<div class="main-media" style="height:300px;"></div>`;
  }

  const thumbs = [];
  videos.forEach((vid, i) => {
    thumbs.push(`<video src="${vid}" class="${i === 0 ? 'active' : ''}" onclick="setMain(this, '${vid}', true)" muted playsinline></video>`);
  });
  images.forEach((img, i) => {
    thumbs.push(`<img src="${img}" class="${!videos.length && i === 0 ? 'active' : ''}" onclick="setMain(this, '${img}', false)">`);
  });

  container.innerHTML = `
    <div>
      <div id="mediaContainer">${mainMedia}</div>
      <div class="thumbs">${thumbs.join("")}</div>
    </div>
    <div>
      <h1 style="font-size:32px; margin-bottom:8px;">${p.title}</h1>
      <div style="font-size:28px; font-weight:600; color:var(--apex-green); margin-bottom:16px;">$${Number(p.price).toFixed(2)}</div>
      <p style="color:#4B5563; line-height:1.6; margin-bottom:24px;">${p.description || "Sin descripción."}</p>
      <div style="font-size:14px; color:#6B7280; margin-bottom:24px;">Categoría: ${p.category}</div>
      <div style="display:flex; gap:12px; margin-top:16px;">
        <button class="btn btn-primary btn-lg" onclick="addToCart('${p.id}')">Agregar al carrito</button>
        <button class="btn btn-outline btn-lg" onclick="contactSeller('${p.id}')">Contactar vendedor</button>
      </div>
    </div>
  `;
}

window.setMain = function(el, src, isVideo) {
  const container = document.getElementById("mediaContainer");
  if (isVideo) {
    container.innerHTML = `<video id="mainMedia" class="main-media" src="${src}" controls playsinline autoplay></video>`;
  } else {
    container.innerHTML = `<img id="mainMedia" class="main-media" src="${src}" alt="">`;
  }
  document.querySelectorAll(".thumbs img, .thumbs video").forEach(i => i.classList.remove("active"));
  el.classList.add("active");
};

window.addToCart = function(productId) {
  const cart = JSON.parse(localStorage.getItem("apex_cart") || "[]");
  const existing = cart.find(i => i.id === productId);
  if (existing) existing.qty = (existing.qty || 1) + 1;
  else cart.push({ id: productId, qty: 1 });
  localStorage.setItem("apex_cart", JSON.stringify(cart));
  alert("Agregado al carrito");
  location.href = "cart.html";
};

window.contactSeller = function(productId) {
  location.href = `chat.html?product=${productId}`;
};

  // Registrar vista
  const { data: { session } } = await sb.auth.getSession();
  if (session) {
    await sb.from("user_events").insert({
      user_id: session.user.id,
      product_id: productId,
      event_type: "view"
    });
    await sb.from("products").update({ views: (p.views || 0) + 1 }).eq("id", productId);
  }
