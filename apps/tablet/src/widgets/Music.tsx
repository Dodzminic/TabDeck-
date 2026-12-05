import { Icon } from '@tabdeck/ui';
import { artGradient, duration } from '../lib/format';
import { send } from '../lib/session';
import { useLive } from '../state/live';
import type { WidgetProps } from './types';

export function MusicWidget({ size }: WidgetProps) {
  const m = useLive((s) => s.media);
  if (!m) {
    return (
      <div className={`w-music ${size} empty`}>
        <div className="art" style={{ background: 'var(--fill-2)' }}><Icon name="music" size={34} stroke={1.6} /></div>
        <div className="music-meta"><div className="w-title">Nothing playing</div><div className="w-sub">Play something on your laptop</div></div>
      </div>
    );
  }
  const ctl = (cmd: 'play' | 'pause' | 'next' | 'prev') => (e: React.MouseEvent) => { e.stopPropagation(); send({ t: 'media.control', cmd }); };
  const p = m.duration > 0 ? (m.position / m.duration) * 100 : 0;
  return (
    <div className={`w-music ${size}`}>
      <div className="art" style={{ background: m.artworkDataUrl ? `center/cover url(${m.artworkDataUrl})` : artGradient(m.title + m.artist) }} />
      <div className="music-meta">
        <div className="w-title ellipsis">{m.title}</div>
        <div className="w-sub ellipsis">{m.artist}</div>
        {size !== 'S' && (
          <>
            <div className="progress"><div style={{ width: `${p}%` }} /></div>
            <div className="w-row between w-sub tiny"><span>{duration(m.position)}</span><span>−{duration(m.duration - m.position)}</span></div>
          </>
        )}
        <div className="music-ctl">
          <button className="ctl td-press" aria-label="Previous" onClick={ctl('prev')}><Icon name="prev" size={22} /></button>
          <button className="ctl big td-press" aria-label={m.playing ? 'Pause' : 'Play'} onClick={ctl(m.playing ? 'pause' : 'play')}>
            <Icon name={m.playing ? 'pause' : 'play'} size={26} />
          </button>
          <button className="ctl td-press" aria-label="Next" onClick={ctl('next')}><Icon name="next" size={22} /></button>
        </div>
      </div>
    </div>
  );
}
