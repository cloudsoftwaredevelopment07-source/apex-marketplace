import { useEffect, useRef, useState } from "react";
import { MAX_VIDEO_SECONDS, MIN_VIDEO_SECONDS } from "../constants";

export default function VideoTimeline({ file, onChange }) {
  const videoRef = useRef(null);
  const trackRef = useRef(null);
  const durationRef = useRef(MAX_VIDEO_SECONDS);
  const rangeRef = useRef({ start: 0, end: MAX_VIDEO_SECONDS });
  const onChangeRef = useRef(onChange);
  const [url, setUrl] = useState("");
  const [duration, setDuration] = useState(MAX_VIDEO_SECONDS);
  const [range, setRange] = useState({ start: 0, end: MAX_VIDEO_SECONDS });
  const dragRef = useRef(null);

  onChangeRef.current = onChange;

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    function commit(next, seekTo) {
      rangeRef.current = next;
      setRange(next);
      onChangeRef.current(next.start, next.end);
      if (seekTo !== undefined && videoRef.current && videoRef.current.readyState >= 1) {
        videoRef.current.currentTime = seekTo;
      }
    }

    function onMove(event) {
      if (!dragRef.current || !trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const time = ratio * durationRef.current;
      const { start, end } = rangeRef.current;
      const isStart = dragRef.current === "start";
      let nextStart = start;
      let nextEnd = end;
      if (isStart) nextStart = Math.max(0, Math.min(time, end - MIN_VIDEO_SECONDS));
      else nextEnd = Math.min(durationRef.current, Math.max(time, start + MIN_VIDEO_SECONDS));
      if (nextEnd - nextStart > MAX_VIDEO_SECONDS) {
        if (isStart) nextStart = nextEnd - MAX_VIDEO_SECONDS;
        else nextEnd = nextStart + MAX_VIDEO_SECONDS;
      }
      commit({ start: nextStart, end: nextEnd }, isStart ? nextStart : nextEnd);
    }

    function onUp() {
      dragRef.current = null;
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  function onLoaded() {
    const video = videoRef.current;
    const nextDuration = video?.duration || MAX_VIDEO_SECONDS;
    const end = Math.min(nextDuration, MAX_VIDEO_SECONDS);
    durationRef.current = nextDuration;
    setDuration(nextDuration);
    const next = { start: 0, end };
    rangeRef.current = next;
    setRange(next);
    onChangeRef.current(next.start, next.end);
  }

  const left = duration ? (range.start / duration) * 100 : 0;
  const width = duration ? ((range.end - range.start) / duration) * 100 : 100;

  return (
    <div className="trimmer">
      <video ref={videoRef} src={url} controls className="trimmer-video" onLoadedMetadata={onLoaded} playsInline />
      <div className="timeline" ref={trackRef}>
        <div className="filmstrip">{Array.from({ length: 10 }, (_, index) => <div key={index} className="frame" />)}</div>
        <div className="timeline-bar" style={{ left: `${left}%`, width: `${width}%` }} />
        <div className="handle" style={{ left: `${left}%` }} onMouseDown={(event) => { event.preventDefault(); dragRef.current = "start"; }} />
        <div className="handle" style={{ left: `calc(${left + width}% - 14px)` }} onMouseDown={(event) => { event.preventDefault(); dragRef.current = "end"; }} />
      </div>
      <div className="trim-labels">
        <span>{Math.floor(range.start)}s – {Math.floor(range.end)}s</span>
        <span>Seleccionado: {Math.floor(range.end - range.start)}s</span>
      </div>
    </div>
  );
}
