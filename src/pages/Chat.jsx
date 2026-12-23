import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import { formatCents, money } from "../constants";
import { useAuth } from "../context/AuthContext";
import {
  createChatOffer,
  createConversation,
  findChatOrder,
  findConversation,
  getChatBanner,
  getChatProduct,
  getStage5Schema,
  listChatOffers,
  listConversationReads,
  listConversations,
  listMessages,
  markConversationRead,
  respondChatOffer,
  sendMessage,
  touchConversation,
  uploadProductFile,
} from "../lib/api";
import { chatSafetyError } from "../lib/chatSafety";
import { toWebpPhoto } from "../lib/photo";
import { productPath } from "../lib/slug";
import { supabase } from "../lib/supabase";

const ORDER_STATUS = {
  pending_payment: "Pendiente de pago",
  protected: "Pago Protegido",
  held: "Pago Protegido",
  released: "Liberado al vendedor",
  cancelled: "Cancelado",
};

const OFFER_STATUS = {
  pending: "Pendiente",
  accepted: "Aceptada",
  countered: "Contraofertada",
  declined: "Rechazada",
};

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    const update = () => {
      if (!viewport) {
        root.style.setProperty("--kb-inset", "0px");
        return;
      }
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      root.style.setProperty("--kb-inset", `${Math.round(inset)}px`);
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      root.style.setProperty("--kb-inset", "0px");
    };
  }, []);
}

function subscribeConversation(conversationId, handlers, schema) {
  let channel = null;
  let closed = false;
  let fellBack = false;

  const attach = (name, isPrivate) => {
    const next = supabase.channel(name, isPrivate ? { config: { private: true } } : undefined);
    next.on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "messages",
      filter: `conversation_id=eq.${conversationId}`,
    }, handlers.onMessage);
    if (schema.offers) {
      next.on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "chat_offers",
        filter: `conversation_id=eq.${conversationId}`,
      }, handlers.onOffer);
    }
    if (schema.reads) {
      next.on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "conversation_reads",
        filter: `conversation_id=eq.${conversationId}`,
      }, handlers.onRead);
    }
    next.subscribe((status) => {
      if (closed || !isPrivate || fellBack) return;
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        fellBack = true;
        supabase.removeChannel(next);
        attach(`chat-${conversationId}`, false);
      }
    });
    channel = next;
  };

  attach(`conversation:${conversationId}`, true);
  return () => {
    closed = true;
    if (channel) supabase.removeChannel(channel);
  };
}

