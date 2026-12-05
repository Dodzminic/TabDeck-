import type { ReactNode } from 'react';

export function Row({ label, hint, children }: { label: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="set-row">
      <div className="set-row-text"><span>{label}</span>{hint && <small>{hint}</small>}</div>
      {children && <div className="set-row-ctl">{children}</div>}
    </div>
  );
}
export function Group({ title, children, footer }: { title?: string; children: ReactNode; footer?: string }) {
  return (
    <section className="set-group">
      {title && <h3>{title}</h3>}
      <div className="set-card td-glass">{children}</div>
      {footer && <p className="set-footer">{footer}</p>}
    </section>
  );
}

