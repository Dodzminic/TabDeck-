import { useState } from 'react';
import { Button, Icon, Toggle } from '@tabdeck/ui';
import { useShallow } from 'zustand/react/shallow';
import { useLive } from '../state/live';
import { useSettings } from '../state/settings';
import { connectNow, connectTo, forgetLaptop, startDemo, startReal, stop } from '../lib/session';
import { isDemoBuild } from '../lib/session';
import { Group, Row } from '../components/SettingsUI';

const STATUS: Record<string, string> = {
  connected: 'Connected', connecting: 'Looking for your laptop…', reconnecting: 'Reconnecting…', offline: 'Not connected', pairing: 'Waiting for the pairing code',
};

export function ConnectionSection() {
  const s = useSettings();
  const live = useLive(useShallow((x) => ({ status: x.status, via: x.via, pcName: x.pcName, reset: x.reset })));
  const [ip, setIp] = useState('');
  const demo = s.demo || isDemoBuild();
  const ipOk = /^(\d{1,3}\.){3}\d{1,3}$|^[a-z0-9.-]+\.local$/i.test(ip.trim());
  return (
    <>
      <Group footer="Plug in with USB (USB debugging on) or stay on the same Wi-Fi. TabDeck tries USB first, then the last laptop, then searches your Wi-Fi.">
        <div className="conn-hero">
          <span className={`conn-orb ${live.status === 'connected' ? 'ok' : live.status === 'offline' ? 'off' : 'wait'}`}><Icon name={live.via === 'usb' ? 'usb' : live.via === 'wifi' ? 'wifi' : 'laptop'} size={30} /></span>
          <div className="conn-text">
            <b>{live.status === 'connected' ? live.pcName ?? s.pcName ?? 'Your laptop' : STATUS[live.status]}</b>
            <span className="w-sub">{live.status === 'connected' ? (live.via === 'demo' ? 'Demo data' : `Connected over ${live.via === 'usb' ? 'USB' : 'Wi-Fi'}`) : s.pcName ? `Last used: ${s.pcName}` : 'No laptop paired yet'}</span>
          </div>
          {!demo && <Button label={live.status === 'connected' ? 'Reconnect' : 'Connect'} variant="solid" icon="refresh" onClick={() => connectNow()} />}
        </div>
      </Group>
      {!demo && (
        <Group title="Connect by address" footer="If your laptop isn’t found, type the address shown in TabDeck on the laptop.">
          <div className="set-pad city-search">
            <input className="ke-input" placeholder="192.168.1.20" inputMode="decimal" value={ip} onChange={(e) => setIp(e.target.value)} aria-label="Laptop address" />
            <Button label="Connect" size="sm" variant="plain" disabled={!ipOk} onClick={() => connectTo(ip)} />
          </div>
        </Group>
      )}
      <Group>
        {!demo && s.token && <Row label="Forget this laptop" hint="You’ll need a new pairing code to connect again"><Button label="Forget" size="sm" variant="plain" onClick={() => forgetLaptop()} /></Row>}
        <Row label="Demo mode" hint="Sample data, no laptop needed">
          <Toggle label="Demo mode" checked={demo} onChange={(v) => { if (isDemoBuild()) return; s.set({ demo: v }); if (v) startDemo(); else { stop(); live.reset(); startReal(); } }} />
        </Row>
      </Group>
    </>
  );
}
