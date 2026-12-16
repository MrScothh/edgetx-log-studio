import { defineConfig } from 'vitest/config';
import type { PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Modes:
//   (default)  -> dist/         used by the Tauri desktop build
//   web        -> dist-web/     installable offline PWA (service worker precaches everything)
//   single     -> dist-single/  one self-contained HTML file that works from file:// without any server
export default defineConfig(({ mode }) => {
  const plugins: PluginOption[] = [react()];
  if (mode === 'web') {
    plugins.push(VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // new versions activate right away (used from the next reload) instead of waiting for every tab to close
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'], maximumFileSizeToCacheInBytes: 20 * 1024 * 1024, skipWaiting: true, clientsClaim: true },
      manifest: {
        name: 'EdgeTX Log Studio', short_name: 'EdgeTX Logs', description: 'Offline viewer for EdgeTX radio telemetry logs',
        theme_color: '#0f6cbd', background_color: '#fafafa', display: 'standalone',
        icons: [{ src: 'icon-256.png', sizes: '256x256', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
        file_handlers: [{ action: './', accept: { 'text/csv': ['.csv'] } }],
      },
    }));
  }
  if (mode === 'single') plugins.push(viteSingleFile({ removeViteModuleLoader: true }));
  return {
    base: './',
    plugins,
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_TARGET__: JSON.stringify(mode === 'web' ? 'pwa' : mode === 'single' ? 'single' : 'desktop'),
    },
    server: { port: 5174, strictPort: true },
    build: {
      outDir: mode === 'web' ? 'dist-web' : mode === 'single' ? 'dist-single' : 'dist',
      emptyOutDir: true,
      chunkSizeWarningLimit: 2000,
      assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    },
    test: { include: ['tests/**/*.test.ts'] },
  };
});
