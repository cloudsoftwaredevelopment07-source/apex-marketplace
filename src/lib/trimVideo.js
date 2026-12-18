export function trimVideo(file, start, end) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = "anonymous";

    const cleanup = () => URL.revokeObjectURL(objectUrl);

    video.onloadedmetadata = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(video.videoWidth || 640, 1280);
      canvas.height = Math.min(video.videoHeight || 360, 720);
      const ctx = canvas.getContext("2d");
      const stream = canvas.captureStream(24);
      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" });
      } catch {
        recorder = new MediaRecorder(stream);
      }
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        cleanup();
        const blob = new Blob(chunks, { type: "video/webm" });
        resolve(new File([blob], "trimmed.webm", { type: "video/webm" }));
      };
      recorder.onerror = () => {
        cleanup();
        reject(new Error("Error al recortar"));
      };

      video.currentTime = start;
      video.onseeked = () => {
        recorder.start();
        const draw = () => {
          if (video.currentTime >= end || video.ended) {
            video.pause();
            recorder.stop();
            return;
          }
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          requestAnimationFrame(draw);
        };
        video.play().then(draw).catch(() => {
          recorder.stop();
          cleanup();
          reject(new Error("No se pudo reproducir"));
        });
      };
    };
    video.onerror = () => {
      cleanup();
      reject(new Error("Video no válido"));
    };
  });
}
