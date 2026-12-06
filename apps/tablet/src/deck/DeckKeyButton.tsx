import { useState } from 'react';
import { Icon, type IconName, ICONS } from '@tabdeck/ui';
import type { DeckKey } from '@tabdeck/protocol';
import { send } from '../lib/session';
import { useLive } from '../state/live';

export const iconOf = (k: DeckKey): IconName => (k.icon in ICONS ? (k.icon as IconName) : 'app');

/** The key's own picture when it has one, otherwise its icon. */
export function KeyGlyph({ k, size }: { k: DeckKey; size: number }) {
  if (k.image) return <img className="key-img" src={k.image} alt="" width={size * 1.5} height={size * 1.5} draggable={false} />;
  return <Icon name={iconOf(k)} size={size} stroke={1.9} />;
}

/** A Stream Deck–style key. Tapping sends only the key's id; the laptop decides what it does. */
export function DeckKeyButton({ k, compact, disabled, onPress }: { k: DeckKey; compact?: boolean; disabled?: boolean; onPress?: () => void }) {
  const [flash, setFlash] = useState(0);
  const offline = useLive((s) => s.stale);
  return (
    <button
      type="button"
      className={`deck-key td-press ${compact ? 'compact' : ''} ${flash ? 'fired' : ''}`}
      style={{ ['--key' as string]: k.color }}
      aria-label={k.label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (onPress) return onPress();
        if (offline) return;
        send({ t: 'action.run', keyId: k.id });
        setFlash((n) => n + 1);
        setTimeout(() => setFlash(0), 450);
      }}
    >
      <span className="key-glow" aria-hidden="true" />
      <KeyGlyph k={k} size={compact ? 24 : 32} />
      <span className="key-label">{k.label}</span>
    </button>
  );
}
