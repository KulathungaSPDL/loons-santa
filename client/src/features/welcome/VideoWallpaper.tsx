import { useEffect, useState } from 'react';

/**
 * Optional video wallpaper for the welcome screen.
 * Drop a file at client/public/media/welcome-wallpaper.mp4 (or .webm) and it is used
 * automatically; an optional welcome-wallpaper.jpg is shown while it loads.
 * Without a file, the page keeps the real-time 3D scene.
 */
const CANDIDATES = ['/media/welcome-wallpaper.webm', '/media/welcome-wallpaper.mp4'];

export function useVideoWallpaper() {
  const [src, setSrc] = useState<string | null | undefined>(undefined); // undefined = still checking
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const url of CANDIDATES) {
        try {
          const res = await fetch(url, { method: 'HEAD' });
          // The dev server answers unknown paths with index.html, so check it's really a video.
          if (res.ok && (res.headers.get('content-type') ?? '').startsWith('video/')) {
            if (alive) setSrc(url);
            return;
          }
        } catch { /* ignore */ }
      }
      if (alive) setSrc(null);
    })();
    return () => { alive = false; };
  }, []);
  return src;
}

export function VideoWallpaper({ src }: { src: string }) {
  return (
    <video
      src={src}
      poster="/media/welcome-wallpaper.jpg"
      autoPlay
      muted
      loop
      playsInline
      aria-hidden
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
    />
  );
}
