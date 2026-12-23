export default function MediaList({ items, onRemove, onPickVideo }) {
  if (!items.length) return null;

  return (
    <div className="media-list">
      {items.map((item, index) => {
        const trimmable = item.type === "video" && item.file;
        return (
          <div
            key={item.key}
            className="media-item"
            style={{ cursor: trimmable ? "pointer" : "default" }}
            onClick={() => { if (trimmable) onPickVideo(item.key); }}
          >
            <div className="order">{index + 1}</div>
            {item.type === "image" ? (
              <img src={item.preview || item.url} alt="" />
            ) : (
              <div className="video-thumb">VIDEO</div>
            )}
            <div className="info">
              {item.type === "image"
                ? "Imagen"
                : `Video${item.end != null ? ` (${Math.floor((item.end || 90) - (item.start || 0))}s)` : ""}`}
            </div>
            <button
              type="button"
              className="remove"
              onClick={(event) => {
                event.stopPropagation();
                onRemove(item.key);
              }}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
