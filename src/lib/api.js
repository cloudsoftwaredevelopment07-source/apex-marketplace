import { CATEGORIES } from "../constants";
import { supabase } from "./supabase";
import { columnList, pick } from "./security/columns";
import { productMatchesQuery, sortProducts } from "./search";
import { isProductId, productSlug } from "./slug";

const PRODUCT_PUBLIC = columnList("products", "public");
const PROFILE_SELF = columnList("profiles", "self");
const MESSAGE_READ = columnList("messages", "read");
const CONVERSATION_READ = columnList("conversations", "read");
const ORDER_READ = columnList("orders", "buyerRead");

export function sanitizeFileName(name) {
  return String(name || "file")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9.\-_]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 60);
}

export async function uploadProductFile(userId, file, options = {}) {
  const safe = sanitizeFileName(file.name);
  const path = options.path || `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safe}`;
  const { error } = await supabase.storage.from("product-images").upload(path, file, {
    upsert: Boolean(options.upsert),
  });
  if (error) throw error;
  return supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

let stage2Schema = null;

function missingRelation(error) {
  const code = error?.code || "";
  const message = error?.message || "";
  return code === "PGRST205" || code === "42P01" || code === "PGRST204" || code === "42703"
    || /Could not find the (table|.*column)/i.test(message)
    || /column .* does not exist/i.test(message);
}

export async function getStage2Schema() {
  if (stage2Schema) return stage2Schema;
  const categories = await supabase.from("categories").select(columnList("categories", "public")).limit(1);
  const media = await supabase.from("product_media").select(columnList("product_media", "public")).limit(1);
  const categoryId = await supabase.from("products").select(columnList("products", "categoryIdProbe")).limit(1);
  stage2Schema = {
    categories: !categories.error,
    productMedia: !media.error,
    categoryId: !categoryId.error,
  };
  return stage2Schema;
}

let stage3Schema = null;

export async function getStage3Schema() {
  if (stage3Schema) return stage3Schema;
  const slug = await supabase.from("products").select(columnList("products", "slugProbe")).limit(1);
  const search = await supabase.rpc("search_products", {
    q: "",
    sort_key: "recent",
    only_video: false,
  });
  stage3Schema = {
    slug: !slug.error,
    search: !search.error,
  };
  return stage3Schema;
}

async function productPublicColumns() {
  const schema = await getStage2Schema();
  const stage3 = await getStage3Schema();
  if (stage3.slug && schema.categoryId) return columnList("products", "publicStage3");
  return schema.categoryId ? columnList("products", "publicStage2") : PRODUCT_PUBLIC;
}

function safeSlug(value) {
  return /^[a-z0-9-]+$/.test(value || "") ? value : null;
}

function safeUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || "") ? value : null;
}

async function applyCategoryFilter(query, category) {
  const slug = safeSlug(category);
  if (!slug) return query.eq("category", category);
  const schema = await getStage2Schema();
  if (schema.categoryId && schema.categories) {
    const categories = await listCategories();
    const match = categories.find((row) => row.value === slug && safeUuid(row.id));
    if (match) {
      return query.or(`category_id.eq.${match.id},and(category_id.is.null,category.eq.${slug})`);
    }
  }
  return query.eq("category", slug);
}

async function hydrateProducts(rows) {
  const products = (rows || []).map((row) => ({ ...row }));
  if (!products.length) return products;
  const schema = await getStage2Schema();

  if (schema.categoryId && schema.categories) {
    const categories = await listCategories();
    const slugById = {};
    categories.forEach((row) => {
      if (row.id) slugById[row.id] = row.value;
    });
    products.forEach((product) => {
      if (product.category_id && slugById[product.category_id]) {
        product.category = slugById[product.category_id];
      }
    });
  }

  if (!schema.productMedia) return products;

  const ids = products.map((product) => product.id).filter(Boolean);
  const { data, error } = await supabase
    .from("product_media")
    .select(columnList("product_media", "public"))
    .in("product_id", ids)
    .order("sort_order", { ascending: true });
  if (error) throw error;

  const grouped = {};
  (data || []).forEach((row) => {
    if (!grouped[row.product_id]) grouped[row.product_id] = [];
    grouped[row.product_id].push(row);
  });

  return products.map((product) => {
    const media = grouped[product.id] || [];
    if (!media.length) return product;
    const images = media.filter((row) => row.kind === "image").map((row) => row.public_url);
    const videos = media.filter((row) => row.kind === "video").map((row) => row.public_url);
    return {
      ...product,
      images,
      videos,
      video_url: videos[0] || null,
      media,
    };
  });
}

