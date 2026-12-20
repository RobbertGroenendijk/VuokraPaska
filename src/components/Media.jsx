import { useEffect, useState } from 'react';

// Turns a stored Blob into a temporary URL the browser can show, and frees it when no longer needed.
export function useObjectUrl(blob) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function MediaItem({ item, onOpen, compact = false }) {
  const blobUrl = useObjectUrl(item.blob);
  const url = item.url || blobUrl;
  if (!url) return <div className={`media media-${item.kind}`} />;
  if (item.kind === 'image') {
    return (
      <button type="button" className="media media-image" onClick={() => onOpen?.(url)} aria-label="Open photo">
        <img src={url} alt={item.name || 'Photo'} loading="lazy" />
      </button>
    );
  }
  if (item.kind === 'video') {
    return (
      <div className="media media-video">
        <video src={url} controls playsInline preload="metadata" />
      </div>
    );
  }
  return (
    <div className="media media-audio">
      {!compact && <span className="media-label">🔊 {item.name || 'Sound bite'}</span>}
      <audio src={url} controls preload="metadata" />
    </div>
  );
}

export function Lightbox({ url, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-label="Photo">
      <img src={url} alt="" />
      <button type="button" className="icon-btn lightbox-close" aria-label="Close">
        ✕
      </button>
    </div>
  );
}
