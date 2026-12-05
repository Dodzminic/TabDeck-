import { useState } from 'react';
import { Icon, type IconName, ICONS } from '@tabdeck/ui';
import type { DeckKey } from '@tabdeck/protocol';
import { send } from '../lib/session';
import { useLive } from '../state/live';

export const iconOf = (k: DeckKey): IconName => (k.icon in ICONS ? (k.icon as IconName) : 'app');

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
      <Icon name={iconOf(k)} size={compact ? 24 : 32} stroke={1.9} />
      <span className="key-label">{k.label}</span>
    </button>
  );
}
