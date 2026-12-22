import { supabase } from "../supabase";

function sanitizeFileName(name) {
  return String(name || "file")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9.\-_]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 60);
}

function objectPath(userId, file) {
  const safe = sanitizeFileName(file.name);
  return `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safe}`;
}

async function uploadToSupabase(userId, file) {
  const path = objectPath(userId, file);
  const { error } = await supabase.storage.from("product-images").upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw error;
  const publicUrl = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  return { publicUrl, path, provider: "supabase" };
}

/**
 * R2 stays behind a signing endpoint. The browser never receives the R2 secret.
 * Enable with VITE_MEDIA_PROVIDER=r2 and VITE_R2_SIGN_URL after that endpoint exists.
 */
async function uploadToR2(userId, file, kind) {
  const signUrl = import.meta.env.VITE_R2_SIGN_URL;
  const publicBase = import.meta.env.VITE_R2_PUBLIC_BASE_URL;
  if (!signUrl || !publicBase) {
    throw new Error("R2 no está configurado. Faltan VITE_R2_SIGN_URL o VITE_R2_PUBLIC_BASE_URL");
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Inicia sesión para subir archivos");

  const path = objectPath(userId, file);
  const signed = await fetch(signUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      path,
      kind,
      contentType: file.type || "application/octet-stream",
    }),
  });
  if (!signed.ok) throw new Error("No se pudo firmar la subida a R2");
  const payload = await signed.json();
  if (!payload?.uploadUrl) throw new Error("La firma de R2 no devolvió uploadUrl");

  const uploaded = await fetch(payload.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!uploaded.ok) throw new Error("No se pudo subir el archivo a R2");

  const base = publicBase.replace(/\/$/, "");
  return {
    publicUrl: payload.publicUrl || `${base}/${path}`,
    path,
    provider: "r2",
  };
}

export function mediaProvider() {
  return import.meta.env.VITE_MEDIA_PROVIDER === "r2" ? "r2" : "supabase";
}

export async function uploadMediaFile(userId, file, kind) {
  if (mediaProvider() === "r2") return uploadToR2(userId, file, kind);
  return uploadToSupabase(userId, file);
}
