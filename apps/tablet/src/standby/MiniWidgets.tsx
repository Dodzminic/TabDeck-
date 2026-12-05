import { Icon } from '@tabdeck/ui';
import { pct } from '../lib/format';
import { useBattery } from '../lib/battery';
import { useLive } from '../state/live';
import type { StandbyWidget } from '../state/settings';

/** The small glass pills under the StandBy clock. */
export function MiniWidgets({ items, outline }: { items: StandbyWidget[]; outline?: boolean }) {
  const claude = useLive((s) => s.claude);
  const media = useLive((s) => s.media);
  const stats = useLive((s) => s.stats);
  const bat = useBattery();
  const pill = (key: string, body: React.ReactNode) => <div key={key} className={`sb-pill ${outline ? 'outline' : ''}`}>{body}</div>;
  return (
    <div className="sb-pills">
      {items.slice(0, 4).map((w) => {
        if (w === 'claude')
          return pill('claude', claude
            ? <><span className={`dot ${claude.working ? 'ok' : 'off'}`} />{claude.working ? 'Claude is working' : 'Claude is idle'} · {claude.project}</>
            : <><Icon name="spark" size={15} />Claude · —</>);
        if (w === 'music')
          return pill('music', media ? <><Icon name={media.playing ? 'music' : 'pause'} size={15} /><span className="ellipsis sb-song">{media.title} · {media.artist}</span></> : <><Icon name="music" size={15} />Nothing playing</>);
        if (w === 'stats') return pill('stats', <><Icon name="cpu" size={15} />CPU {pct(stats?.cpu)} · GPU {pct(stats?.gpu)}</>);
        return pill('battery', <><Icon name={bat?.charging ? 'bolt' : 'battery'} size={15} />Tablet {bat ? `${bat.level}%` : '—'}</>);
      })}
    </div>
  );
}
