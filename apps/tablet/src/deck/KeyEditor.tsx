import { useRef, useState } from 'react';
import { Button, Icon, ICONS, Segmented, Sheet, type IconName } from '@tabdeck/ui';
import type { DeckKey, DeckKind } from '@tabdeck/protocol';
import { useLive } from '../state/live';
import { toKeyImage } from '../lib/keyImage';
import { KeyGlyph } from './DeckKeyButton';

export const KEY_COLORS = ['#8e7cff', '#64d2ff', '#0a84ff', '#30d158', '#ffd60a', '#ff9f0a', '#ff375f', '#ff453a', '#bf5af2', '#d97757', '#8e8e93', '#f5f5f7'];
const KEY_ICONS: IconName[] = ['play', 'pause', 'next', 'prev', 'volume', 'mic', 'micOff', 'music', 'lock', 'terminal', 'app', 'globe', 'link', 'folder', 'image', 'eye', 'keyboard', 'bolt', 'spark', 'games', 'laptop', 'settings', 'search', 'refresh', 'calendar', 'clock', 'timer', 'sun', 'moon', 'cpu'];

const KINDS: { kind: DeckKind; name: string; hint: string; onLaptop?: boolean }[] = [
  { kind: 'media', name: 'Media', hint: 'Play, pause, next or previous' },
  { kind: 'volume', name: 'Volume', hint: 'Louder, quieter or mute' },
  { kind: 'mic', name: 'Mute mic', hint: 'Toggles your microphone' },
  { kind: 'url', name: 'Website', hint: 'Opens a link on the laptop' },
  { kind: 'game', name: 'Game', hint: 'Starts a game from your library' },
  { kind: 'claude', name: 'Claude project', hint: 'Opens a project in Claude Code' },
  { kind: 'lock', name: 'Lock PC', hint: 'Locks Windows' },
  { kind: 'app', name: 'Open app', hint: 'Choose the app on your laptop', onLaptop: true },
  { kind: 'hotkey', name: 'Shortcut', hint: 'Record the keys on your laptop', onLaptop: true },
  { kind: 'script', name: 'Run script', hint: 'Pick the script on your laptop', onLaptop: true },
];

/** Edits how a key looks and, for safe kinds, what it does. Apps, shortcuts and scripts are set on the laptop. */
export function KeyEditor({ value, onSave, onDelete, onClose }: { value: DeckKey; onSave: (k: DeckKey) => void; onDelete: () => void; onClose: () => void }) {
  const [k, setK] = useState<DeckKey>(value);
  const games = useLive((s) => s.games);
  const set = (p: Partial<DeckKey>) => setK((x) => ({ ...x, ...p }));
  const kind = KINDS.find((x) => x.kind === k.kind)!;
  const urlOk = k.kind !== 'url' || /^https?:\/\/\S+$/i.test(k.arg ?? '');
  const file = useRef<HTMLInputElement>(null);
  const [picErr, setPicErr] = useState<string | null>(null);
  const pickPicture = async (f: File | undefined) => {
    if (!f) return;
    const image = await toKeyImage(f);
    setPicErr(image ? null : 'That file isn’t a picture the tablet can open. Try a PNG or JPG.');
    if (image) set({ image });
  };
  return (
    <Sheet open onClose={onClose} title="Edit key" className="key-sheet"
      actions={<><Button label="Delete key" icon="trash" iconOnly size="sm" variant="plain" onClick={onDelete} /><Button label="Save" size="sm" variant="solid" disabled={!urlOk || !k.label.trim()} onClick={() => onSave({ ...k, label: k.label.trim() })} /></>}>
      <div className="key-editor">
        <div className="ke-preview">
          <div className="deck-key" style={{ ['--key' as string]: k.color, width: 132, height: 132 }}>
            <KeyGlyph k={k} size={36} /><span className="key-label">{k.label || 'Label'}</span>
          </div>
        </div>
        <div className="ke-fields">
          <label className="ke-field"><span className="cz-label">Label</span>
            <input className="ke-input" value={k.label} maxLength={24} onChange={(e) => set({ label: e.target.value })} /></label>
          <div className="ke-field"><span className="cz-label">Colour</span>
            <div className="cz-tints wrap">{KEY_COLORS.map((c) => <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={k.color === c} className="cz-tint td-press" style={{ background: c }} onClick={() => set({ color: c })} />)}</div>
          </div>
          <div className="ke-field"><span className="cz-label">Icon</span>
            <div className="ke-pic">
              <Button label={k.image ? 'Change picture' : 'Use a picture'} icon="image" size="sm" variant="glass" onClick={() => file.current?.click()} />
              {k.image && <Button label="Remove picture" size="sm" variant="plain" onClick={() => set({ image: undefined })} />}
              <input ref={file} type="file" accept="image/*" hidden aria-label="Picture file" onChange={(e) => { void pickPicture(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            {picErr && <p className="ke-note">{picErr}</p>}
            <div className="ke-icons">{KEY_ICONS.filter((i) => i in ICONS).map((i) => (
              <button key={i} type="button" aria-label={i} aria-pressed={!k.image && k.icon === i} className="ke-icon td-press" onClick={() => set({ icon: i, image: undefined })}><Icon name={i} size={20} /></button>
            ))}</div>
          </div>
        </div>
      </div>
      <div className="ke-field"><span className="cz-label">Action</span>
        <div className="ke-kinds">{KINDS.map((x) => (
          <button key={x.kind} type="button" aria-pressed={k.kind === x.kind} className="ke-kind td-press" onClick={() => set({ kind: x.kind, arg: undefined })}>
            <b>{x.name}</b><span>{x.hint}</span>
          </button>
        ))}</div>
      </div>
      <div className="ke-arg">
        {k.kind === 'media' && <Segmented label="Media action" value={k.arg ?? 'play'} onChange={(v) => set({ arg: v })} options={[{ value: 'play', label: 'Play / Pause' }, { value: 'next', label: 'Next' }, { value: 'prev', label: 'Previous' }]} />}
        {k.kind === 'volume' && <Segmented label="Volume action" value={k.arg ?? 'up'} onChange={(v) => set({ arg: v })} options={[{ value: 'up', label: 'Louder' }, { value: 'down', label: 'Quieter' }, { value: 'mute', label: 'Mute' }]} />}
        {k.kind === 'url' && <label className="ke-field"><span className="cz-label">Link (http or https)</span><input className="ke-input" inputMode="url" placeholder="https://" value={k.arg ?? ''} onChange={(e) => set({ arg: e.target.value.trim() })} /></label>}
        {k.kind === 'claude' && <label className="ke-field"><span className="cz-label">Project folder name</span><input className="ke-input" value={k.arg ?? ''} onChange={(e) => set({ arg: e.target.value })} /></label>}
        {k.kind === 'game' && (
          <div className="ke-games">{games.length ? games.map((g) => (
            <button key={g.id} type="button" aria-pressed={k.arg === g.id} className="cz-chip td-press" onClick={() => set({ arg: g.id, label: k.label || g.name })}>{g.name}</button>
          )) : <span className="w-sub">Connect to your laptop to choose a game.</span>}</div>
        )}
        {kind.onLaptop && <p className="ke-note"><Icon name="laptop" size={16} /> For safety, {kind.name.toLowerCase()} keys are set up in TabDeck on your laptop. This key will do nothing until you finish it there.</p>}
      </div>
    </Sheet>
  );
}
