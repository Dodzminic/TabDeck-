import { useEffect, useRef } from 'react';

const W = 320;
const H = 200;
const SHIP = ['....####....', '..########..', '.##########.', '############', '############', '..##....##..', '.##......##.'];

/**
 * The Pixel Arcade wallpaper: a 320×200 8-bit night scene (stars, a striped sun, a scrolling neon grid and a
 * little ship) drawn on a 2D canvas at 10 fps and scaled up with crisp pixels. Very cheap to run.
 */
export function PixelScene({ fps = 10, paused = false }: { fps?: number; paused?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    c.width = W;
    c.height = H;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const stars = Array.from({ length: 70 }, () => ({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * 120), p: Math.floor(rnd() * 8) }));
    let frame = 0;
    const draw = () => {
      frame++;
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0d0221');
      sky.addColorStop(0.62, '#240846');
      sky.addColorStop(1, '#2b0a3d');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      for (const s of stars) {
        const on = (frame + s.p) % 8 < 6;
        g.fillStyle = on ? '#ffffff' : '#5b3d8f';
        g.fillRect(s.x, s.y, 1, 1);
      }
      // Striped sun on the horizon.
      const cx = 230, cy = 118, r = 34;
      for (let y = -r; y < 0; y++) {
        const stripe = y > -14 && (y + 40) % 6 < 2;
        if (stripe) continue;
        const half = Math.floor(Math.sqrt(r * r - y * y));
        const t = (y + r) / r;
        g.fillStyle = t < 0.35 ? '#ffd319' : t < 0.7 ? '#ff8a3d' : '#ff2bd6';
        g.fillRect(cx - half, cy + y, half * 2, 1);
      }
      // Horizon and the scrolling perspective grid.
      const hy = 118;
      g.fillStyle = '#12062b';
      g.fillRect(0, hy, W, H - hy);
      g.fillStyle = '#ff2bd6';
      g.fillRect(0, hy, W, 1);
      const phase = (frame % 8) / 8;
      for (let i = 0; i < 9; i++) {
        const z = (i + phase) / 9;
        const y = Math.round(hy + 2 + (H - hy) * z * z);
        g.globalAlpha = 0.35 + z * 0.6;
        g.fillRect(0, y, W, 1);
      }
      g.globalAlpha = 0.7;
      for (let i = -12; i <= 12; i++) {
        const x0 = W / 2 + i * 6;
        const x1 = W / 2 + i * 44;
        for (let y = hy; y < H; y += 1) {
          const t = (y - hy) / (H - hy);
          g.fillRect(Math.round(x0 + (x1 - x0) * t), y, 1, 1);
        }
      }
      g.globalAlpha = 1;
      // A little ship crossing the sky.
      const sx = ((frame * 3) % (W + 40)) - 20;
      const sy = 70 + Math.round(Math.sin(frame / 6) * 3);
      g.fillStyle = '#39ff14';
      SHIP.forEach((row, yy) => { for (let xx = 0; xx < row.length; xx++) if (row[xx] === '#') g.fillRect(sx + xx, sy + yy, 1, 1); });
      if (frame % 4 < 2) { g.fillStyle = '#ffd319'; g.fillRect(sx - 2, sy + 3, 2, 1); }
    };
    draw();
    if (paused) return;
    const t = setInterval(draw, 1000 / Math.max(1, Math.min(fps, 30)));
    return () => clearInterval(t);
  }, [fps, paused]);
  return <div className="wallpaper pixel-scene" aria-hidden="true"><canvas ref={ref} /></div>;
}
