import { useEffect, useState } from 'react';
import { Icon } from '@tabdeck/ui';
import { useSettings } from '../state/settings';
import { useLive } from '../state/live';
import type { WidgetProps } from './types';

type Wx = { temp: number; hi: number; lo: number; code: number; place: string };
const DEMO_WX: Wx = { temp: 24, hi: 27, lo: 21, code: 2, place: 'Demo city' };

function describe(code: number) {
  if (code === 0) return { text: 'Clear', icon: 'sun' as const };
  if (code <= 3) return { text: 'Partly cloudy', icon: 'cloud' as const };
  if (code <= 48) return { text: 'Fog', icon: 'cloud' as const };
  if (code <= 67) return { text: 'Rain', icon: 'cloud' as const };
  if (code <= 77) return { text: 'Snow', icon: 'cloud' as const };
  return { text: 'Showers', icon: 'cloud' as const };
}

let cache: { at: number; key: string; wx: Wx } | null = null;
/** Weather from Open-Meteo (no account, no key) for the place chosen in Settings. Demo mode shows demo weather. */
export function useWeather(): Wx | null {
  const place = useSettings((s) => s.weatherPlace);
  const demo = useLive((s) => s.via === 'demo');
  const [wx, setWx] = useState<Wx | null>(cache?.wx ?? null);
  useEffect(() => {
    if (!place) { setWx(null); return; }
    const key = `${place.lat},${place.lon}`;
    if (cache && cache.key === key && Date.now() - cache.at < 15 * 60_000) { setWx(cache.wx); return; }
    let alive = true;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto`;
    fetch(url).then((r) => r.json()).then((j) => {
      const w: Wx = { temp: j.current.temperature_2m, code: j.current.weather_code, hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0], place: place.name };
      cache = { at: Date.now(), key, wx: w };
      if (alive) setWx(w);
    }).catch(() => alive && setWx(null));
    return () => { alive = false; };
  }, [place]);
  return wx ?? (demo && !place ? DEMO_WX : null);
}

const t = (c: number, u: 'c' | 'f') => `${Math.round(u === 'f' ? c * 1.8 + 32 : c)}°`;

export function WeatherLine({ big }: { big?: boolean }) {
  const wx = useWeather();
  const unit = useSettings((s) => s.tempUnit);
  if (!wx) return <div className="w-sub weather-line">Add your city in Settings for weather</div>;
  const d = describe(wx.code);
  return (
    <div className={`weather-line ${big ? 'big' : ''}`}>
      <div>
        <div className="wx-temp">{t(wx.temp, unit)}</div>
        <div className="w-sub">{d.text} · H {t(wx.hi, unit)} L {t(wx.lo, unit)}</div>
      </div>
      <Icon name={d.icon} size={big ? 40 : 28} stroke={1.6} />
    </div>
  );
}

export function WeatherWidget({ size }: WidgetProps) {
  const wx = useWeather();
  const unit = useSettings((s) => s.tempUnit);
  if (!wx) return (
    <div className="w-weather empty"><Icon name="cloud" size={30} stroke={1.6} /><div className="w-sub">Choose your city in Settings → General</div></div>
  );
  const d = describe(wx.code);
  return (
    <div className={`w-weather ${size}`}>
      <div className="w-label">{wx.place}</div>
      <div className="wx-big">{t(wx.temp, unit)}</div>
      <div className="w-row"><Icon name={d.icon} size={20} stroke={1.8} /><span>{d.text}</span></div>
      <div className="w-sub">H {t(wx.hi, unit)} · L {t(wx.lo, unit)}</div>
    </div>
  );
}
