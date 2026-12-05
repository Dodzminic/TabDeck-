import { useMemo, useState } from 'react';
import { Button, Icon, Segmented } from '@tabdeck/ui';
import { GameCover } from '../widgets/Games';
import { send } from '../lib/session';
import { useLive } from '../state/live';

type Filter = 'all' | 'steam' | 'epic' | 'custom';

/** Every game found on the laptop. Tap a cover to start it there. */
export function Games() {
  const games = useLive((s) => s.games);
  const status = useLive((s) => s.status);
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filter>('all');
  const [sort, setSort] = useState<'recent' | 'az'>('recent');
  const list = useMemo(() => {
    const out = games.filter((g) => (f === 'all' || g.store === f) && g.name.toLowerCase().includes(q.trim().toLowerCase()));
    return sort === 'az' ? out.sort((a, b) => a.name.localeCompare(b.name)) : out.sort((a, b) => (b.lastPlayed ?? '').localeCompare(a.lastPlayed ?? '') || a.name.localeCompare(b.name));
  }, [games, q, f, sort]);
  return (
    <div className="page-pad games-page">
      <div className="page-head">
        <h1 className="page-title">Games</h1>
        <div className="page-head-actions">
          <label className="search td-glass"><Icon name="search" size={17} /><input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search games" /></label>
          <Segmented label="Store" value={f} onChange={setF} options={[{ value: 'all', label: 'All' }, { value: 'steam', label: 'Steam' }, { value: 'epic', label: 'Epic' }, { value: 'custom', label: 'PC' }]} />
          <Segmented label="Sort" value={sort} onChange={setSort} options={[{ value: 'recent', label: 'Recent' }, { value: 'az', label: 'A–Z' }]} />
          <Button label="Refresh games" icon="refresh" iconOnly variant="glass" onClick={() => send({ t: 'games.list' })} />
        </div>
      </div>
      {list.length ? (
        <div className="games-grid">{list.map((g, i) => <div key={g.id} className="games-cell" style={{ ['--i' as string]: i }}><GameCover g={g} />{g.coverUrl && <span className="games-name">{g.name}</span>}</div>)}</div>
      ) : (
        <div className="empty-state td-glass">
          <Icon name="games" size={34} />
          <b>{games.length ? 'No games match' : status === 'connected' ? 'No games found yet' : 'Connect to see your games'}</b>
          <span className="w-sub">{games.length ? 'Try another search or store.' : 'TabDeck finds Steam and Epic games on your laptop automatically.'}</span>
        </div>
      )}
    </div>
  );
}
