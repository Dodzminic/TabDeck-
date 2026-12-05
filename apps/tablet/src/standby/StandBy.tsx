import { useEffect, useState } from 'react';
import { useNow } from '../lib/useNow';
import { dateLong } from '../lib/format';
import { useLongPress } from '../edit/useLongPress';
import { Wallpaper } from '../components/Wallpaper';
import { useSettings } from '../state/settings';
import { burnInOffset, isNight } from './burnIn';
import { CLOCKS } from './clocks';
import { MiniWidgets } from './MiniWidgets';
import { Customize } from './Customize';
import { PixelScene } from '../theme/PixelScene';

/** StandBy: a dimmed live wallpaper with a big clock. Tap to wake; long-press to customize. */
export function StandBy({ onWake, pixel = false }: { onWake: () => void; pixel?: boolean }) {
  const s = useSettings();
  const now = useNow('second');
  const [customize, setCustomize] = useState(false);
  const lp = useLongPress(() => setCustomize(true), 600);
  const off = burnInOffset(Math.floor(now.getTime() / 60000));
  const night = s.nightTint && isNight(now);
  const Clock = CLOCKS[pixel ? 'pixel' : s.clock].Comp;
  const wp = s.standbyWallpaper === 'same' ? s.wallpaper : s.standbyWallpaper;
  const fps = Math.min(s.wallpaperFps, 24);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (!customize && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) onWake(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [customize, onWake]);

  if (customize) return <Customize onClose={() => setCustomize(false)} />;
  return (
    <div className={`standby ${night ? 'night' : ''}`} role="dialog" aria-label="StandBy clock" {...lp}
      onClick={() => onWake()}>
      {pixel ? <PixelScene fps={6} /> : <Wallpaper choice={wp} fps={fps} dim={night ? Math.max(s.dim, 70) : s.dim} />}
      <div className="sb-content" style={{ transform: `translate(${off.x}px, ${off.y}px)` }}>
        <div className="sb-date">{dateLong(now)}</div>
        <Clock now={now} use24h={s.use24h} weight={s.clockWeight} tint={pixel ? '#39ff14' : s.clockTint} />
        {s.standbyWidgets.length > 0 && <MiniWidgets items={s.standbyWidgets} />}
      </div>
      <div className="sb-hint">Tap to wake · long-press to customize</div>
    </div>
  );
}
