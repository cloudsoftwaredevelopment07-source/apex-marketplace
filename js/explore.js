const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const productsGrid = document.getElementById("productsGrid");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const loginBtn = document.getElementById("loginBtn");
const userMenu = document.getElementById("userMenu");
const logoutBtn = document.getElementById("logoutBtn");

async function initAuth() {
  const { data: { session } } = await sb.auth.getSession();
  if (session) {
    loginBtn?.classList.add("hidden");
    userMenu?.classList.remove("hidden");
  }
}

logoutBtn?.addEventListener("click", async () => {
  await sb.auth.signOut();
  location.reload();
});

async function loadProducts() {
  let query = sb.from("products").select("*").eq("status", "active").order("created_at", { ascending: false });
  const search = searchInput.value.trim();
  const category = categoryFilter.value;
  if (search) query = query.ilike("title", `%${search}%`);
  if (category) query = query.eq("category", category);

  const { data, error } = await query;
  if (error || !data || data.length === 0) {
    productsGrid.innerHTML = "<p style='color:#6B7280;'>No se encontraron productos.</p>";
    return;
  }

  productsGrid.innerHTML = data.map(p => {
    const hasVideo = !!p.video_url;
    const media = hasVideo
      ? `<div class="media-wrap"><video src="${p.video_url}" muted playsinline></video><span class="video-badge">Video</span></div>`
      : (p.images?.[0] ? `<img src="${p.images[0]}" alt="${p.title}">` : `<div style="height:200px;background:#f4f4f5;"></div>`);

    return `
      <a href="product.html?id=${p.id}" class="product-card">
        ${media}
        <div class="product-info">
          <h3>${p.title}</h3>
          <div class="price">$${Number(p.price).toFixed(2)}</div>
        </div>
      </a>`;
  }).join("");
}

searchInput.addEventListener("input", loadProducts);
categoryFilter.addEventListener("change", loadProducts);
initAuth();
loadProducts();
