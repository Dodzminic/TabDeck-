import { Icon } from '@tabdeck/ui';
import { DeckKeyButton } from '../deck/DeckKeyButton';
import { useLive } from '../state/live';
import type { WidgetProps } from './types';

const FIT = { S: 4, M: 10, L: 15, XL: 16 } as const;

export function DeckWidget({ size, editing }: WidgetProps) {
  const pages = useLive((s) => s.deck);
  const keys = (pages[0] ?? []).slice(0, FIT[size]);
  if (!keys.length) return <div className="w-deck empty"><Icon name="deck" size={28} stroke={1.6} /><div className="w-sub">Your deck keys show here once the laptop is connected.</div></div>;
  return (
    <div className={`w-deck ${size}`}>
      {keys.map((k) => <DeckKeyButton key={k.id} k={k} compact disabled={editing} />)}
    </div>
  );
}
