import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { money } from "../constants";
import { listReels } from "../lib/api";

export default function Reels() {
  const [reels, setReels] = useState([]);
  const [status, setStatus] = useState("loading");
  const containerRef = useRef(null);

  useEffect(() => {
    document.title = "Reels • APEX";
    document.body.classList.add("reels-body");
    return () => document.body.classList.remove("reels-body");
  }, []);

  useEffect(() => {
    listReels()
      .then((rows) => {
        setReels(rows);
        setStatus(rows.length ? "ready" : "empty");
      })
      .catch(() => setStatus("error"));
  }, []);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || status !== "ready") return undefined;
    const videos = root.querySelectorAll("video");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        const bar = video.parentElement?.querySelector(".progress");
        if (entry.isIntersecting) {
          video.muted = false;
          video.play().catch(() => {});
        } else {
          video.pause();
          video.currentTime = 0;
          if (bar) bar.style.width = "0%";
        }
      });
    }, { threshold: 0.6 });
    videos.forEach((video) => observer.observe(video));
    return () => observer.disconnect();
  }, [status, reels]);

  return (
    <>
      <Link to="/explore" className="overlay-back">← Explorar</Link>
      <div className="reels-container" ref={containerRef}>
        {status === "loading" && <div className="screen-message">Cargando reels...</div>}
        {status === "error" && <div className="screen-message">Error al cargar</div>}
        {status === "empty" && <div className="screen-message">No hay reels disponibles</div>}
        {status === "ready" && reels.map((product, index) => {
          const url = (product.videos && product.videos[0]) || product.video_url;
          return (
            <div className="reel" key={product.id}>
              <video
                src={url}
                loop
                playsInline
                muted
                autoPlay={index === 0}
                onTimeUpdate={(event) => {
                  const video = event.currentTarget;
                  const bar = video.parentElement?.querySelector(".progress");
                  if (bar && video.duration) bar.style.width = `${(video.currentTime / video.duration) * 100}%`;
                }}
              />
              <div className="reel-info">
                <h3>{product.title}</h3>
                <div className="price">{money(product.price)}</div>
              </div>
              <div className="reel-actions">
                <Link className="action-btn" to={`/product/${product.id}`} aria-label="Ver producto">🛒</Link>
                <Link className="action-btn" to={`/chat?product=${product.id}`} aria-label="Contactar">💬</Link>
              </div>
              <div className="progress" />
            </div>
          );
        })}
      </div>
    </>
  );
}
