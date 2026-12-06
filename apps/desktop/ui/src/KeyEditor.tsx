import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, Sheet } from '@tabdeck/ui';
import type { DeckKind } from '@tabdeck/protocol';
import { api, pickProgram, type Action, type KeyDef } from './bridge';

/** Kinds whose action can only be set here on the laptop. */
export const LAPTOP_KINDS: DeckKind[] = ['app', 'hotkey', 'script'];

const KIND: Record<DeckKind, string> = {
  app: 'Opens an app', url: 'Opens a link', hotkey: 'Presses a shortcut', media: 'Media control', volume: 'Volume',
  mic: 'Microphone mute', lock: 'Locks the laptop', script: 'Runs a program', game: 'Starts a game', claude: 'Opens Claude Code',
};

const base = (p: string) => p.split(/[\\/]/).pop() ?? p;
const prettyKeys = (keys: string[]) => keys.map((k) => (k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1))).join(' + ');

export function summary(k: KeyDef): string {
  const a = k.action;
  if (!a) return LAPTOP_KINDS.includes(k.kind) ? 'Not set up yet' : `${KIND[k.kind]} · set on the tablet`;
  switch (a.type) {
    case 'app': return `Opens ${base(a.path)}`;
    case 'hotkey': return `Presses ${prettyKeys(a.keys)}`;
    case 'script': return `Runs ${base(a.program)}${a.args.length ? ` ${a.args.join(' ')}` : ''}`;
    case 'url': return `Opens ${a.url.replace(/^https?:\/\//, '')}`;
    default: return KIND[k.kind];
  }
}

/** Key names the Rust side understands. */
function keyName(e: KeyboardEvent): string | null {
  const map: Record<string, string> = { Control: 'ctrl', Shift: 'shift', Alt: 'alt', Meta: 'win', ' ': 'space', Enter: 'enter', Tab: 'tab', Escape: 'esc', Backspace: 'backspace', Delete: 'delete', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown', PrintScreen: 'printscreen' };
  if (map[e.key]) return map[e.key];
  if (/^F([1-9]|1[0-2])$/.test(e.key)) return e.key.toLowerCase();
  if (e.key.length === 1) return e.key.toLowerCase();
  return null;
}

function Recorder({ keys, onChange }: { keys: string[]; onChange: (k: string[]) => void }) {
  const [rec, setRec] = useState(false);
  useEffect(() => {
    if (!rec) return;
    const held = new Set<string>();
    const down = (e: KeyboardEvent) => {
      e.preventDefault();
      const n = keyName(e);
      if (!n) return;
      held.add(n);
      if (!['ctrl', 'shift', 'alt', 'win'].includes(n)) {
        const mods = ['ctrl', 'shift', 'alt', 'win'].filter((m) => held.has(m));
        onChange([...mods, n]);
        setRec(false);
      }
    };
    const up = (e: KeyboardEvent) => { const n = keyName(e); if (n) held.delete(n); };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); };
  }, [rec, onChange]);
  return (
    <button type="button" className={`recorder ${rec ? 'on' : ''}`} onClick={() => setRec(true)} aria-label="Record shortcut">
      {rec ? 'Press the shortcut…' : keys.length ? keys.map((k) => <kbd key={k}>{prettyKeys([k])}</kbd>) : 'Click, then press the shortcut'}
    </button>
  );
}

/** Sheets render at the top level: the glass cards would otherwise trap a fixed-position sheet inside them. */
const top = (n: ReactNode) => createPortal(n, document.body);

export function KeyEditor({ k, onClose, onSaved }: { k: KeyDef | null; onClose: () => void; onSaved: () => void }) {
  const [path, setPath] = useState('');
  const [args, setArgs] = useState('');
  const [keys, setKeys] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    setMsg(null);
    const a = k?.action;
    setPath(a?.type === 'app' ? a.path : a?.type === 'script' ? a.program : '');
    setArgs(a?.type === 'app' || a?.type === 'script' ? a.args.join('\n') : '');
    setKeys(a?.type === 'hotkey' ? a.keys : []);
  }, [k]);
  if (!k) return null;
  const mine = LAPTOP_KINDS.includes(k.kind);
  const argList = args.split('\n').map((a) => a.trim()).filter(Boolean);
  const draft: Action | null =
    k.kind === 'app' && path.trim() ? { type: 'app', path: path.trim(), args: argList }
    : k.kind === 'script' && path.trim() ? { type: 'script', program: path.trim(), args: argList }
    : k.kind === 'hotkey' && keys.length ? { type: 'hotkey', keys }
    : null;
  const save = () => api.setKeyAction(k.id, draft).then(onSaved).catch((e) => setMsg(String(e)));
  return top(
    <Sheet open onClose={onClose} title={k.label || 'Key'} className="key-sheet"
      actions={mine ? <Button label="Save" variant="solid" disabled={!draft} onClick={save} /> : undefined}>
      <p className="sub">{KIND[k.kind]}</p>
      {!mine && <p className="note">This key is set up on the tablet. Edit it there, on the Deck page.</p>}
      {(k.kind === 'app' || k.kind === 'script') && (
        <>
          <label className="field">
            <span>{k.kind === 'app' ? 'App or shortcut' : 'Program'}</span>
            <div className="field-row">
              <input value={path} onChange={(e) => setPath(e.target.value)} placeholder={k.kind === 'app' ? 'C:\\Program Files\\…\\app.exe' : 'C:\\Tools\\backup.exe'} spellCheck={false} />
              <Button label="Browse…" size="sm" variant="plain" onClick={() => { pickProgram().then((p) => p && setPath(p)); }} />
            </div>
          </label>
          <label className="field">
            <span>Arguments, one per line</span>
            <textarea rows={3} value={args} onChange={(e) => setArgs(e.target.value)} spellCheck={false} placeholder={k.kind === 'script' ? '--quiet' : ''} />
          </label>
          <p className="note">Each line is passed to the program as it is. Nothing runs through a command shell.</p>
        </>
      )}
      {k.kind === 'hotkey' && (
        <div className="field"><span>Shortcut</span><Recorder keys={keys} onChange={setKeys} /></div>
      )}
      {mine && k.action && (
        <div className="sheet-foot">
          <Button label="Try it" size="sm" variant="plain" onClick={() => api.testKey(k.id).then(() => setMsg('Done.')).catch((e) => setMsg(String(e)))} />
          <Button label="Clear" size="sm" variant="plain" onClick={() => api.setKeyAction(k.id, null).then(onSaved)} />
        </div>
      )}
      {msg && <p className="note">{msg}</p>}
    </Sheet>
  );
}
