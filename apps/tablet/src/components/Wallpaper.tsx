import { useEffect, useRef, useState } from 'react';
import { createWallpaper, WALLPAPERS, type Wallpaper as WP, type WallpaperId } from '@tabdeck/wallpapers';
import { getMedia } from '../lib/mediaStore';
import type { WallpaperChoice } from '../state/settings';

const isShader = (c: string): c is WallpaperId => WALLPAPERS.some((w) => w.id === c);

/**
 * The live wallpaper layer. Shader wallpapers render on a canvas; photo and video come from IndexedDB.
 * `dim` (0–90) darkens it; `paused` stops the render loop (StandBy uses its own instance).
 */
export function Wallpaper({ choice, fps, dim = 0, paused = false, onSlow, className }: {
  choice: WallpaperChoice | 'black';
  fps: number;
  dim?: number;
  paused?: boolean;
  onSlow?: () => void;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wp = useRef<WP | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const shader = isShader(choice);

  useEffect(() => {
    if (!shader || !canvas.current) return;
    if (!wp.current) wp.current = createWallpaper(canvas.current, { id: choice, fps });
    else wp.current.setId(choice);
  }, [choice, shader, fps]);
  useEffect(() => { wp.current?.setFps(fps); }, [fps]);
  useEffect(() => { if (paused) wp.current?.pause(); else wp.current?.resume(); }, [paused]);
  useEffect(() => { if (onSlow) wp.current?.onSlow(onSlow); }, [onSlow, choice]);
  useEffect(() => () => { wp.current?.destroy(); wp.current = null; }, []);
  useEffect(() => {
    if (shader) return;
    if (wp.current) { wp.current.destroy(); wp.current = null; }
  }, [shader]);

  useEffect(() => {
    if (choice !== 'photo' && choice !== 'video') return;
    let url: string | null = null;
    let alive = true;
    void getMedia(choice).then((b) => { if (b && alive) { url = URL.createObjectURL(b); setMediaUrl(url); } });
    return () => { alive = false; if (url) URL.revokeObjectURL(url); setMediaUrl(null); };
  }, [choice]);

  const base = shader ? WALLPAPERS.find((w) => w.id === choice)!.base : '#000';
  return (
    <div className={`wallpaper ${className ?? ''}`} aria-hidden="true" style={{ background: base }}>
      {shader && <canvas key="c" ref={canvas} className="wallpaper-canvas" />}
      {choice === 'photo' && (mediaUrl ? <img src={mediaUrl} alt="" className="wallpaper-media" /> : <div className="wallpaper-empty" />)}
      {choice === 'video' && mediaUrl && <video src={mediaUrl} className="wallpaper-media" autoPlay loop muted playsInline />}
      {dim > 0 && <div className="wallpaper-dim" style={{ opacity: dim / 100 }} />}
    </div>
  );
}
