import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.tabdeck.tablet',
  appName: 'TabDeck',
  webDir: 'dist',
  // The app talks to the laptop over plain ws:// on the local network (or the USB loopback), which an https page
  // isn't allowed to do, so the app itself is served as http://localhost.
  server: { androidScheme: 'http' },
  android: { backgroundColor: '#000000' },
};

export default config;
