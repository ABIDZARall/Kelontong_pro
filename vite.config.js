import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Kelontong Pro POS',
        short_name: 'KelontongPro',
        description: 'Aplikasi Kasir Toko Kelontong Offline-First',
        theme_color: '#2563eb',
        icons: [
          {
            src: 'pwa-192x192.png', // Pastikan file icon ini ada di folder /public
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ]
})
