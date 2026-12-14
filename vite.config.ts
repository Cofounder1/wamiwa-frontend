import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Sentry release: the commit Render is building, unless VITE_SENTRY_RELEASE is set.
  define: { 'import.meta.env.VITE_SENTRY_RELEASE': JSON.stringify(process.env.VITE_SENTRY_RELEASE || process.env.RENDER_GIT_COMMIT || '') },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
})
