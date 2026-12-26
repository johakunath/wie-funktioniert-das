import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Relative base, so the same build works on GitHub Pages (/wie-funktioniert-das/) and locally.
export default defineConfig({
  base: './',
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'favicon.ico'],
      manifest: {
        name: 'Wie funktioniert das?',
        short_name: 'Wie geht das?',
        description: 'Echte Dinge aufmachen und sehen, wie sie funktionieren.',
        lang: 'de',
        start_url: '.',
        scope: '.',
        display: 'fullscreen',
        orientation: 'any',
        background_color: '#DCE1E2',
        theme_color: '#DCE1E2',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,webmanifest}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
    }),
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { testTimeout: 15_000, include: ['tests/*.test.ts'] },
});
