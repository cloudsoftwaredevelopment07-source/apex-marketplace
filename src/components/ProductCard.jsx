import { Link } from "react-router-dom";
import { money } from "../constants";
import { productPath } from "../lib/slug";

export default function ProductCard({ product, preferVideo = false }) {
  const image = product.images?.[0];
  const showVideo = preferVideo && product.video_url;

  let media;
  if (showVideo) {
    media = (
      <div className="media-wrap">
        <video src={product.video_url} muted playsInline />
        <span className="video-badge">Video</span>
      </div>
    );
  } else if (image) {
    media = <img src={image} alt={product.title} />;
  } else if (product.video_url) {
    media = <video src={product.video_url} muted playsInline />;
  } else {
    media = <div className="media-fallback" />;
  }

  return (
    <Link to={productPath(product)} className="product-card">
      {media}
      <div className="product-info">
        <h3>{product.title}</h3>
        <div className="price">{money(product.price)}</div>
      </div>
    </Link>
  );
}
