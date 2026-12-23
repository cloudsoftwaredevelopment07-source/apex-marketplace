import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { money } from "../constants";
import { listCarouselProducts } from "../lib/api";

const PRIORITY_TIMES = { low: 4000, medium: 7000, high: 10000 };

function priorityOf(product) {
  if (product.video_url) return "high";
  if (product.images && product.images.length >= 3) return "medium";
  return "low";
}

export default function Carousel() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("loading");
  const rootRef = useRef(null);
  const indexRef = useRef(0);
  const timers = useRef({ interval: null, timeout: null });

  useEffect(() => {
    document.title = "Descubrir • APEX";
    document.body.classList.add("dark-body");
    return () => {
      document.body.classList.remove("dark-body");
      clearInterval(timers.current.interval);
      clearTimeout(timers.current.timeout);
    };
  }, []);

  useEffect(() => {
    listCarouselProducts()
      .then((rows) => {
        setProducts(rows);
        setStatus(rows.length ? "ready" : "empty");
      })
      .catch(() => setStatus("empty"));
  }, []);

  function startProgress(index) {
    clearInterval(timers.current.interval);
    clearTimeout(timers.current.timeout);
    const root = rootRef.current;
    if (!root) return;
    const slides = root.querySelectorAll(".slide");
    slides.forEach((slide) => slide.classList.remove("active"));
    const slide = slides[index];
    if (!slide) return;
    slide.classList.add("active");
    const bar = slide.querySelector(".progress-bar");
    const duration = PRIORITY_TIMES[priorityOf(products[index])];
    if (bar) bar.style.width = "0%";
    const start = Date.now();
    timers.current.interval = setInterval(() => {
      const percent = Math.min(((Date.now() - start) / duration) * 100, 100);
      if (bar) bar.style.width = `${percent}%`;
      if (percent >= 100) clearInterval(timers.current.interval);
    }, 50);
    const video = slide.querySelector("video");
    if (video) {
      video.currentTime = 0;
      video.play().catch(() => {});
    }
    timers.current.timeout = setTimeout(() => {
      if (indexRef.current < products.length - 1) {
        indexRef.current += 1;
        root.querySelectorAll(".slide")[indexRef.current]?.scrollIntoView({ behavior: "smooth" });
      }
    }, duration);
  }

  useEffect(() => {
    if (status !== "ready") return undefined;
    startProgress(0);
    const root = rootRef.current;
    let scrollTimeout;
    function onScroll() {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        const slides = root.querySelectorAll(".slide");
        let closest = 0;
        let minDist = Infinity;
        slides.forEach((slide, index) => {
          const dist = Math.abs(slide.getBoundingClientRect().top);
          if (dist < minDist) {
            minDist = dist;
            closest = index;
          }
        });
        if (closest !== indexRef.current) {
          indexRef.current = closest;
          startProgress(closest);
        }
      }, 120);
    }
    root.addEventListener("scroll", onScroll);
    return () => {
      root.removeEventListener("scroll", onScroll);
      clearTimeout(scrollTimeout);
    };
  }, [status, products]);

  return (
    <>
      <Link to="/explorar" className="overlay-back">← Volver</Link>
      <div className="carousel" ref={rootRef}>
        {status === "empty" && <p className="screen-message">No hay productos aún.</p>}
        {status === "ready" && products.map((product, index) => (
          <div
            key={product.id}
            className={`slide${index === 0 ? " active" : ""}`}
            onClick={() => navigate(`/product/${product.id}`)}
          >
            <div className="progress-container"><div className="progress-bar" /></div>
            {product.video_url
              ? <video src={product.video_url} muted loop playsInline />
              : <img src={product.images?.[0] || ""} alt={product.title} />}
            <div className="slide-info">
              <h2>{product.title}</h2>
              <div>{money(product.price)}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
