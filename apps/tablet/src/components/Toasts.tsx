import { Icon, type IconName } from '@tabdeck/ui';
import { useToasts } from '../lib/toast';
export function Toasts() {
  const items = useToasts((s) => s.items);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => <div key={t.id} className="toast td-glass">{t.icon && <Icon name={t.icon as IconName} size={18} />}{t.text}</div>)}
    </div>
  );
}
