import { useSettings } from '../state/settings';
import { Icon } from '@tabdeck/ui';
import { greeting, dateLong } from '../lib/format';
import { useNow } from '../lib/useNow';
import { useShallow } from 'zustand/react/shallow';
import { useLive } from '../state/live';

export function ConnectionPill({ onConnect }: { onConnect?: () => void }) {
  const { status, via, pcName: livePc } = useLive(useShallow((s) => ({ status: s.status, via: s.via, pcName: s.pcName })));
  const savedPc = useSettings((s) => s.pcName);
  const pcName = livePc ?? savedPc;
  const text =
    status === 'connected'
      ? via === 'demo' ? 'Demo data' : `${via === 'usb' ? 'USB' : 'Wi-Fi'} · ${pcName ?? 'Laptop'}`
      : status === 'connecting' ? 'Connecting…'
      : status === 'reconnecting' ? 'Reconnecting…'
      : status === 'pairing' ? 'Pair with your laptop'
      : 'Not connected';
  const state = status === 'connected' ? 'ok' : status === 'offline' || status === 'pairing' ? 'off' : 'wait';
  const content = (
    <>
      <span className={`dot ${state}`} aria-hidden="true" />
      {via && status === 'connected' && via !== 'demo' && <Icon name={via === 'usb' ? 'usb' : 'wifi'} size={15} />}
      <span>{text}</span>
    </>
  );
  if (state === 'off' && onConnect)
    return <button type="button" className="conn-pill td-glass td-press" onClick={onConnect} aria-label={`${text}. Connect`}>{content}<span className="conn-cta">Connect</span></button>;
  return <div className="conn-pill td-glass" role="status" aria-live="polite">{content}</div>;
}

export function TopBar({ onConnect, right }: { onConnect: () => void; right?: React.ReactNode }) {
  const now = useNow('minute');
  return (
    <header className="topbar">
      <div className="greet">
        <span className="greet-hi">{greeting(now)}</span>
        <span className="greet-date">{dateLong(now)}</span>
      </div>
      <div className="topbar-right">{right}<ConnectionPill onConnect={onConnect} /></div>
    </header>
  );
}
