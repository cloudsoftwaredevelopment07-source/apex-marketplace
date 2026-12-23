/**
 * Client half of Column-Level Security.
 *
 * Every read names a scope. Every write passes through pick(), which drops
 * keys outside that scope. The matching Postgres grants live in
 * supabase/migrations/20261218000000_prepare_cls_rls.sql.
 *
 * Do not add a column here just because the table has it. Public scopes stay
 * limited to fields the marketplace already shows. Sensitive fields (payout
 * data, internal notes, cost) stay out of every browser scope.
 */

export const COLUMNS = {
  products: {
    public: [
      "id",
      "seller_id",
      "title",
      "description",
      "price",
      "category",
      "images",
      "video_url",
      "videos",
      "status",
      "views",
      "created_at",
    ],
    publicStage2: [
      "id",
      "seller_id",
      "title",
      "description",
      "price",
      "category",
      "category_id",
      "images",
      "video_url",
      "videos",
      "status",
      "views",
      "created_at",
    ],
    categoryIdProbe: ["category_id"],
    slugProbe: ["slug"],
    publicStage3: [
      "id",
      "seller_id",
      "title",
      "description",
      "price",
      "category",
      "category_id",
      "slug",
      "images",
      "video_url",
      "videos",
      "status",
      "views",
      "created_at",
    ],
    cart: ["id", "title", "price", "images", "seller_id"],
    checkout: ["id", "title", "price", "seller_id"],
    reel: ["id", "title", "price", "video_url", "videos"],
    carousel: ["id", "title", "price", "images", "video_url"],
    chatTarget: ["id", "title", "seller_id"],
    chatBanner: ["id", "title", "price", "images", "slug", "seller_id", "status"],
    admin: ["id", "seller_id", "title", "price", "status", "created_at"],
    insert: [
      "seller_id",
      "title",
      "description",
      "price",
      "category",
      "category_id",
      "images",
      "video_url",
      "videos",
      "status",
    ],
    ownerUpdate: ["title", "description", "price", "category", "category_id", "images", "video_url", "videos"],
    statusUpdate: ["status"],
    viewBump: ["views"],
  },
  profiles: {
    public: ["id", "full_name", "avatar_url", "bio"],
    self: ["id", "email", "full_name", "avatar_url", "bio", "role", "updated_at"],
    signupInsert: ["id", "email", "full_name", "role"],
    selfUpsert: ["id", "full_name", "bio", "avatar_url", "updated_at"],
  },
  orders: {
    buyerRead: ["id", "buyer_id", "total", "status", "shipping_address", "created_at"],
    protectedRead: [
      "id",
      "buyer_id",
      "seller_id",
      "checkout_id",
      "status",
      "shipping_address",
      "created_at",
      "merchandise_cents",
      "buyer_fee_cents",
      "seller_fee_cents",
      "buyer_total_cents",
      "seller_payout_cents",
    ],
    admin: ["id", "total", "status", "created_at"],
    insert: ["buyer_id", "total", "status", "shipping_address"],
    statusUpdate: ["status"],
  },
  order_items: {
    read: ["order_id", "product_id", "seller_id", "quantity", "price"],
    insert: ["order_id", "product_id", "seller_id", "quantity", "price"],
  },
  conversations: {
    read: ["id", "product_id", "buyer_id", "seller_id", "updated_at"],
    insert: ["product_id", "buyer_id", "seller_id"],
    touch: ["updated_at"],
  },
  messages: {
    read: ["id", "conversation_id", "sender_id", "content", "image_url", "read_at", "created_at"],
    insert: ["conversation_id", "sender_id", "content", "image_url"],
    readUpdate: ["read_at"],
  },
  conversation_reads: {
    read: ["conversation_id", "user_id", "last_read_at", "last_read_message_id"],
  },
  chat_offers: {
    read: ["id", "conversation_id", "sender_id", "amount_cents", "status", "parent_offer_id", "created_at"],
  },
  user_events: {
    read: ["user_id", "product_id", "event_type"],
    insert: ["user_id", "product_id", "event_type"],
  },
  user_event_stats: {
    read: ["user_id", "product_id", "event_type", "event_count", "last_at"],
  },
  product_likes: {
    read: ["user_id", "product_id", "created_at"],
  },
  categories: {
    public: ["id", "slug", "name", "sort_order", "active"],
  },
  product_media: {
    public: [
      "id",
      "product_id",
      "kind",
      "storage_provider",
      "storage_path",
      "public_url",
      "sort_order",
      "width",
      "height",
      "duration_seconds",
      "mime_type",
      "created_at",
    ],
    insert: [
      "product_id",
      "kind",
      "storage_provider",
      "storage_path",
      "public_url",
      "sort_order",
      "width",
      "height",
      "duration_seconds",
      "mime_type",
    ],
  },
};

export function columnList(table, scope) {
  const cols = COLUMNS[table]?.[scope];
  if (!cols?.length) {
    throw new Error(`Columnas no definidas: ${table}.${scope}`);
  }
  return cols.join(", ");
}

export function pick(table, scope, payload) {
  const cols = COLUMNS[table]?.[scope];
  if (!cols?.length) {
    throw new Error(`Columnas no definidas: ${table}.${scope}`);
  }
  const allowed = new Set(cols);
  const out = {};
  for (const [key, value] of Object.entries(payload || {})) {
    if (allowed.has(key)) out[key] = value;
  }
  return out;
}
