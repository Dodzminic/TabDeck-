import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The tray window's UI. Tauri loads the build from ../dist.
export default defineConfig({
  root: 'ui',
  base: './',
  plugins: [react()],
  clearScreen: false,
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0 },
});
