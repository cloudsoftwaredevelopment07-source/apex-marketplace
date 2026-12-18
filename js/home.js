// home.js — usa el cliente de Supabase ya creado en app.js si existe
const recentProducts = document.getElementById("recentProducts");

async function loadRecommended() {
  const sb = window.sb || window.supabase?.createClient?.(
    "https://ssvhmzeqyrkbccnrmskn.supabase.co",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE"
  );

  if (!sb) {
    recentProducts.innerHTML = "<p style='color:#6B7280;'>Error de conexión</p>";
    return;
  }

  const { data: { session } } = await sb.auth.getSession();
  let products = [];

  if (session) {
    const { data: events } = await sb.from("user_events")
      .select("product_id, products(category)")
      .eq("user_id", session.user.id)
      .eq("event_type", "view")
      .limit(20);

    const categories = {};
    (events || []).forEach(e => {
      const cat = e.products?.category;
      if (cat) categories[cat] = (categories[cat] || 0) + 1;
    });

    const topCategory = Object.entries(categories).sort((a, b) => b[1] - a[1])[0]?.[0];

    if (topCategory) {
      const { data } = await sb.from("products")
        .select("*")
        .eq("status", "active")
        .eq("category", topCategory)
        .order("views", { ascending: false })
        .limit(8);
      products = data || [];
    }
  }

  if (!products.length) {
    const { data } = await sb.from("products")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(8);
    products = data || [];
  }

  if (!products.length) {
    recentProducts.innerHTML = "<p style='color:#6B7280;'>No hay productos aún.</p>";
    return;
  }

  recentProducts.innerHTML = products.map(p => {
    const img = p.images?.[0];
    const media = img
      ? `<img src="${img}" alt="${p.title}" style="width:100%; height:200px; object-fit:cover;">`
      : (p.video_url ? `<video src="${p.video_url}" muted style="width:100%; height:200px; object-fit:cover;"></video>` : `<div style="height:200px; background:#f3f4f6;"></div>`);
    return `
      <a href="product.html?id=${p.id}" class="product-card" style="text-decoration:none; color:inherit; border:1px solid #e5e7eb; border-radius:8px; overflow:hidden; background:white; transition:box-shadow 0.2s;">
        ${media}
        <div style="padding:12px;">
          <div style="font-size:14px; font-weight:500; margin-bottom:4px; line-height:1.3;">${p.title}</div>
          <div style="font-size:18px; font-weight:600; color:#00A86B;">$${Number(p.price).toFixed(2)}</div>
        </div>
      </a>`;
  }).join("");
}

loadRecommended();
