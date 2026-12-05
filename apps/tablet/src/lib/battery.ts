import { useEffect, useState } from 'react';
export type Battery = { level: number; charging: boolean } | null;
type BM = { level: number; charging: boolean; addEventListener(t: string, f: () => void): void; removeEventListener(t: string, f: () => void): void };
/** Tablet battery from the Battery Status API (available in Android WebView). null when unknown. */
export function useBattery(): Battery {
  const [b, setB] = useState<Battery>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BM> };
    if (!nav.getBattery) return;
    let bm: BM | null = null;
    const up = () => bm && setB({ level: Math.round(bm.level * 100), charging: bm.charging });
    nav.getBattery().then((x) => { bm = x; up(); x.addEventListener('levelchange', up); x.addEventListener('chargingchange', up); }).catch(() => {});
    return () => { bm?.removeEventListener('levelchange', up); bm?.removeEventListener('chargingchange', up); };
  }, []);
  return b;
}
