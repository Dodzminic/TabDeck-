import { Icon } from '@tabdeck/ui';
import { Ring } from '../components/Ring';
import { useBattery } from '../lib/battery';
import type { WidgetProps } from './types';

export function BatteryWidget({ size }: WidgetProps) {
  const b = useBattery();
  const color = !b ? '#8e8e93' : b.charging ? '#30d158' : b.level <= 20 ? '#ff453a' : '#30d158';
  return (
    <div className={`w-battery ${size}`}>
      <div className="w-head"><span className="w-title">Tablet</span>{b?.charging && <span className="chip live"><Icon name="bolt" size={12} /> Charging</span>}</div>
      <div className="battery-body">
        <Ring value={b?.level ?? null} label="Tablet battery" color={color} size={size === 'S' ? 92 : 110} stroke={10} />
      </div>
    </div>
  );
}
