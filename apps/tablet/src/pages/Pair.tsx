import { useEffect, useRef, useState } from 'react';
import { Button, Icon } from '@tabdeck/ui';
import { useLive } from '../state/live';
import { pair } from '../lib/session';

/** Shown when a laptop answers but this tablet isn't paired with it yet. */
export function PairSheet() {
  const status = useLive((s) => s.status);
  const error = useLive((s) => s.lastError);
  const [hidden, setHidden] = useState(false);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (status === 'pairing') { setHidden(false); setCode(''); setSent(false); setTimeout(() => input.current?.focus(), 300); } }, [status]);
  useEffect(() => { if (error === 'unauthorized' && sent) { setSent(false); setCode(''); } }, [error, sent]);
  if (status !== 'pairing' || hidden) return null;
  const submit = (c: string) => { if (/^\d{6}$/.test(c)) { setSent(true); pair(c); } };
  return (
    <>
      <div className="td-scrim" />
      <div className="pair td-glass" role="dialog" aria-modal="true" aria-label="Pair with your laptop">
        <span className="pair-icon"><Icon name="laptop" size={30} /></span>
        <h2>Pair with your laptop</h2>
        <p>On your laptop, open TabDeck from the tray and choose <b>Pair a tablet</b>. Type the 6-digit code it shows.</p>
        <label className="code-boxes" onClick={() => input.current?.focus()}>
          {Array.from({ length: 6 }, (_, i) => <span key={i} className={`code-box ${i === code.length ? 'cur' : ''}`}>{code[i] ?? ''}</span>)}
          <input ref={input} className="code-input" inputMode="numeric" autoComplete="one-time-code" aria-label="Pairing code" maxLength={6} value={code}
            onChange={(e) => { const c = e.target.value.replace(/\D/g, '').slice(0, 6); setCode(c); if (c.length === 6) submit(c); }} />
        </label>
        {sent && <p className="w-sub">Checking the code…</p>}
        {!sent && error === 'unauthorized' && code.length === 0 && <p className="pair-err">That code didn’t work. Codes last 2 minutes — make a new one on the laptop.</p>}
        <div className="pair-actions">
          <Button label="Not now" variant="plain" onClick={() => setHidden(true)} />
          <Button label="Pair" variant="solid" disabled={code.length !== 6 || sent} onClick={() => submit(code)} />
        </div>
      </div>
    </>
  );
}
