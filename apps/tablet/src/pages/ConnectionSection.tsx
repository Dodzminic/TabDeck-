import { Toggle } from '@tabdeck/ui';
import { useLive } from '../state/live';
import { useSettings } from '../state/settings';
import { startDemo, stop } from '../lib/session';
import { Group, Row } from '../components/SettingsUI';

export function ConnectionSection() {
  const s = useSettings();
  const live = useLive();
  return (
    <Group title="Laptop">
      <Row label="Status" hint={live.status === 'connected' ? `Connected${live.pcName ? ` to ${live.pcName}` : ''}` : live.status} />
      <Row label="Demo mode" hint="Shows sample data without a laptop">
        <Toggle label="Demo mode" checked={s.demo} onChange={(v) => { s.set({ demo: v }); if (v) startDemo(); else { stop(); live.reset(); } }} />
      </Row>
    </Group>
  );
}