let stage6Schema = null;

export async function getStage6Schema() {
  if (stage6Schema) return stage6Schema;
  const stats = await supabase.from("user_event_stats").select(columnList("user_event_stats", "read")).limit(1);
  const likes = await supabase.from("product_likes").select(columnList("product_likes", "read")).limit(1);
  const recommend = await supabase.rpc("recommend_products", { p_limit: 1 });
  stage6Schema = {
    stats: !missingRelation(stats.error),
    likes: !missingRelation(likes.error),
    recommend: !missingFunction(recommend.error),
  };
  return stage6Schema;
}

const recordedEvents = new Set();

export async function recordUserEvent(userId, productId, eventType) {
  if (!userId || !productId || !eventType) return;
  const key = `${userId}:${productId}:${eventType}`;
  if (recordedEvents.has(key)) return;
  recordedEvents.add(key);

  try {
    const schema = await getStage6Schema();
    if (schema.stats) {
      const { error } = await supabase.rpc("record_user_event", {
        p_product_id: productId,
        p_event_type: eventType,
      });
      if (!error) return;
      if (!missingFunction(error) && !missingRelation(error)) throw error;
    }

    if (eventType !== "view") return;
    const eventPayload = pick("user_events", "insert", {
      user_id: userId,
      product_id: productId,
      event_type: "view",
    });
    const { error } = await supabase.from("user_events").insert(eventPayload);
    if (error) throw error;
  } catch (error) {
    recordedEvents.delete(key);
    throw error;
  }
}

