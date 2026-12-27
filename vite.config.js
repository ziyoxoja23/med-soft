import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Internet yo'qligida ham ochilishi uchun public/sw.js shu ro'yxatdagi sahifa fayllarini telefonga oldindan saqlaydi.
const offlineList = {
  name: 'ilova-files', apply: 'build',
  generateBundle(_, bundle) { this.emitFile({ type: 'asset', fileName: 'ilova-files.json', source: JSON.stringify(Object.keys(bundle).filter((name) => /^assets\/.+\.(js|css)$/.test(name))) }) },
}

// "demo" rejimi: server kerak emas, baza brauzerda. Natija docs/ papkasiga tushadi (GitHub Pages).
export default defineConfig(({ mode }) => ({
  base: './',
  // Yozuvlarni tarjima qiladigan JSX qatlami: src/i18n
  plugins: [react({ jsxImportSource: 'med-i18n' }), offlineList],
  resolve: { alias: { 'med-i18n': fileURLToPath(new URL('./src/i18n', import.meta.url)) } },
  build: { outDir: mode === 'demo' ? 'docs' : 'dist', emptyOutDir: true, rollupOptions: { input: ['index.html', 'ilova.html'] } },
  server: { proxy: { '/api': { target: 'http://localhost:3000', ws: true } } },
}))
