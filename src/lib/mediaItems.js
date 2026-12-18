import { MAX_MEDIA } from "../constants";

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
    reader.readAsDataURL(file);
  });
}

export async function appendMediaFiles(current, fileList) {
  const remaining = MAX_MEDIA - current.length;
  if (remaining <= 0) {
    window.alert("Máximo 10 medios por publicación");
    return { items: current, activeKey: null };
  }
  const files = Array.from(fileList || []).slice(0, remaining);
  const next = [...current];
  let activeKey = null;
  for (const file of files) {
    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    if (file.type.startsWith("image/")) {
      const preview = await readImage(file);
      next.push({ key, type: "image", file, preview, isNew: true });
    } else if (file.type.startsWith("video/")) {
      next.push({ key, type: "video", file, isNew: true, start: 0, end: 90 });
      activeKey = key;
    }
  }
  return { items: next, activeKey };
}
