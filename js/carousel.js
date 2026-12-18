const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const carousel = document.getElementById("carousel");

let products = [];
let currentIndex = 0;
let progressInterval = null;
let autoAdvanceTimeout = null;

const PRIORITY_TIMES = { low: 4000, medium: 7000, high: 10000 };

function getPriority(product) {
  if (product.video_url) return "high";
  if (product.images && product.images.length >= 3) return "medium";
  return "low";
}

function getDuration(product) {
  return PRIORITY_TIMES[getPriority(product)];
}

function startProgress(duration) {
  clearInterval(progressInterval);
  clearTimeout(autoAdvanceTimeout);
  const bar = document.querySelector(".slide.active .progress-bar");
  if (!bar) return;
  bar.style.width = "0%";
  const start = Date.now();
  progressInterval = setInterval(() => {
    const elapsed = Date.now() - start;
    const percent = Math.min((elapsed / duration) * 100, 100);
    bar.style.width = percent + "%";
    if (percent >= 100) clearInterval(progressInterval);
  }, 50);
  autoAdvanceTimeout = setTimeout(goToNext, duration);
}

function goToNext() {
  if (currentIndex < products.length - 1) {
    currentIndex++;
    document.querySelectorAll(".slide")[currentIndex].scrollIntoView({ behavior: "smooth" });
  }
}

function activateSlide(index) {
  document.querySelectorAll(".slide").forEach(s => s.classList.remove("active"));
  const slides = document.querySelectorAll(".slide");
  if (slides[index]) {
    slides[index].classList.add("active");
    startProgress(getDuration(products[index]));
    const video = slides[index].querySelector("video");
    if (video) { video.currentTime = 0; video.play().catch(() => {}); }
  }
}

async function load() {
  const { data } = await sb.from("products").select("*").eq("status", "active").order("created_at", { ascending: false }).limit(40);
  products = data || [];
  if (products.length === 0) {
    carousel.innerHTML = "<p style='color:white;text-align:center;padding-top:40vh;'>No hay productos aún.</p>";
    return;
  }
  carousel.innerHTML = products.map((p, i) => {
    const media = p.video_url
      ? `<video src="${p.video_url}" muted loop playsinline></video>`
      : `<img src="${p.images?.[0] || ''}" alt="${p.title}">`;
    return `
      <div class="slide ${i === 0 ? 'active' : ''}" data-index="${i}">
        <div class="progress-container"><div class="progress-bar"></div></div>
        ${media}
        <div class="slide-info">
          <h2>${p.title}</h2>
          <div>$${Number(p.price).toFixed(2)}</div>
        </div>
      </div>`;
  }).join("");

  document.querySelectorAll(".slide").forEach(slide => {
    slide.addEventListener("click", () => {
      location.href = `product.html?id=${products[slide.dataset.index].id}`;
    });
  });

  let scrollTimeout;
  carousel.addEventListener("scroll", () => {
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      const slides = document.querySelectorAll(".slide");
      let closest = 0, minDist = Infinity;
      slides.forEach((slide, i) => {
        const dist = Math.abs(slide.getBoundingClientRect().top);
        if (dist < minDist) { minDist = dist; closest = i; }
      });
      if (closest !== currentIndex) {
        currentIndex = closest;
        activateSlide(currentIndex);
      }
    }, 120);
  });

  activateSlide(0);
}

load();
