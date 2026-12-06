import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ICONS, type IconName } from './icons';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Icon({ name, size = 22, stroke = 2, className, style }: { name: IconName; size?: number; stroke?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg className={cx('td-icon', className)} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

type GlassProps = HTMLAttributes<HTMLDivElement> & { interactive?: boolean };
export function Glass({ className, interactive, ...rest }: GlassProps) {
  return <div className={cx('td-glass', interactive && 'td-press', className)} {...rest} />;
}

type ButtonProps = {
  label: string;
  icon?: IconName;
  iconOnly?: boolean;
  variant?: 'glass' | 'solid' | 'accent' | 'plain';
  size?: 'md' | 'sm';
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};
export function Button({ label, icon, iconOnly, variant = 'glass', size = 'md', onClick, disabled, className, style, children }: ButtonProps) {
  return (
    <button type="button" aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}
      className={cx('td-btn td-press', variant === 'glass' && 'td-glass', variant, size === 'sm' && 'sm', iconOnly && 'icon-only', className)}
      onClick={onClick} disabled={disabled} style={style}>
      {icon && <Icon name={icon} size={size === 'sm' ? 17 : 20} />}
      {!iconOnly && (children ?? label)}
    </button>
  );
}

export function Toggle({ label, checked, onChange, hideLabel }: { label: string; checked: boolean; onChange: (v: boolean) => void; hideLabel?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} title={hideLabel ? label : undefined}
      className="td-toggle" onClick={() => onChange(!checked)} />
  );
}

export function Slider({ label, min, max, step = 1, value, onChange }: { label: string; min: number; max: number; step?: number; value: number; onChange: (v: number) => void }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <input className="td-slider" type="range" aria-label={label} min={min} max={max} step={step} value={value}
      style={{ ['--p' as string]: `${p}%` }} onChange={(e) => onChange(Number(e.target.value))} />
  );
}

export function Segmented<T extends string | number>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="td-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** A bottom sheet. Drag the grabber down to dismiss; it rubber-bands when pulled up. */
export function Sheet({ open, onClose, title, actions, children, className }: { open: boolean; onClose: () => void; title: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const down = (e: React.PointerEvent) => { start.current = e.clientY; (e.target as Element).setPointerCapture?.(e.pointerId); };
  const move = (e: React.PointerEvent) => {
    if (start.current === null) return;
    const dy = e.clientY - start.current;
    setDrag(dy > 0 ? dy : -Math.sqrt(-dy) * 2);
  };
  const up = () => {
    if (start.current === null) return;
    start.current = null;
    if (drag > 120) onClose();
    setDrag(0);
  };
  // Rendered at the top of the document so a page's transform can't trap it under the tab bar.
  return createPortal(
    <>
      <div className="td-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('td-sheet td-glass', drag !== 0 && 'dragging', className)}
        style={{ ['--drag' as string]: `${drag}px`, transition: drag === 0 ? 'transform .45s var(--spring)' : 'none' }}>
        <div className="grabber" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ touchAction: 'none', padding: '6px 0', boxSizing: 'content-box', backgroundClip: 'content-box' }} />
        <header onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <h2>{title}</h2>
          <div style={{ display: 'flex', gap: 8 }}>{actions ?? <Button label="Close" icon="close" iconOnly size="sm" variant="plain" onClick={onClose} />}</div>
        </header>
        <div className="body">{children}</div>
      </div>
    </>,
    document.body,
  );
}
