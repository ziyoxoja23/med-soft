import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// "demo" rejimi: server kerak emas, baza brauzerda. Natija docs/ papkasiga tushadi (GitHub Pages).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  build: { outDir: mode === 'demo' ? 'docs' : 'dist', emptyOutDir: true },
  server: { proxy: { '/api': 'http://localhost:3000' } },
}))