export async function getProductLike(userId, productId) {
  const schema = await getStage6Schema();
  if (!schema.likes || !userId || !productId) return false;
  const { data, error } = await supabase
    .from("product_likes")
    .select(columnList("product_likes", "read"))
    .eq("user_id", userId)
    .eq("product_id", productId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function toggleProductLike(productId) {
  const schema = await getStage6Schema();
  if (!schema.likes) {
    throw new Error("Los likes se activan al aplicar la migración de recomendaciones");
  }
  const { data, error } = await supabase.rpc("toggle_product_like", { p_product_id: productId });
  if (error) throw error;
  return Boolean(data);
}

export async function getRecommendedProducts(userId) {
  const schema = await getStage6Schema();
  if (schema.recommend) {
    const { data, error } = await supabase.rpc("recommend_products", { p_limit: 8 });
    if (error) throw error;
    const products = await hydrateProducts(data || []);
    return { products, personalized: Boolean(userId) && products.length > 0 };
  }

  let products = [];
  let personalized = false;
  const columns = await productPublicColumns();

  if (userId) {
    const { data: events } = await supabase
      .from("user_events")
      .select("product_id, products(category)")
      .eq("user_id", userId)
      .eq("event_type", "view")
      .limit(20);

    const categories = {};
    (events || []).forEach((event) => {
      const category = event.products?.category;
      if (category) categories[category] = (categories[category] || 0) + 1;
    });
    const topCategory = Object.entries(categories).sort((a, b) => b[1] - a[1])[0]?.[0];

    if (topCategory) {
      let query = supabase
        .from("products")
        .select(columns)
        .eq("status", "active")
        .order("views", { ascending: false })
        .limit(8);
      query = await applyCategoryFilter(query, topCategory);
      const { data } = await query;
      products = data || [];
      personalized = products.length > 0;
    }
  }

  if (!products.length) {
    const { data } = await supabase
      .from("products")
      .select(columns)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(8);
    products = data || [];
  }

  return { products: await hydrateProducts(products), personalized };
}

function applyLocalDiscovery(rows, { search, minPrice, maxPrice, sort, onlyVideo } = {}) {
  let next = rows;
  if (search) next = next.filter((product) => productMatchesQuery(product, search));
  if (minPrice !== "" && minPrice != null && Number.isFinite(Number(minPrice))) {
    next = next.filter((product) => Number(product.price) >= Number(minPrice));
  }
  if (maxPrice !== "" && maxPrice != null && Number.isFinite(Number(maxPrice))) {
    next = next.filter((product) => Number(product.price) <= Number(maxPrice));
  }
  if (onlyVideo) {
    next = next.filter((product) => product.video_url || (product.videos && product.videos.length > 0));
  }
  return sortProducts(next, sort || "recent");
}

export async function listProducts({ search, category, minPrice, maxPrice, sort, onlyVideo } = {}) {
  const stage3 = await getStage3Schema();
  if (stage3.search) {
    const { data, error } = await supabase.rpc("search_products", {
      q: search || "",
      cat: category || null,
      min_price: minPrice === "" || minPrice == null ? null : Number(minPrice),
      max_price: maxPrice === "" || maxPrice == null ? null : Number(maxPrice),
      sort_key: sort || "recent",
      only_video: Boolean(onlyVideo),
    });
    if (error) throw error;
    return hydrateProducts(data || []);
  }

  let query = supabase
    .from("products")
    .select(await productPublicColumns())
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (category) query = await applyCategoryFilter(query, category);
  const { data, error } = await query;
  if (error) throw error;
  const hydrated = await hydrateProducts(data || []);
  return applyLocalDiscovery(hydrated, { search, minPrice, maxPrice, sort, onlyVideo });
}

export async function getProduct(id) {
  const { data, error } = await supabase.from("products").select(await productPublicColumns()).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return data;
  const [product] = await hydrateProducts([data]);
  return product;
}

export async function getProductByRef(ref) {
  if (isProductId(ref)) return getProduct(ref);
  const stage3 = await getStage3Schema();
  if (stage3.slug && /^[a-z0-9-]+$/.test(ref || "")) {
    const { data, error } = await supabase
      .from("products")
      .select(await productPublicColumns())
      .eq("slug", ref)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const [product] = await hydrateProducts([data]);
    return product;
  }
  const rows = await listProducts();
  return rows.find((product) => productSlug(product) === ref) || null;
}

export async function listMyProducts(sellerId) {
  const { data, error } = await supabase
    .from("products")
    .select(await productPublicColumns())
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return hydrateProducts(data || []);
}

export async function listCategories() {
  const fallback = CATEGORIES.map((category, index) => ({
    id: null,
    value: category.value,
    label: category.label,
    sort_order: index + 1,
  }));
  const { data, error } = await supabase
    .from("categories")
    .select(columnList("categories", "public"))
    .eq("active", true)
    .order("sort_order", { ascending: true });
  if (error || !data?.length) return fallback;
  return data.map((row) => ({
    id: row.id,
    value: row.slug,
    label: row.name,
    sort_order: row.sort_order,
  }));
}

async function writeProduct(mode, id, input) {
  const scope = mode === "insert" ? "insert" : "ownerUpdate";
  const payload = pick("products", scope, input);
  const run = async (body) => {
    if (mode === "insert") {
      return supabase.from("products").insert(body).select("id").single();
    }
    return supabase.from("products").update(body).eq("id", id).select("id").single();
  };

  let { data, error } = await run(payload);
  if (error && payload.category_id && missingRelation(error)) {
    const retry = { ...payload };
    delete retry.category_id;
    ({ data, error } = await run(retry));
  }
  if (error) throw error;
  return data;
}

export async function createProduct(input) {
  return writeProduct("insert", null, input);
}

export async function updateProduct(id, input) {
  return writeProduct("update", id, input);
}

export async function listProductMedia(productId) {
  const schema = await getStage2Schema();
  if (!schema.productMedia) return [];
  const { data, error } = await supabase
    .from("product_media")
    .select(columnList("product_media", "public"))
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function replaceProductMedia(productId, rows) {
  const schema = await getStage2Schema();
  if (!schema.productMedia) return;
  const { error: deleteError } = await supabase.from("product_media").delete().eq("product_id", productId);
  if (deleteError) throw deleteError;
  if (!rows.length) return;
  const payload = rows.map((row) => pick("product_media", "insert", { ...row, product_id: productId }));
  const { error } = await supabase.from("product_media").insert(payload);
  if (error) throw error;
}

export async function setProductStatus(id, status) {
  const payload = pick("products", "statusUpdate", { status });
  const { error } = await supabase.from("products").update(payload).eq("id", id);
  if (error) throw error;
}

export async function deleteProduct(id) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function recordProductView(userId, productId, currentViews) {
  const schema = await getStage6Schema();
  if (schema.stats) {
    await recordUserEvent(userId, productId, "view");
    return;
  }

  await recordUserEvent(userId, productId, "view");

  // Direct column update matches the database today. After the CLS migration,
  // set VITE_USE_VIEW_RPC=true so only increment_product_views can change views.
  if (import.meta.env.VITE_USE_VIEW_RPC === "true") {
    const { error } = await supabase.rpc("increment_product_views", { p_product_id: productId });
    if (!error) return;
  }

  const fallback = pick("products", "viewBump", { views: (currentViews || 0) + 1 });
  await supabase.from("products").update(fallback).eq("id", productId);
}

export async function getOwnProfile(userId) {
  const { data, error } = await supabase.from("profiles").select(PROFILE_SELF).eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function ensureSignupProfile(user, email) {
  const payload = pick("profiles", "signupInsert", {
    id: user.id,
    email,
    full_name: "",
    role: "user",
  });
  const { error } = await supabase.from("profiles").upsert(payload, { onConflict: "id" });
  if (error) throw error;
}

export async function saveProfile(input) {
  const payload = pick("profiles", "selfUpsert", input);
  const { error } = await supabase.from("profiles").upsert(payload, { onConflict: "id" });
  if (error) throw error;
}

export async function getCartProduct(id) {
  const { data, error } = await supabase
    .from("products")
    .select(columnList("products", "cart"))
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return data;
  const [product] = await hydrateProducts([data]);
  return product;
}

export async function getCheckoutProduct(id) {
  const { data, error } = await supabase
    .from("products")
    .select(columnList("products", "checkout"))
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

let stage4Schema = null;

function missingFunction(error) {
  const code = error?.code || "";
  const message = error?.message || "";
  return code === "PGRST202" || /Could not find the function/i.test(message);
}

export async function getStage4Schema() {
  if (stage4Schema) return stage4Schema;
  const quote = await supabase.rpc("quote_protected_checkout", { items: [] });
  const columns = await supabase.from("orders").select(columnList("orders", "protectedRead")).limit(1);
  stage4Schema = {
    checkout: !missingFunction(quote.error),
    orderColumns: !columns.error,
  };
  return stage4Schema;
}

function cartPayload(items) {
  return (items || []).map((item) => ({
    product_id: item.id || item.product_id,
    quantity: item.qty || item.quantity || 1,
  }));
}

export async function quoteProtectedCheckout(items) {
  const { data, error } = await supabase.rpc("quote_protected_checkout", { items: cartPayload(items) });
  if (error) throw error;
  return data;
}

export async function createProtectedCheckout(items, address) {
  const { data, error } = await supabase.rpc("create_protected_checkout", {
    items: cartPayload(items),
    shipping_address: address,
  });
  if (error) throw error;
  return data;
}

export async function issueDeliveryCodes(orderId) {
  const { data, error } = await supabase.rpc("issue_delivery_codes", { p_order_id: orderId });
  if (error) throw error;
  return data;
}

export async function confirmProtectedDelivery(orderId, pin, qrToken) {
  const { data, error } = await supabase.rpc("confirm_protected_delivery", {
    p_order_id: orderId,
    p_pin: pin,
    p_qr_token: qrToken,
  });
  if (error) throw error;
  return data;
}

export async function listProtectedOrders(userId) {
  const schema = await getStage4Schema();
  if (!schema.orderColumns) return null;
  const { data, error } = await supabase
    .from("orders")
    .select(`${columnList("orders", "protectedRead")}, order_items(product_id, quantity, products(title))`)
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createPendingOrder({ buyerId, total, address }) {
  const payload = pick("orders", "insert", {
    buyer_id: buyerId,
    total,
    status: "pending_payment",
    shipping_address: address,
  });
  const { data, error } = await supabase.from("orders").insert(payload).select(ORDER_READ).single();
  if (error) throw error;
  return data;
}

export async function insertOrderItem(input) {
  const payload = pick("order_items", "insert", input);
  const { error } = await supabase.from("order_items").insert(payload);
  if (error) throw error;
}

export async function updateOrderStatus(id, status) {
  const payload = pick("orders", "statusUpdate", { status });
  const { error } = await supabase.from("orders").update(payload).eq("id", id);
  if (error) throw error;
}

export async function listBuyerOrders(userId) {
  const { data, error } = await supabase
    .from("orders")
    .select("id, total, status, created_at, order_items(product_id, products(title))")
    .eq("buyer_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function listSellerOrderItems(userId) {
  const { data, error } = await supabase
    .from("order_items")
    .select("order_id, orders(id, total, status, created_at, buyer_id), products(title)")
    .eq("seller_id", userId);
  if (error) throw error;
  return data || [];
}

export async function listConversations(userId) {
  const { data, error } = await supabase
    .from("conversations")
    .select(`${CONVERSATION_READ}, products(title)`)
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getChatProduct(productId) {
  const { data, error } = await supabase
    .from("products")
    .select(columnList("products", "chatTarget"))
    .eq("id", productId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getChatBanner(productId) {
  let { data, error } = await supabase
    .from("products")
    .select(columnList("products", "chatBanner"))
    .eq("id", productId)
    .maybeSingle();
  if (error && missingRelation(error)) {
    ({ data, error } = await supabase
      .from("products")
      .select(columnList("products", "cart"))
      .eq("id", productId)
      .maybeSingle());
  }
  if (error) throw error;
  if (!data) return data;
  const [product] = await hydrateProducts([data]);
  return product;
}

let stage5Schema = null;

export async function getStage5Schema() {
  if (stage5Schema) return stage5Schema;
  const reads = await supabase.from("conversation_reads").select(columnList("conversation_reads", "read")).limit(1);
  const offers = await supabase.from("chat_offers").select(columnList("chat_offers", "read")).limit(1);
  stage5Schema = {
    reads: !reads.error,
    offers: !offers.error,
  };
  return stage5Schema;
}

export async function listConversationReads(conversationId) {
  const schema = await getStage5Schema();
  if (!schema.reads) return [];
  const { data, error } = await supabase
    .from("conversation_reads")
    .select(columnList("conversation_reads", "read"))
    .eq("conversation_id", conversationId);
  if (error) throw error;
  return data || [];
}

export async function listChatOffers(conversationId) {
  const schema = await getStage5Schema();
  if (!schema.offers) return [];
  const { data, error } = await supabase
    .from("chat_offers")
    .select(columnList("chat_offers", "read"))
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function markConversationReadCursor(conversationId) {
  const schema = await getStage5Schema();
  if (!schema.reads) return false;
  const { error } = await supabase.rpc("mark_conversation_read", { p_conversation_id: conversationId });
  if (error && (missingFunction(error) || missingRelation(error))) return false;
  if (error) throw error;
  return true;
}

export async function createChatOffer(conversationId, amount, parentOfferId = null) {
  const { data, error } = await supabase.rpc("create_chat_offer", {
    p_conversation_id: conversationId,
    p_amount: amount,
    p_parent_offer_id: parentOfferId,
  });
  if (error) throw error;
  return data;
}

export async function respondChatOffer(offerId, action) {
  const { data, error } = await supabase.rpc("respond_chat_offer", {
    p_offer_id: offerId,
    p_action: action,
  });
  if (error) throw error;
  return data;
}

export async function findChatOrder(productId, buyerId, sellerId) {
  const schema = await getStage4Schema();
  if (!schema.orderColumns) return null;
  const { data, error } = await supabase
    .from("orders")
    .select(`${columnList("orders", "protectedRead")}, order_items(${columnList("order_items", "read")})`)
    .eq("buyer_id", buyerId)
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false })
    .limit(8);
  if (error) throw error;
  return (data || []).find((order) => (order.order_items || []).some((item) => item.product_id === productId)) || null;
}

export async function findConversation(productId, buyerId) {
  const { data, error } = await supabase
    .from("conversations")
    .select(CONVERSATION_READ)
    .eq("product_id", productId)
    .eq("buyer_id", buyerId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createConversation(input) {
  const payload = pick("conversations", "insert", input);
  const { data, error } = await supabase
    .from("conversations")
    .insert(payload)
    .select(CONVERSATION_READ)
    .single();
  if (error) throw error;
  return data;
}

export async function listMessages(conversationId) {
  const { data, error } = await supabase
    .from("messages")
    .select(MESSAGE_READ)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function sendMessage(input) {
  const payload = pick("messages", "insert", input);
  const { data, error } = await supabase.from("messages").insert(payload).select(MESSAGE_READ).single();
  if (error) throw error;
  return data;
}

export async function markConversationRead(conversationId, userId) {
  const usedCursor = await markConversationReadCursor(conversationId);
  if (usedCursor) return;
  const payload = pick("messages", "readUpdate", { read_at: new Date().toISOString() });
  const { error } = await supabase
    .from("messages")
    .update(payload)
    .eq("conversation_id", conversationId)
    .neq("sender_id", userId)
    .is("read_at", null);
  if (error) throw error;
}

export async function touchConversation(conversationId) {
  const payload = pick("conversations", "touch", { updated_at: new Date().toISOString() });
  await supabase.from("conversations").update(payload).eq("id", conversationId);
}

async function countRows(table) {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true });
  if (error) return null;
  return count;
}

export async function loadAdminMetrics() {
  const [users, products, orders, chats] = await Promise.all([
    countRows("profiles"),
    countRows("products"),
    countRows("orders"),
    countRows("conversations"),
  ]);
  return { users, products, orders, chats };
}

async function sellerNames(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  // public_profiles exists only after supabase/migrations is applied.
  const source = import.meta.env.VITE_USE_PUBLIC_PROFILES === "true" ? "public_profiles" : "profiles";
  const { data } = await supabase.from(source).select("id, full_name").in("id", unique);
  const names = {};
  (data || []).forEach((row) => {
    names[row.id] = row.full_name;
  });
  return names;
}

export async function listAdminProducts() {
  const { data, error } = await supabase
    .from("products")
    .select(columnList("products", "admin"))
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  const names = await sellerNames((data || []).map((product) => product.seller_id));
  return (data || []).map((product) => ({ ...product, seller_name: names[product.seller_id] || "" }));
}

export async function listAdminOrders() {
  const { data, error } = await supabase
    .from("orders")
    .select(columnList("orders", "admin"))
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  return data || [];
}

export async function listReels() {
  const { data, error } = await supabase
    .from("products")
    .select(columnList("products", "reel"))
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  const products = await hydrateProducts(data || []);
  return products.filter((product) => product.video_url || (product.videos && product.videos.length > 0));
}

export async function listCarouselProducts() {
  const { data, error } = await supabase
    .from("products")
    .select(columnList("products", "carousel"))
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return hydrateProducts(data || []);
}
