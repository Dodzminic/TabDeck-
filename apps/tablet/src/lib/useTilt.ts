import { useEffect } from 'react';
/** Moves the glass specular highlight with the tablet's tilt (DeviceOrientation). */
export function useTilt(enabled: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    if (!enabled) { root.style.setProperty('--spec-x', '30%'); root.style.setProperty('--spec-y', '0%'); return; }
    let raf = 0;
    let gx = 0, gy = 0;
    const on = (e: DeviceOrientationEvent) => {
      gx = Math.max(-30, Math.min(30, e.gamma ?? 0));
      gy = Math.max(-30, Math.min(30, (e.beta ?? 45) - 45));
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        root.style.setProperty('--spec-x', `${30 + gx * 1.4}%`);
        root.style.setProperty('--spec-y', `${gy * 1.2}%`);
      });
    };
    window.addEventListener('deviceorientation', on);
    return () => { window.removeEventListener('deviceorientation', on); cancelAnimationFrame(raf); };
  }, [enabled]);
}
