import { createWallpaper, type WallpaperId } from '../src/index';

declare global { interface Window { __render(id: WallpaperId, t: number, type?: string, q?: number): Promise<string | null>; __ready: boolean } }

const canvas = document.getElementById('c') as HTMLCanvasElement;
const errors: string[] = [];
const warn = console.warn;
console.warn = (...a: unknown[]) => { errors.push(a.join(' ')); warn(...a); };

window.__render = async (id, t, type = 'image/png', q = 0.92) => {
  const w = createWallpaper(canvas, { id, fps: 30, maxDpr: 1, time: t, scale: 1 });
  w.setId(id);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  w.pause();
  if (errors.length) throw new Error(errors.join('\n'));
  const url = await new Promise<string | null>((res) => {
    // Re-draw synchronously into the default framebuffer, then read it before compositing clears it.
    canvas.toBlob((b) => { if (!b) return res(null); const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(b); }, type, q);
  });
  w.destroy();
  return url;
};
window.__ready = true;
