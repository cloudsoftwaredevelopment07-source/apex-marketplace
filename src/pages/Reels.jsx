import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { money } from "../constants";
import { useAuth } from "../context/AuthContext";
import { listReels, recordUserEvent } from "../lib/api";
import { productPath } from "../lib/slug";

const PRELOAD_RADIUS = 1;

export default function Reels() {
  const { user } = useAuth();
  const [reels, setReels] = useState([]);
  const [status, setStatus] = useState("loading");
  const [activeIndex, setActiveIndex] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const containerRef = useRef(null);
  const activeIndexRef = useRef(0);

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

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.6) return;
        const index = Number(entry.target.getAttribute("data-index"));
        if (!Number.isInteger(index) || index === activeIndexRef.current) return;
        activeIndexRef.current = index;
        setActiveIndex(index);
      });
    }, { root, threshold: [0.6] });

    root.querySelectorAll(".reel").forEach((reel) => observer.observe(reel));
    return () => observer.disconnect();
  }, [status, reels]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || status !== "ready") return undefined;
    const videos = [...root.querySelectorAll("video")];
    videos.forEach((video) => {
      const index = Number(video.closest(".reel")?.getAttribute("data-index"));
      if (index === activeIndex) {
        video.muted = !soundOn;
        video.play().catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      } else {
        video.pause();
      }
    });

    let frame = 0;
    const tick = () => {
      const video = videos.find((item) => Number(item.closest(".reel")?.getAttribute("data-index")) === activeIndex);
      const bar = video?.parentElement?.querySelector(".progress");
      if (video && bar && video.duration) {
        bar.style.width = `${(video.currentTime / video.duration) * 100}%`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [activeIndex, soundOn, status, reels]);

  useEffect(() => {
    const product = reels[activeIndex];
    if (!user?.id || !product?.id) return undefined;
    recordUserEvent(user.id, product.id, "view").catch(() => {});
    return undefined;
  }, [user?.id, reels, activeIndex]);

  return (
    <>
      <Link to="/explorar" className="overlay-back">← Explorar</Link>
      <button type="button" className="reel-sound" onClick={() => setSoundOn((value) => !value)}>
        {soundOn ? "Silenciar" : "Activar sonido"}
      </button>
      <div className="reels-container" ref={containerRef}>
        {status === "loading" && <div className="screen-message">Cargando reels...</div>}
        {status === "error" && <div className="screen-message">Error al cargar</div>}
        {status === "empty" && <div className="screen-message">No hay reels disponibles</div>}
        {status === "ready" && reels.map((product, index) => {
          const url = (product.videos && product.videos[0]) || product.video_url;
          const near = Math.abs(index - activeIndex) <= PRELOAD_RADIUS;
          return (
            <div className="reel" key={product.id} data-index={index}>
              <video
                src={near ? url : undefined}
                loop
                playsInline
                muted={!soundOn || index !== activeIndex}
                preload={near ? (index === activeIndex ? "auto" : "metadata") : "none"}
              />
              <div className="reel-info">
                <h3>{product.title}</h3>
                <div className="price">{money(product.price)}</div>
              </div>
              <div className="reel-actions">
                <Link className="action-btn" to={productPath(product)} aria-label="Ver producto">🛒</Link>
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
