const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const profileLoading = document.getElementById("profileLoading");
const profileForm = document.getElementById("profileForm");
const fullNameInput = document.getElementById("fullName");
const profileEmail = document.getElementById("profileEmail");
const bioInput = document.getElementById("bio");
const avatarPreview = document.getElementById("avatarPreview");
const avatarInput = document.getElementById("avatarInput");
const profileMessage = document.getElementById("profileMessage");
const logoutBtn = document.getElementById("logoutBtn");

let currentUser = null;
let avatarFile = null;

async function loadProfile() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    window.location.href = "index.html";
    return;
  }

  currentUser = session.user;

  const { data: profile } = await sb
    .from("profiles")
    .select("*")
    .eq("id", currentUser.id)
    .single();

  profileEmail.value = currentUser.email;
  fullNameInput.value = profile?.full_name || "";
  bioInput.value = profile?.bio || "";

  if (profile?.avatar_url) {
    avatarPreview.src = profile.avatar_url;
  } else {
    avatarPreview.src = "https://ui-avatars.com/api/?name=" + encodeURIComponent(profile?.full_name || "U") + "&background=00A86B&color=fff";
  }

  profileLoading.classList.add("hidden");
  profileForm.classList.remove("hidden");
}

avatarInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  avatarFile = file;
  const reader = new FileReader();
  reader.onload = (ev) => avatarPreview.src = ev.target.result;
  reader.readAsDataURL(file);
});

profileForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  profileMessage.textContent = "Guardando...";
  profileMessage.style.color = "#6B7280";

  let avatarUrl = avatarPreview.src.startsWith("http") ? avatarPreview.src : null;

  if (avatarFile) {
    const fileName = `avatars/${currentUser.id}-${Date.now()}.${avatarFile.name.split('.').pop()}`;
    const { error: upErr } = await sb.storage.from("product-images").upload(fileName, avatarFile, { upsert: true });
    if (!upErr) {
      const { data } = sb.storage.from("product-images").getPublicUrl(fileName);
      avatarUrl = data.publicUrl;
    }
  }

  const { error } = await sb.from("profiles").upsert({
    id: currentUser.id,
    full_name: fullNameInput.value.trim(),
    bio: bioInput.value.trim(),
    avatar_url: avatarUrl,
    updated_at: new Date().toISOString()
  });

  if (error) {
    profileMessage.textContent = "Error: " + error.message;
    profileMessage.style.color = "#DC2626";
  } else {
    profileMessage.textContent = "Perfil actualizado correctamente";
    profileMessage.style.color = "#00A86B";
    avatarFile = null;
  }
});

logoutBtn.addEventListener("click", async () => {
  await sb.auth.signOut();
  window.location.href = "index.html";
});

loadProfile();
