const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const container = document.getElementById("reelsContainer");

async function loadReels() {
  const { data, error } = await sb.from("products")
    .select("id, title, price, video_url, videos")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    container.innerHTML = `<div style="height:100vh;display:flex;align-items:center;justify-content:center;color:#9ca3af;">Error al cargar</div>`;
    return;
  }

  const reels = (data || []).filter(p => p.video_url || (p.videos && p.videos.length > 0));

  if (!reels.length) {
    container.innerHTML = `<div style="height:100vh;display:flex;align-items:center;justify-content:center;color:#9ca3af;">No hay reels disponibles</div>`;
    return;
  }

  container.innerHTML = reels.map((p, i) => {
    const url = (p.videos && p.videos[0]) || p.video_url;
    return `
      <div class="reel" data-index="${i}">
        <video src="${url}" loop playsinline muted ${i === 0 ? "autoplay" : ""}></video>
        <div class="reel-info">
          <h3>${p.title}</h3>
          <div class="price">$${Number(p.price).toFixed(2)}</div>
        </div>
        <div class="reel-actions">
          <button class="action-btn" onclick="location.href='product.html?id=${p.id}'">🛒</button>
          <button class="action-btn" onclick="location.href='chat.html?product=${p.id}'">💬</button>
        </div>
        <div class="progress" id="progress-${i}"></div>
      </div>`;
  }).join("");

  const videos = container.querySelectorAll("video");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const video = entry.target;
      const index = entry.target.closest(".reel").dataset.index;
      const bar = document.getElementById(`progress-${index}`);
      if (entry.isIntersecting) {
        video.muted = false;
        video.play().catch(() => {});
        const update = () => {
          if (video.paused) return;
          if (bar && video.duration) bar.style.width = (video.currentTime / video.duration * 100) + "%";
          requestAnimationFrame(update);
        };
        update();
      } else {
        video.pause();
        video.currentTime = 0;
        if (bar) bar.style.width = "0%";
      }
    });
  }, { threshold: 0.6 });

  videos.forEach(v => observer.observe(v));
}

loadReels();
