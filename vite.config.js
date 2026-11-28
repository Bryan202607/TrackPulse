import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
// Version automatique : <majeur>.<mineur> de package.json + nombre de commits. Chaque envoi sur GitHub = nouvelle version.
function appVersion() {
  const [major, minor] = pkg.version.split('.')
  try { return `${major}.${minor}.${execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()}` }
  catch { return `${major}.${minor}.0-dev` }
}

export default defineConfig(({ mode }) => ({
  // Sur GitHub Pages le site vit dans /TrackPulse/ (valeur fournie par .github/workflows/deploy.yml).
  base: process.env.VITE_BASE || '/',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10))
  },
  plugins: [
    react(),
    VitePWA({
      disable: mode === 'electron', // pas de service worker dans l'appli de bureau
      registerType: 'autoUpdate',
      manifest: {
        name: 'TrackPulse',
        short_name: 'TrackPulse',
        theme_color: '#0f4c5c',
        background_color: '#f6f8f8',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      }
    })
  ]
}))
