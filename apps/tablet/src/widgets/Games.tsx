import { Icon } from '@tabdeck/ui';
import type { Game } from '@tabdeck/protocol';
import { artGradient } from '../lib/format';
import { send } from '../lib/session';
import { toast } from '../lib/toast';
import { useLive } from '../state/live';
import type { WidgetProps } from './types';

export function launch(g: Game) {
  send({ t: 'games.launch', id: g.id });
  toast(`Starting ${g.name} on your laptop`, 'play');
}

export function GameCover({ g, onClick, disabled }: { g: Game; onClick?: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="game-cover td-press" disabled={disabled} aria-label={`Play ${g.name}`} onClick={(e) => { e.stopPropagation(); (onClick ?? (() => launch(g)))(); }}>
      <span className="cover-art" style={{ background: g.coverUrl ? `center/cover no-repeat url("${encodeURI(g.coverUrl)}"), ${artGradient(g.name)}` : artGradient(g.name) }}>
        {!g.coverUrl && <span className="cover-title">{g.name}</span>}
      </span>
      <span className="cover-play"><Icon name="play" size={18} /></span>
      <span className="cover-store">{g.store === 'steam' ? 'Steam' : g.store === 'epic' ? 'Epic' : 'PC'}</span>
    </button>
  );
}

export function GamesWidget({ size, editing }: WidgetProps) {
  const games = useLive((s) => s.games);
  const recent = [...games].sort((a, b) => (b.lastPlayed ?? '').localeCompare(a.lastPlayed ?? ''));
  const n = size === 'S' ? 2 : size === 'M' ? 4 : size === 'L' ? 4 : 8;
  if (!games.length) return <div className="w-games empty"><Icon name="games" size={28} /><div className="w-sub">Your Steam and Epic games show up here.</div></div>;
  return (
    <div className={`w-games ${size}`}>
      <div className="w-head"><span className="w-title">Games</span><span className="w-sub">{games.length} installed</span></div>
      <div className="shelf">{recent.slice(0, n).map((g) => <GameCover key={g.id} g={g} disabled={editing} />)}</div>
    </div>
  );
}
