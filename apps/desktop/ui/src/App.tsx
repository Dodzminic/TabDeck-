import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Icon, Toggle, type IconName } from '@tabdeck/ui';
import { createWallpaper } from '@tabdeck/wallpapers';
import { api, autostart, type KeyDef, type Status } from './bridge';
import { KeyEditor, LAPTOP_KINDS, summary } from './KeyEditor';

function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const w = createWallpaper(ref.current, { id: 'eclipse', fps: 24, maxDpr: 1.5 });
    return () => w.destroy();
  }, []);
  return <><canvas ref={ref} className="backdrop" aria-hidden="true" /><div className="backdrop-dim" /></>;
}

function useStatus() {
  const [s, setS] = useState<Status | null>(null);
  const refresh = useCallback(() => { api.status().then(setS).catch(() => {}); }, []);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 1000);
    return () => clearInterval(t);
  }, [refresh]);
  return [s, refresh] as const;
}

function PairCard({ s, refresh }: { s: Status; refresh: () => void }) {
  if (s.code) {
    const p = s.secondsLeft / 120;
    const r = 26, c = 2 * Math.PI * r;
    return (
      <section className="card pair-live" aria-live="polite">
        <div className="pair-head">
          <div>
            <h2>Type this code on your tablet</h2>
            <p className="sub">It works once, for the next {Math.floor(s.secondsLeft / 60)}:{String(s.secondsLeft % 60).padStart(2, '0')}.</p>
          </div>
          <svg className="countdown" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r={r} className="track" />
            <circle cx="32" cy="32" r={r} className="left" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
          </svg>
        </div>
        <div className="code" aria-label={`Pairing code ${s.code.split('').join(' ')}`}>
          {s.code.split('').map((d, i) => <span key={i} className={i === 3 ? 'gap' : ''}>{d}</span>)}
        </div>
        <Button label="Cancel" variant="plain" onClick={() => { api.cancelPairing().then(refresh); }} />
      </section>
    );
  }
  return (
    <section className="card pair-idle">
      <span className="hero-icon"><Icon name="tablet" size={28} /></span>
      <div className="grow">
        <h2>{s.paired ? 'Pair another tablet' : 'Pair your tablet'}</h2>
        <p className="sub">{s.paired ? `${s.paired} tablet${s.paired > 1 ? 's' : ''} paired with this laptop.` : 'Open TabDeck on the tablet, then show a code here.'}</p>
      </div>
      <Button label="Show code" variant="solid" onClick={() => { api.startPairing().then(refresh); }} />
    </section>
  );
}

function Line({ icon, tone, title, detail, children }: { icon: IconName; tone: 'ok' | 'wait' | 'off'; title: string; detail: string; children?: React.ReactNode }) {
  return (
    <div className="line">
      <span className={`line-icon ${tone}`}><Icon name={icon} size={18} /></span>
      <div className="grow"><div className="line-title">{title}</div><div className="sub">{detail}</div></div>
      {children}
    </div>
  );
}

function ConnectionCard({ s }: { s: Status }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const usb = s.usbDevices.length > 0;
  const ip = s.addresses[0];
  return (
    <section className="card">
      <h3>Connection</h3>
      <Line icon="usb" tone={usb ? 'ok' : s.adb ? 'wait' : 'off'}
        title={usb ? 'Tablet plugged in' : 'USB'}
        detail={usb ? 'Connected through the cable.' : s.adb ? 'Plug in the tablet with USB debugging turned on.' : 'USB needs Google’s Android tools (about 7 MB).'}>
        {!s.adb && <Button label={busy ? 'Setting up…' : 'Set up USB'} size="sm" variant="plain" disabled={busy}
          onClick={() => { setBusy(true); setErr(null); api.installUsbTools().catch((e) => setErr(String(e))).finally(() => setBusy(false)); }} />}
      </Line>
      {err && <p className="err">Couldn’t set up USB: {err}</p>}
      <Line icon="wifi" tone={s.mdns ? 'ok' : 'wait'} title="Wi-Fi" detail={s.mdns ? 'Tablets on the same Wi-Fi find this laptop by themselves.' : 'Tablets can still connect by address.'} />
      {ip && (
        <Line icon="link" tone="ok" title={ip} detail="Type this address on the tablet if it can’t find the laptop.">
          <Button label={copied ? 'Copied' : 'Copy'} size="sm" variant="plain" onClick={() => { navigator.clipboard?.writeText(ip).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }} />
        </Line>
      )}
    </section>
  );
}

