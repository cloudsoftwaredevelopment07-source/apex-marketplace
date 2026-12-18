const SUPABASE_URL = "https://ssvhmzeqyrkbccnrmskn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzdmhtemVxeXJrYmNjbnJtc2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4ODkxNjMsImV4cCI6MjExMTQ2NTE2M30.U27vepgc3eJOaqleNceSZKrQ-6vGrKNtYDOGbdTFglE";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const sidebar = document.getElementById("sidebar");
const chatMain = document.getElementById("chatMain");
const convList = document.getElementById("convList");
const emptyState = document.getElementById("emptyState");
const activeChat = document.getElementById("activeChat");
const chatTitle = document.getElementById("chatTitle");
const roleBadge = document.getElementById("roleBadge");
const messagesEl = document.getElementById("messages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const backBtn = document.getElementById("backBtn");
const logoutBtn = document.getElementById("logoutBtn");

let currentUser = null;
let currentConversation = null;
let realtimeChannel = null;

async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    location.href = "index.html";
    return;
  }
  currentUser = session.user;
  await loadConversations();

  const params = new URLSearchParams(location.search);
  const productId = params.get("product");
  if (productId) await startChatWithProduct(productId);
}

async function loadConversations() {
  const { data: convs } = await sb
    .from("conversations")
    .select(`
      id, product_id, buyer_id, seller_id, updated_at,
      products(title)
    `)
    .or(`buyer_id.eq.${currentUser.id},seller_id.eq.${currentUser.id}`)
    .order("updated_at", { ascending: false });

  if (!convs?.length) {
    convList.innerHTML = "<div style='padding:20px; color:#6B7280; text-align:center;'>No hay conversaciones</div>";
    return;
  }

  convList.innerHTML = convs.map(c => {
    const isBuyer = c.buyer_id === currentUser.id;
    const otherRole = isBuyer ? "V" : "C";
    return `
      <div class="conv-item" data-id="${c.id}" onclick="openConversation('${c.id}', '${(c.products?.title || "Producto").replace(/'/g, "\\'")}', '${isBuyer ? "Vendedor" : "Comprador"}')">
        <div class="conv-avatar">${otherRole}</div>
        <div class="conv-info">
          <div class="conv-name">${c.products?.title || "Producto"}</div>
          <div class="conv-preview">Sin mensajes</div>
        </div>
      </div>`;
  }).join("");
}

window.openConversation = async function(convId, title, role) {
  currentConversation = convId;
  chatTitle.textContent = title;
  roleBadge.textContent = role;
  emptyState.style.display = "none";
  activeChat.style.display = "flex";

  if (window.innerWidth <= 768) {
    sidebar.classList.add("hidden");
    chatMain.classList.add("active");
  }

  document.querySelectorAll(".conv-item").forEach(el => el.classList.remove("active"));
  document.querySelector(`.conv-item[data-id="${convId}"]`)?.classList.add("active");

  await loadMessages(convId);
  subscribeRealtime(convId);
  markAsRead(convId);
};

backBtn.onclick = () => {
  sidebar.classList.remove("hidden");
  chatMain.classList.remove("active");
  activeChat.style.display = "none";
  emptyState.style.display = "flex";
};

async function loadMessages(convId) {
  const { data } = await sb.from("messages")
    .select("*")
    .eq("conversation_id", convId)
    .order("created_at", { ascending: true });

  messagesEl.innerHTML = (data || []).map(m => renderMessage(m)).join("");
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function renderMessage(m) {
  const isMine = m.sender_id === currentUser.id;
  const time = new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const read = m.read_at ? " ✓✓" : "";
  let content = m.content || "";
  if (m.image_url) content += `<br><img src="${m.image_url}" style="max-width:180px;border-radius:8px;margin-top:4px;">`;
  return `
    <div class="message ${isMine ? "mine" : "theirs"}">
      <div class="bubble">${content}</div>
      <div class="time">${time}${isMine ? read : ""}</div>
    </div>`;
}

function subscribeRealtime(convId) {
  if (realtimeChannel) sb.removeChannel(realtimeChannel);
  realtimeChannel = sb.channel(`chat-${convId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${convId}` }, (payload) => {
      messagesEl.insertAdjacentHTML("beforeend", renderMessage(payload.new));
      messagesEl.scrollTop = messagesEl.scrollHeight;
      if (payload.new.sender_id !== currentUser.id) markAsRead(convId);
    })
    .subscribe();
}

async function markAsRead(convId) {
  await sb.from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", convId)
    .neq("sender_id", currentUser.id)
    .is("read_at", null);
}

async function startChatWithProduct(productId) {
  const { data: product } = await sb.from("products").select("id, title, seller_id").eq("id", productId).single();
  if (!product) return;

  let { data: existing } = await sb.from("conversations")
    .select("id")
    .eq("product_id", productId)
    .eq("buyer_id", currentUser.id)
    .maybeSingle();

  if (!existing) {
    const { data: created, error } = await sb.from("conversations").insert({
      product_id: productId,
      buyer_id: currentUser.id,
      seller_id: product.seller_id
    }).select().single();
    if (error) { alert(error.message); return; }
    existing = created;
    await loadConversations();
  }

  if (existing) {
    openConversation(existing.id, product.title, "Vendedor");
  }
}

messageForm.onsubmit = async (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text || !currentConversation) return;

  const { error } = await sb.from("messages").insert({
    conversation_id: currentConversation,
    sender_id: currentUser.id,
    content: text
  });
  if (error) { alert(error.message); return; }

  messageInput.value = "";
  await sb.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", currentConversation);
};

document.getElementById("imageBtn").onclick = () => document.getElementById("imageInput").click();
document.getElementById("imageInput").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file || !currentConversation) return;
  const path = `${currentUser.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
  const { error } = await sb.storage.from("product-images").upload(path, file);
  if (error) return alert(error.message);
  const url = sb.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  await sb.from("messages").insert({
    conversation_id: currentConversation,
    sender_id: currentUser.id,
    content: "",
    image_url: url
  });
  e.target.value = "";
};

logoutBtn.onclick = async () => {
  await sb.auth.signOut();
  location.href = "index.html";
};

init();
