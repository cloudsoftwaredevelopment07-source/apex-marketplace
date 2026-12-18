import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import {
  createConversation,
  findConversation,
  getChatProduct,
  listConversations,
  listMessages,
  markConversationRead,
  sendMessage,
  touchConversation,
  uploadProductFile,
} from "../lib/api";
import { supabase } from "../lib/supabase";

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function Chat() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [mobileChat, setMobileChat] = useState(false);
  const [listStatus, setListStatus] = useState("loading");
  const messagesRef = useRef(null);
  const imageRef = useRef(null);

  useEffect(() => {
    document.title = "Mensajes • APEX";
  }, []);

  async function refreshList() {
    const rows = await listConversations(user.id);
    setConversations(rows);
    setListStatus(rows.length ? "ready" : "empty");
    return rows;
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = await refreshList();
      const productId = params.get("product");
      if (!productId || cancelled) return;
      const product = await getChatProduct(productId);
      if (!product || cancelled) return;
      let existing = await findConversation(productId, user.id);
      if (!existing) {
        existing = await createConversation({
          product_id: productId,
          buyer_id: user.id,
          seller_id: product.seller_id,
        });
        if (!cancelled) await refreshList();
      }
      if (!cancelled && existing) {
        await openConversation(existing.id, product.title, "Vendedor");
      }
    })().catch((err) => {
      if (!cancelled) window.alert(err.message);
    });
    return () => {
      cancelled = true;
    };
  }, [user.id, params]);

  useEffect(() => {
    if (!active?.id) return undefined;
    const channel = supabase
      .channel(`chat-${active.id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${active.id}`,
      }, (payload) => {
        setMessages((current) => (
          current.some((message) => message.id === payload.new.id) ? current : [...current, payload.new]
        ));
        if (payload.new.sender_id !== user.id) {
          markConversationRead(active.id, user.id).catch(() => {});
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [active?.id, user.id]);

  useEffect(() => {
    if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [messages, active?.id]);

  async function openConversation(id, title, role) {
    setActive({ id, title, role });
    setMobileChat(true);
    const rows = await listMessages(id);
    setMessages(rows);
    markConversationRead(id, user.id).catch(() => {});
  }

  async function onSend(event) {
    event.preventDefault();
    const content = text.trim();
    if (!content || !active) return;
    setText("");
    const created = await sendMessage({
      conversation_id: active.id,
      sender_id: user.id,
      content,
    });
    setMessages((current) => (current.some((message) => message.id === created.id) ? current : [...current, created]));
    await touchConversation(active.id);
  }

  async function onImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !active) return;
    try {
      const safe = file.name.replace(/[^a-zA-Z0-9.]/g, "_");
      const url = await uploadProductFile(user.id, file, { path: `${user.id}/${Date.now()}-${safe}` });
      const created = await sendMessage({
        conversation_id: active.id,
        sender_id: user.id,
        content: "",
        image_url: url,
      });
      setMessages((current) => (current.some((message) => message.id === created.id) ? current : [...current, created]));
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <Layout footer={false}>
      <div className="chat-layout">
        <aside className={`sidebar${mobileChat ? " hidden" : ""}`}>
          <div className="sidebar-header">Conversaciones</div>
          <div className="conv-list">
            {listStatus === "empty" && <div style={{ padding: 20, color: "#6B7280", textAlign: "center" }}>No hay conversaciones</div>}
            {listStatus === "ready" && conversations.map((conversation) => {
              const isBuyer = conversation.buyer_id === user.id;
              const title = conversation.products?.title || "Producto";
              const role = isBuyer ? "Vendedor" : "Comprador";
              return (
                <button
                  type="button"
                  key={conversation.id}
                  className={`conv-item${active?.id === conversation.id ? " active" : ""}`}
                  onClick={() => openConversation(conversation.id, title, role)}
                >
                  <div className="conv-avatar">{isBuyer ? "V" : "C"}</div>
                  <div className="conv-info">
                    <div className="conv-name">{title}</div>
                    <div className="conv-preview">Sin mensajes</div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <main className={`chat-main${mobileChat ? " active" : ""}`}>
          {!active && <div className="empty">Selecciona una conversación</div>}
          {active && (
            <div className="active-chat">
              <div className="chat-header">
                <button type="button" className="back-btn" onClick={() => setMobileChat(false)}>←</button>
                <div>
                  <div style={{ fontWeight: 600 }}>{active.title}</div>
                  <span style={{ fontSize: 12, color: "#6B7280" }}>{active.role}</span>
                </div>
              </div>
              <div className="messages" ref={messagesRef}>
                {messages.map((message) => {
                  const mine = message.sender_id === user.id;
                  return (
                    <div key={message.id} className={`message ${mine ? "mine" : "theirs"}`}>
                      <div className="bubble">
                        {message.content}
                        {message.image_url && <img src={message.image_url} alt="" />}
                      </div>
                      <div className="time">
                        {formatTime(message.created_at)}
                        {mine ? (message.read_at ? " ✓✓" : "") : ""}
                      </div>
                    </div>
                  );
                })}
              </div>
              <form className="chat-input" onSubmit={onSend}>
                <input ref={imageRef} type="file" accept="image/*" hidden onChange={onImage} />
                <button type="button" className="btn btn-outline" style={{ padding: "8px 12px", borderRadius: "50%" }} onClick={() => imageRef.current?.click()}>📷</button>
                <input type="text" value={text} onChange={(event) => setText(event.target.value)} placeholder="Escribe un mensaje..." autoComplete="off" />
                <button type="submit" className="btn btn-primary icon-btn">➤</button>
              </form>
            </div>
          )}
        </main>
      </div>
    </Layout>
  );
}
