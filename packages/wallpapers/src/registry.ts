import prism from './shaders/prism.frag';
import chrome from './shaders/chrome.frag';
import glassPills from './shaders/glass-pills.frag';
import eclipseColour, { eclipse } from './shaders/eclipse.frag';
import contour from './shaders/contour.frag';
import tubes from './shaders/tubes.frag';
import aurora from './shaders/aurora.frag';

export type WallpaperId = 'prism' | 'chrome' | 'glass-pills' | 'eclipse' | 'eclipse-mono' | 'contour' | 'tubes' | 'aurora';

export type WallpaperDef = {
  id: WallpaperId;
  name: string;
  /** Static image used when WebGL2 isn't available. */
  fallback: string;
  frag: string;
  /** Render scale relative to the canvas' device pixels. Soft wallpapers render smaller and upscale invisibly. */
  scale: number;
  /** The colour behind the wallpaper while it loads, and the tint for UI accents. */
  base: string;
};

export const WALLPAPERS: WallpaperDef[] = [
  { id: 'prism', name: 'Prism', fallback: new URL('./fallbacks/prism.webp', import.meta.url).href, frag: prism, scale: 0.75, base: '#000000' },
  { id: 'chrome', name: 'Chrome', fallback: new URL('./fallbacks/chrome.webp', import.meta.url).href, frag: chrome, scale: 0.6, base: '#2a0d10' },
  { id: 'glass-pills', name: 'Glass Pills', fallback: new URL('./fallbacks/glass-pills.webp', import.meta.url).href, frag: glassPills, scale: 0.85, base: '#03040a' },
  { id: 'eclipse', name: 'Eclipse', fallback: new URL('./fallbacks/eclipse.webp', import.meta.url).href, frag: eclipseColour, scale: 1, base: '#000000' },
  { id: 'eclipse-mono', name: 'Mono Eclipse', fallback: new URL('./fallbacks/eclipse-mono.webp', import.meta.url).href, frag: eclipse(true), scale: 1, base: '#000000' },
  { id: 'contour', name: 'Contour', fallback: new URL('./fallbacks/contour.webp', import.meta.url).href, frag: contour, scale: 1, base: '#05050a' },
  { id: 'tubes', name: 'Tubes', fallback: new URL('./fallbacks/tubes.webp', import.meta.url).href, frag: tubes, scale: 0.85, base: '#0b0b0d' },
  { id: 'aurora', name: 'Aurora', fallback: new URL('./fallbacks/aurora.webp', import.meta.url).href, frag: aurora, scale: 0.5, base: '#0a0412' },
];

export const wallpaper = (id: WallpaperId) => WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
