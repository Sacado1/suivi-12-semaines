import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Dans la version en ligne, le navigateur refuse toute connexion vers un autre site.
const securite: Plugin = {
  name: 'securite',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta', injectTo: 'head-prepend', attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'",
    },
  }],
}

// base relative : l'app marche aussi dans un sous-dossier.
export default defineConfig({
  base: './',
  plugins: [react(), securite, VitePWA({
    // La nouvelle version s'applique au prochain lancement, sans recharger en pleine séance.
    registerType: 'autoUpdate',
    injectRegister: 'script-defer',
    includeManifestIcons: false,
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'], skipWaiting: true, clientsClaim: true, cleanupOutdatedCaches: true },
    manifest: {
      name: 'Suivi 12 semaines', short_name: 'Suivi', lang: 'fr', description: 'Suivi quotidien sur 12 semaines',
      start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
      background_color: '#fbf1e4', theme_color: '#fbf1e4',
      icons: [
        { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
  })],
})
