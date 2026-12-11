import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

// Noesis client engine — Vite + React (TS strict), installable PWA, offline-first.
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    VitePWA({
      // A new version waits for the player to tap "Update" (src/lib/pwa.ts), so nobody is
      // reloaded in the middle of a game.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Noesis — Daily Cognitive Battery',
        short_name: 'Noesis',
        description:
          'A daily 3–5 minute cognitive game built on psychometric research. Same puzzles for everyone, every day.',
        lang: 'pt-BR',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait',
        theme_color: '#121316',
        background_color: '#121316',
        categories: ['games', 'education', 'health'],
        launch_handler: { client_mode: ['navigate-existing', 'auto'] },
        prefer_related_applications: false,
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        shortcuts: [
          {
            name: 'Bateria de hoje',
            short_name: 'Hoje',
            url: '/play',
            icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Arena',
            url: '/arena',
            icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Mente',
            url: '/mind',
            icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        screenshots: [
          {
            src: 'pwa-screen-home.webp',
            sizes: '1080x1920',
            type: 'image/webp',
            form_factor: 'narrow',
            label: 'Bateria do dia',
          },
          {
            src: 'pwa-screen-arena.webp',
            sizes: '1080x1920',
            type: 'image/webp',
            form_factor: 'narrow',
            label: 'Arena com quatro dificuldades',
          },
          {
            src: 'pwa-screen-sudoku.webp',
            sizes: '1080x1920',
            type: 'image/webp',
            form_factor: 'narrow',
            label: 'Sudoku com caneta e lápis',
          },
          {
            src: 'pwa-screen-wide-home.webp',
            sizes: '1920x1200',
            type: 'image/webp',
            form_factor: 'wide',
            label: 'Bateria do dia',
          },
          {
            src: 'pwa-screen-wide-arena.webp',
            sizes: '1920x1200',
            type: 'image/webp',
            form_factor: 'wide',
            label: 'Arena',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Install-dialog pictures are only for the store-like dialog, not for offline use.
        globIgnores: ['**/pwa-screen-*', '**/*.map'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { port: 5173 },
  build: { target: 'es2022', sourcemap: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
