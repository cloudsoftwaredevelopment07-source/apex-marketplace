import { MAX_PHOTOS, MAX_VIDEO_SECONDS } from "../constants";
import { readVideoDuration } from "./photo";

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
    reader.readAsDataURL(file);
  });
}

export async function appendMediaFiles(current, fileList) {
  const next = [...current];
  let activeKey = null;
  const files = Array.from(fileList || []);

  for (const file of files) {
    const photoCount = next.filter((item) => item.type === "image").length;
    const videoCount = next.filter((item) => item.type === "video").length;
    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (file.type.startsWith("image/")) {
      if (photoCount >= MAX_PHOTOS) {
        window.alert("Máximo 6 fotos por publicación");
        continue;
      }
      const preview = await readImage(file);
      next.push({ key, type: "image", file, preview, isNew: true });
      continue;
    }

    if (file.type.startsWith("video/")) {
      if (videoCount >= 1) {
        window.alert("Solo se permite 1 video por publicación");
        continue;
      }
      const duration = await readVideoDuration(file);
      next.push({
        key,
        type: "video",
        file,
        isNew: true,
        start: 0,
        end: Math.min(duration, MAX_VIDEO_SECONDS),
        duration,
      });
      activeKey = key;
    }
  }

  return { items: next, activeKey };
}