export default function Chat() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [offers, setOffers] = useState([]);
  const [reads, setReads] = useState([]);
  const [banner, setBanner] = useState(null);
  const [order, setOrder] = useState(null);
  const [offersReady, setOffersReady] = useState(false);
  const [text, setText] = useState("");
  const [offerAmount, setOfferAmount] = useState("");
  const [counterFor, setCounterFor] = useState(null);
  const [composerError, setComposerError] = useState("");
  const [mobileChat, setMobileChat] = useState(false);
  const [listStatus, setListStatus] = useState("loading");
  const [stage5, setStage5] = useState({ reads: false, offers: false });
  const messagesRef = useRef(null);
  const imageRef = useRef(null);
  useKeyboardInset();

  useEffect(() => {
    getStage5Schema().then(setStage5).catch(() => {});
  }, []);

  useEffect(() => {
    document.title = "Mensajes • APEX";
    document.body.classList.add("chat-body");
    return () => document.body.classList.remove("chat-body");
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
        await openConversation(existing, product.title, "Vendedor");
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
    return subscribeConversation(active.id, {
      onMessage: (payload) => {
        setMessages((current) => (
          current.some((message) => message.id === payload.new.id) ? current : [...current, payload.new]
        ));
        if (payload.new.sender_id !== user.id) {
          markConversationRead(active.id, user.id).catch(() => {});
        }
      },
      onOffer: () => {
        listChatOffers(active.id).then(setOffers).catch(() => {});
      },
      onRead: () => {
        listConversationReads(active.id).then(setReads).catch(() => {});
      },
    }, stage5);
  }, [active?.id, user.id, stage5]);

  useEffect(() => {
    if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [messages, offers, active?.id]);

  const timeline = useMemo(() => {
    const rows = [
      ...messages.map((message) => ({ type: "message", at: message.created_at, id: `m-${message.id}`, message })),
      ...offers.map((offer) => ({ type: "offer", at: offer.created_at, id: `o-${offer.id}`, offer })),
    ];
    return rows.sort((a, b) => new Date(a.at) - new Date(b.at));
  }, [messages, offers]);

  const otherReadAt = reads.find((row) => row.user_id !== user.id)?.last_read_at || null;

  async function openConversation(conversation, title, role) {
    const row = typeof conversation === "string"
      ? conversations.find((item) => item.id === conversation)
      : conversation;
    if (!row) return;
    setActive({
      id: row.id,
      title,
      role,
      product_id: row.product_id,
      buyer_id: row.buyer_id,
      seller_id: row.seller_id,
    });
    setMobileChat(true);
    setComposerError("");
    setCounterFor(null);
    setOfferAmount("");
    const [messageRows, offerRows, readRows, schema, product] = await Promise.all([
      listMessages(row.id),
      listChatOffers(row.id),
      listConversationReads(row.id),
      getStage5Schema(),
      row.product_id ? getChatBanner(row.product_id).catch(() => null) : Promise.resolve(null),
    ]);
    setMessages(messageRows);
    setOffers(offerRows);
    setReads(readRows);
    setOffersReady(schema.offers);
    setStage5(schema);
    setBanner(product);
    markConversationRead(row.id, user.id).catch(() => {});
    if (row.product_id && row.buyer_id && row.seller_id) {
      findChatOrder(row.product_id, row.buyer_id, row.seller_id)
        .then(setOrder)
        .catch(() => setOrder(null));
    } else {
      setOrder(null);
    }
  }

  async function onSend(event) {
    event.preventDefault();
    const content = text.trim();
    if (!content || !active) return;
    const blocked = chatSafetyError(content);
    if (blocked) {
      setComposerError(blocked);
      return;
    }
    setComposerError("");
    setText("");
    try {
      const created = await sendMessage({
        conversation_id: active.id,
        sender_id: user.id,
        content,
      });
      setMessages((current) => (current.some((message) => message.id === created.id) ? current : [...current, created]));
      await touchConversation(active.id);
    } catch (err) {
      setText(content);
      setComposerError(err.message);
    }
  }

  async function onImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !active) return;
    try {
      const converted = await toWebpPhoto(file);
      const url = await uploadProductFile(user.id, converted.file, {
        path: `${user.id}/chat-${Date.now()}.webp`,
      });
      const created = await sendMessage({
        conversation_id: active.id,
        sender_id: user.id,
        content: "",
        image_url: url,
      });
      setMessages((current) => (current.some((message) => message.id === created.id) ? current : [...current, created]));
      await touchConversation(active.id);
    } catch (err) {
      window.alert(err.message);
    }
  }

  async function onOffer(event) {
    event.preventDefault();
    if (!active || !offersReady) return;
    const amount = offerAmount.trim();
    if (!amount) return;
    try {
      const created = await createChatOffer(active.id, amount, counterFor);
      const row = Array.isArray(created) ? created[0] : created;
      setOffers((current) => {
        const next = current.map((offer) => (
          counterFor && offer.id === counterFor ? { ...offer, status: "countered" } : offer
        ));
        return row?.id && !next.some((offer) => offer.id === row.id) ? [...next, row] : next;
      });
      setOfferAmount("");
      setCounterFor(null);
      setComposerError("");
      await touchConversation(active.id);
    } catch (err) {
      setComposerError(err.message);
    }
  }

  async function onRespond(offerId, action) {
    try {
      const updated = await respondChatOffer(offerId, action);
      const row = Array.isArray(updated) ? updated[0] : updated;
      setOffers((current) => current.map((offer) => (offer.id === offerId ? { ...offer, ...row } : offer)));
    } catch (err) {
      setComposerError(err.message);
    }
  }

  const bannerImage = banner?.images?.[0];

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
                  onClick={() => openConversation(conversation, title, role)}
                >
                  <div className="conv-avatar">{isBuyer ? "V" : "C"}</div>
                  <div className="conv-info">
                    <div className="conv-name">{title}</div>
                    <div className="conv-preview">{role}</div>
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
              {banner && (
                <Link className="chat-banner" to={productPath(banner)}>
                  {bannerImage ? <img src={bannerImage} alt="" /> : <div className="chat-banner-fallback" />}
                  <div className="chat-banner-copy">
                    <strong>{banner.title}</strong>
                    <span>{money(banner.price)}</span>
                    {order && (
                      <span className="chat-banner-order">
                        {ORDER_STATUS[order.status] || order.status}
                        {order.buyer_total_cents != null ? ` · ${formatCents(order.buyer_total_cents)}` : ""}
                      </span>
                    )}
                  </div>
                </Link>
              )}
              <div className="messages" ref={messagesRef}>
                {timeline.map((item) => {
                  if (item.type === "offer") {
                    const offer = item.offer;
                    const mine = offer.sender_id === user.id;
                    return (
                      <div key={item.id} className={`message ${mine ? "mine" : "theirs"}`}>
                        <div className="bubble offer-bubble">
                          <div className="offer-label">Oferta</div>
                          <strong>{formatCents(offer.amount_cents)}</strong>
                          <div className="offer-status">{OFFER_STATUS[offer.status] || offer.status}</div>
                          {!mine && offer.status === "pending" && (
                            <div className="offer-actions">
                              <button type="button" className="btn btn-primary" onClick={() => onRespond(offer.id, "accepted")}>Aceptar</button>
                              <button type="button" className="btn btn-outline" onClick={() => { setCounterFor(offer.id); setOfferAmount(""); }}>Contraofertar</button>
                            </div>
                          )}
                        </div>
                        <div className="time">{formatTime(offer.created_at)}</div>
                      </div>
                    );
                  }
                  const message = item.message;
                  const mine = message.sender_id === user.id;
                  const read = mine && (
                    otherReadAt
                      ? new Date(otherReadAt) >= new Date(message.created_at)
                      : Boolean(message.read_at)
                  );
                  const blocked = chatSafetyError(message.content);
                  return (
                    <div key={item.id} className={`message ${mine ? "mine" : "theirs"}`}>
                      <div className="bubble">
                        {message.content}
                        {blocked && <div className="chat-safety-note">Contenido bloqueado por seguridad. No abras enlaces ni compartas códigos.</div>}
                        {message.image_url && <img src={message.image_url} alt="" />}
                      </div>
                      <div className="time">
                        {formatTime(message.created_at)}
                        {mine ? (read ? " ✓✓" : " ✓") : ""}
                      </div>
                    </div>
                  );
                })}
              </div>
              {composerError && <div className="chat-error">{composerError}</div>}
              <form className="chat-offer" onSubmit={onOffer}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={offerAmount}
                  onChange={(event) => setOfferAmount(event.target.value)}
                  placeholder={counterFor ? "Monto de la contraoferta" : "Monto de la oferta"}
                  disabled={!offersReady}
                  autoComplete="off"
                />
                <button type="submit" className="btn btn-outline" disabled={!offersReady}>
                  {counterFor ? "Contraofertar" : "Hacer oferta"}
                </button>
              </form>
              {!offersReady && <div className="chat-offer-note">Las ofertas se activan al aplicar la migración del chat.</div>}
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
