import { randomBytes } from 'node:crypto'
import { statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createApi } from '../core/api.js'
import { seedBase, seedDemo } from '../core/seed.js'
import { createApp } from './app.js'
import { dhpHost } from './dhp.js'
import { auth } from './auth.js'
import { createSqliteStore } from './sqlite-store.js'

const root = resolve(import.meta.dirname, '..')
const dbFile = resolve(root, process.env.DB_FILE ?? 'data/med-soft.db')
const port = Number(process.env.PORT ?? 3000)
const store = createSqliteStore(dbFile)
const startedAt = Date.now()

if (!store.count('users')) {
  if (process.env.DEMO === '1') {
    seedDemo(store, auth)
    console.log("Demo ma'lumotlar yozildi. Barcha parollar: demo123")
  } else {
    const password = process.env.ADMIN_PASSWORD || randomBytes(9).toString('base64url')
    seedBase(store, auth, password)
    console.log(process.env.ADMIN_PASSWORD ? 'Admin yaratildi. Login: admin' : `Admin yaratildi. Login: admin, parol: ${password} (kirgach almashtiring)`)
  }
}

const api = createApi({
  store, auth,
  info: () => ({
    mode: 'server', dhp: dhpHost, node: process.version, uptime: Math.round((Date.now() - startedAt) / 1000),
    memoryMb: Math.round(process.memoryUsage().rss / 1048576), dbKb: Math.round(statSync(dbFile).size / 1024),
  }),
})
const timer = setInterval(() => { try { api.tick() } catch (error) { console.error(error) } }, 20e3)
const server = createApp({ api, distDir: resolve(root, 'dist'), filesDir: resolve(dirname(dbFile), 'files') }).listen(port, () => console.log(`med-soft: http://localhost:${port}`))

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { clearInterval(timer); server.close(() => { store.close(); process.exit(0) }); server.closeIdleConnections() })
}
