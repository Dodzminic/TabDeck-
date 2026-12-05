import { useState } from 'react';
import { Button, Icon, Segmented, Sheet, type Size } from '@tabdeck/ui';
import { WIDGETS, type WidgetDef } from '../widgets/registry';
import type { WidgetType } from '../state/layout';

const SIZE_LABEL: Record<Size, string> = { S: 'Small', M: 'Medium', L: 'Large', XL: 'Extra large' };
const PREVIEW: Record<Size, { w: number; h: number }> = { S: { w: 200, h: 200 }, M: { w: 420, h: 200 }, L: { w: 420, h: 420 }, XL: { w: 860, h: 420 } };

function Preview({ def, size }: { def: WidgetDef; size: Size }) {
  const p = PREVIEW[size];
  const scale = Math.min(1, 300 / p.w, 220 / p.h);
  return (
    <div className="gallery-preview" style={{ width: p.w * scale, height: p.h * scale }}>
      <div className={`widget td-glass size-${size} type-${def.type} preview`} style={{ width: p.w, height: p.h, transform: `scale(${scale})`, transformOrigin: '0 0' }} aria-hidden="true">
        <def.Comp size={size} editing />
      </div>
    </div>
  );
}

/** The "+" sheet: every widget with a live preview, its sizes, and an Add button. */
export function WidgetGallery({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (t: WidgetType, s: Size) => void }) {
  const [pick, setPick] = useState<WidgetDef | null>(null);
  const [size, setSize] = useState<Size>('M');
  const close = () => { setPick(null); onClose(); };
  return (
    <Sheet open={open} onClose={close} title={pick ? pick.name : 'Add a widget'} className="gallery-sheet"
      actions={pick ? <Button label="Back" icon="chevronLeft" size="sm" variant="plain" onClick={() => setPick(null)} /> : undefined}>
      {!pick ? (
        <div className="gallery-grid">
          {WIDGETS.map((w) => (
            <button key={w.type} type="button" className="gallery-card td-press" onClick={() => { setPick(w); setSize(w.sizes.includes('M') ? 'M' : w.sizes[0]); }}>
              <Preview def={w} size={w.sizes.includes('S') ? 'S' : w.sizes[0]} />
              <span className="gallery-name"><Icon name={w.icon} size={16} />{w.name}</span>
              <span className="w-sub">{w.blurb}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="gallery-detail">
          <div className="gallery-stage"><Preview def={pick} size={size} /></div>
          <Segmented label="Widget size" value={size} onChange={setSize} options={pick.sizes.map((s) => ({ value: s, label: SIZE_LABEL[s] }))} />
          <Button label="Add widget" icon="plus" variant="solid" onClick={() => { onAdd(pick.type, size); close(); }} />
        </div>
      )}
    </Sheet>
  );
}