function KeysCard() {
  const [deck, setDeck] = useState<KeyDef[][]>([]);
  const [edit, setEdit] = useState<KeyDef | null>(null);
  const load = useCallback(() => { api.deck().then(setDeck).catch(() => {}); }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);
  const keys = deck.flat();
  const needs = keys.filter((k) => LAPTOP_KINDS.includes(k.kind) && !k.action).length;
  return (
    <section className="card">
      <div className="card-head">
        <h3>Deck keys</h3>
        {needs > 0 && <span className="badge">{needs} to set up</span>}
      </div>
      {keys.length === 0 ? (
        <p className="sub empty">Add keys on the tablet’s Deck page. Keys that open apps, press shortcuts or run scripts are set up here, on the laptop.</p>
      ) : (
        <ul className="keys">
          {keys.map((k) => {
            const mine = LAPTOP_KINDS.includes(k.kind);
            return (
              <li key={k.id}>
                <button type="button" className="key-row td-press" onClick={() => setEdit(k)}>
                  <span className="key-chip" style={{ background: k.color }}>{k.image ? <img src={k.image} alt="" /> : <Icon name={(k.icon as IconName) ?? 'app'} size={16} />}</span>
                  <span className="grow">
                    <span className="key-label">{k.label || 'Untitled key'}</span>
                    <span className={`sub ${mine && !k.action ? 'todo' : ''}`}>{summary(k)}</span>
                  </span>
                  <Icon name="edit" size={16} className="chev" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <KeyEditor k={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />
    </section>
  );
}

function SettingsCard({ s, refresh }: { s: Status; refresh: () => void }) {
  const [auto, setAuto] = useState<boolean | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { autostart.get().then(setAuto).catch(() => setAuto(false)); }, []);
  useEffect(() => { if (!confirm) return; const t = setTimeout(() => setConfirm(false), 4000); return () => clearTimeout(t); }, [confirm]);
  return (
    <section className="card">
      <h3>Settings</h3>
      <div className="line">
        <div className="grow"><div className="line-title">Start with Windows</div><div className="sub">TabDeck waits quietly in the tray.</div></div>
        <Toggle label="Start with Windows" hideLabel checked={!!auto} onChange={(v) => { setAuto(v); autostart.set(v).catch(() => setAuto(!v)); }} />
      </div>
      <div className="line">
        <div className="grow"><div className="line-title">Unpair all tablets</div><div className="sub">They’ll need a new code to connect again.</div></div>
        <Button label={confirm ? 'Unpair now' : 'Unpair'} size="sm" variant={confirm ? 'solid' : 'plain'} disabled={s.paired === 0} className={confirm ? 'danger' : ''}
          onClick={() => { if (!confirm) setConfirm(true); else api.forgetTablets().then(() => { setConfirm(false); refresh(); }); }} />
      </div>
    </section>
  );
}

export function App() {
  const [s, refresh] = useStatus();
  return (
    <div className="shell">
      <Backdrop />
      <header className="top">
        <img src="./icon.svg" alt="" width={40} height={40} />
        <div className="grow">
          <h1>TabDeck</h1>
          <div className="sub">{s?.pcName ?? '…'}</div>
        </div>
        {s && (
          <span className={`pill ${s.connected ? 'ok' : ''}`} role="status">
            <span className="dot" />{s.connected ? `${s.connected} tablet${s.connected > 1 ? 's' : ''} connected` : 'Ready'}
          </span>
        )}
      </header>
      {s && (
        <main className="stack">
          <PairCard s={s} refresh={refresh} />
          <ConnectionCard s={s} />
          <KeysCard />
          <SettingsCard s={s} refresh={refresh} />
          <footer className="foot sub">Version {s.version} · Your tablet can only press keys you set up here.</footer>
        </main>
      )}
    </div>
  );
}
