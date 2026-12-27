import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// "demo" rejimi: server kerak emas, baza brauzerda. Natija docs/ papkasiga tushadi (GitHub Pages).
export default defineConfig(({ mode }) => ({
  base: './',
  // Yozuvlarni tarjima qiladigan JSX qatlami: src/i18n
  plugins: [react({ jsxImportSource: 'med-i18n' })],
  resolve: { alias: { 'med-i18n': fileURLToPath(new URL('./src/i18n', import.meta.url)) } },
  build: { outDir: mode === 'demo' ? 'docs' : 'dist', emptyOutDir: true, rollupOptions: { input: ['index.html', 'ilova.html'] } },
  server: { proxy: { '/api': { target: 'http://localhost:3000', ws: true } } },
}))
