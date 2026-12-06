import { useEffect, useRef, useState } from 'react';
import { Button, Icon } from '@tabdeck/ui';
import { MAX_DECK_IMAGE_CHARS, type DeckKey } from '@tabdeck/protocol';
import { DeckKeyButton } from '../deck/DeckKeyButton';
import { KeyEditor } from '../deck/KeyEditor';
import { send } from '../lib/session';
import { toast } from '../lib/toast';
import { useLive } from '../state/live';

const PER_PAGE = 15;
const newKey = (): DeckKey => ({ id: `k-${Math.random().toString(36).slice(2, 9)}`, label: 'New key', icon: 'bolt', color: '#8e7cff', kind: 'media', arg: 'play' });

/** Stream Deck–style keys: pages of 5×3. Edit to change, add or remove keys; changes go to the laptop. */
export function Deck() {
  const pages = useLive((s) => s.deck);
  const stale = useLive((s) => s.stale);
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState<{ page: number; index: number; key: DeckKey } | null>(null);
  const all = pages.length ? pages : [[]];
  const keys = all[Math.min(page, all.length - 1)] ?? [];
  const swipe = useRef<number | null>(null);
  useEffect(() => { if (page >= all.length) setPage(all.length - 1); }, [all.length, page]);

  const save = (next: DeckKey[][]): boolean => {
    const cleaned = next.filter((p, i) => p.length > 0 || i === 0);
    const pictures = cleaned.flat().reduce((n, k) => n + (k.image?.length ?? 0), 0);
    if (pictures > MAX_DECK_IMAGE_CHARS) {
      toast('Too many key pictures. Use an icon on a few keys instead.', 'image');
      return false;
    }
    useLive.setState({ deck: cleaned });
    send({ t: 'deck.save', pages: cleaned });
    return true;
  };
  const putKey = (pi: number, index: number, k: DeckKey | null) => {
    const next = all.map((p) => [...p]);
    while (next.length <= pi) next.push([]);
    if (k) next[pi][index] = k; else next[pi].splice(index, 1);
    next[pi] = next[pi].filter(Boolean);
    return save(next);
  };

  return (
    <div className="page-pad deck-page"
      onPointerDown={(e) => { swipe.current = e.clientX; }}
      onPointerUp={(e) => {
        if (swipe.current === null) return;
        const dx = e.clientX - swipe.current;
        swipe.current = null;
        if (Math.abs(dx) > 80) setPage((p) => Math.max(0, Math.min(all.length - 1 + (editing ? 1 : 0), p + (dx < 0 ? 1 : -1))));
      }}>
      <div className="page-head">
        <h1 className="page-title">Deck</h1>
        <div className="page-head-actions">
          {stale && <span className="w-sub">Keys work when your laptop is connected</span>}
          <Button label={editing ? 'Done' : 'Edit'} variant={editing ? 'solid' : 'glass'} onClick={() => setEditing(!editing)} />
        </div>
      </div>
      <div className={`deck-grid ${editing ? 'editing' : ''}`} key={page}>
        {Array.from({ length: PER_PAGE }, (_, i) => {
          const k = keys[i];
          if (k) {
            return (
              <div key={k.id} className="deck-slot" style={{ ['--i' as string]: i }}>
                <DeckKeyButton k={k} onPress={editing ? () => setEdit({ page, index: i, key: k }) : undefined} />
                {editing && <span className="edit-badge" aria-hidden="true"><Icon name="edit" size={13} stroke={2.5} /></span>}
              </div>
            );
          }
          if (editing && i === keys.length) {
            return (
              <button key="add" type="button" className="deck-slot deck-add td-press" aria-label="Add a key" onClick={() => setEdit({ page, index: i, key: newKey() })}>
                <Icon name="plus" size={30} />
              </button>
            );
          }
          return <div key={`e${i}`} className="deck-slot deck-empty" aria-hidden="true" />;
        })}
      </div>
      <div className="deck-dots">
        {Array.from({ length: all.length + (editing ? 1 : 0) }, (_, i) => (
          <button key={i} type="button" aria-label={i < all.length ? `Deck page ${i + 1}` : 'New deck page'} className={`pdot ${i === page ? 'on' : ''} ${i >= all.length ? 'new' : ''}`} onClick={() => setPage(i)} />
        ))}
      </div>
      {edit && (
        <KeyEditor value={edit.key} onClose={() => setEdit(null)}
          onSave={(k) => { if (putKey(edit.page, edit.index, k)) setEdit(null); }}
          onDelete={() => { if (edit.index < (all[edit.page]?.length ?? 0)) putKey(edit.page, edit.index, null); setEdit(null); }} />
      )}
    </div>
  );
}
