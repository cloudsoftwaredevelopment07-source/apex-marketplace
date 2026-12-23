import { useRef } from "react";

export default function DropZone({ onFiles, title, hint, compact = false, accept = "image/*,video/*", multiple = true }) {
  const inputRef = useRef(null);

  return (
    <div
      className={`drop-zone${compact ? " compact" : ""}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(event) => {
        event.preventDefault();
        event.currentTarget.classList.add("dragover");
      }}
      onDragLeave={(event) => event.currentTarget.classList.remove("dragover")}
      onDrop={(event) => {
        event.preventDefault();
        event.currentTarget.classList.remove("dragover");
        onFiles(event.dataTransfer.files);
      }}
    >
      <p className="drop-title">{title}</p>
      {hint && <p className="drop-hint">{hint}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(event) => {
          onFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </div>
  );
}
