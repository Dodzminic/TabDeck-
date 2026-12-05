import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:4174',
    actionTimeout: 8000,
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: { command: 'pnpm build && pnpm exec vite preview --port 4174 --strictPort', port: 4174, reuseExistingServer: true, timeout: 120_000 },
});
