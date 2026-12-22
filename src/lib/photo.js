const MAX_EDGE = 1600;
const WEBP_QUALITY = 0.82;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la foto"));
    };
    image.src = url;
  });
}

function canvasToWebp(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Este navegador no pudo generar WebP"));
        return;
      }
      resolve(blob);
    }, "image/webp", WEBP_QUALITY);
  });
}

/**
 * Re-encode through canvas so the uploaded file is WebP and carries no EXIF.
 * createImageBitmap applies orientation when the browser supports it.
 */
export async function toWebpPhoto(file) {
  let width;
  let height;
  let source;

  if (typeof createImageBitmap === "function") {
    source = await createImageBitmap(file);
    width = source.width;
    height = source.height;
  } else {
    source = await loadImage(file);
    width = source.naturalWidth;
    height = source.naturalHeight;
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (typeof source.close === "function") source.close();

  const blob = await canvasToWebp(canvas);
  const base = String(file.name || "foto").replace(/\.[^.]+$/, "") || "foto";
  return {
    file: new File([blob], `${base}.webp`, { type: "image/webp" }),
    width: canvas.width,
    height: canvas.height,
  };
}

export function readVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(url);
      if (!Number.isFinite(duration) || duration <= 0) {
        reject(new Error("No se pudo leer la duración del video"));
        return;
      }
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Video no válido"));
    };
    video.src = url;
  });
}
