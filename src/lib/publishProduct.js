import { MAX_PHOTOS, MAX_VIDEO_SECONDS } from "../constants";
import { createProduct, replaceProductMedia, updateProduct } from "./api";
import { toWebpPhoto } from "./photo";
import { uploadMediaFile } from "./storage/mediaStorage";
import { trimVideo } from "./trimVideo";

function selectedSeconds(item) {
  return (item.end ?? MAX_VIDEO_SECONDS) - (item.start ?? 0);
}

export async function savePublishedProduct({
  userId,
  productId,
  title,
  description,
  price,
  category,
  categories,
  items,
  requirePhoto,
}) {
  const photos = items.filter((item) => item.type === "image");
  const videos = items.filter((item) => item.type === "video");

  if (requirePhoto && photos.length === 0) {
    throw new Error("Agrega al menos una foto");
  }
  if (!photos.length && !videos.length) {
    throw new Error("Agrega al menos una foto");
  }
  if (photos.length > MAX_PHOTOS) throw new Error("Máximo 6 fotos por publicación");
  if (videos.length > 1) throw new Error("Solo se permite 1 video por publicación");
  for (const video of videos) {
    if (video.isNew && selectedSeconds(video) > MAX_VIDEO_SECONDS + 0.05) {
      throw new Error("El video debe durar 30 segundos o menos");
    }
  }

  const imageUrls = [];
  const videoUrls = [];
  const mediaRows = [];
  let sortOrder = 0;

  for (const item of items) {
    if (item.type === "image") {
      let publicUrl = item.url;
      let path = item.path || item.url;
      let provider = item.provider || "supabase";
      let width = item.width || null;
      let height = item.height || null;
      let mime = item.mime || null;

      if (item.isNew) {
        const converted = await toWebpPhoto(item.file);
        const uploaded = await uploadMediaFile(userId, converted.file, "image");
        publicUrl = uploaded.publicUrl;
        path = uploaded.path;
        provider = uploaded.provider;
        width = converted.width;
        height = converted.height;
        mime = "image/webp";
      }

      imageUrls.push(publicUrl);
      mediaRows.push({
        kind: "image",
        storage_provider: provider,
        storage_path: path,
        public_url: publicUrl,
        sort_order: sortOrder,
        width,
        height,
        mime_type: mime,
      });
      sortOrder += 1;
      continue;
    }

    if (item.type === "video") {
      let publicUrl = item.url;
      let path = item.path || item.url;
      let provider = item.provider || "supabase";
      let duration = item.duration || null;
      let mime = item.mime || null;

      if (item.isNew) {
        const start = item.start || 0;
        const end = item.end || Math.min(item.duration || MAX_VIDEO_SECONDS, MAX_VIDEO_SECONDS);
        const trimmed = await trimVideo(item.file, start, end);
        const uploaded = await uploadMediaFile(userId, trimmed, "video");
        publicUrl = uploaded.publicUrl;
        path = uploaded.path;
        provider = uploaded.provider;
        duration = end - start;
        mime = trimmed.type || "video/webm";
      }

      videoUrls.push(publicUrl);
      mediaRows.push({
        kind: "video",
        storage_provider: provider,
        storage_path: path,
        public_url: publicUrl,
        sort_order: sortOrder,
        duration_seconds: duration,
        mime_type: mime,
      });
      sortOrder += 1;
    }
  }

  const categoryRow = (categories || []).find((row) => row.value === category);
  const payload = {
    title: title.trim(),
    description: description.trim(),
    price: parseFloat(price),
    category,
    images: imageUrls,
    video_url: videoUrls[0] || null,
    videos: videoUrls,
  };
  if (categoryRow?.id) payload.category_id = categoryRow.id;

  let id = productId;
  if (productId) {
    await updateProduct(productId, payload);
  } else {
    const created = await createProduct({
      ...payload,
      seller_id: userId,
      status: "active",
    });
    id = created.id;
  }

  await replaceProductMedia(id, mediaRows);
  return id;
}
