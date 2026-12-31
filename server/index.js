import { randomBytes } from 'node:crypto'
import { statSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { dirname, resolve } from 'node:path'
import { HELLO, createApi } from '../core/api.js'
import { seedBase, seedDemo } from '../core/seed.js'
import { createLive } from './live.js'
import { createApp, readCookie } from './app.js'
import { dhpHost } from './dhp.js'
import { auth } from './auth.js'
import { createSqliteStore } from './sqlite-store.js'
import { createVoice } from './voice.js'
import { createPush } from './push.js'
import { createBackup } from './backup.js'

const root = resolve(import.meta.dirname, '..')
const dbFile = resolve(root, process.env.DB_FILE ?? 'data/med-soft.db')
const port = Number(process.env.PORT ?? 3000)
const store = createSqliteStore(dbFile)
const voice = createVoice({ dir: resolve(dirname(dbFile), 'voice') })
const filesDir = resolve(dirname(dbFile), 'files')
const backup = createBackup({ store, filesDir, dir: resolve(process.env.BACKUP_DIR || resolve(dirname(dbFile), 'backup')) })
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

// Klinika kompyuterida (Windows): xodimlar kiradigan manzil. Router uni o'zgartirsa, yangisi admin panelida ko'rinadi.
const addresses = () => (process.platform !== 'win32' ? undefined : Object.values(networkInterfaces()).flat()
  .filter((x) => x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.')).map((x) => `http://${x.address}${port === 80 ? '' : `:${port}`}`))

const live = createLive({ allowed: (cookie) => api.allowed(readCookie({ headers: { cookie } })) })
const api = createApi({
  store, auth, changed: () => { live.changed(); push.soon() },
  info: () => ({
    mode: 'server', addresses: addresses(), screens: live.count(), dhp: dhpHost, voice: voice.status(), backup: backup.status(), node: process.version, uptime: Math.round((Date.now() - startedAt) / 1000),
    memoryMb: Math.round(process.memoryUsage().rss / 1048576), dbKb: Math.round(statSync(dbFile).size / 1024),
  }),
})
const push = createPush({ file: resolve(dirname(dbFile), 'push-key.json'), api })
// Ovozlar bittalab tayyorlanadi, shunda jiringlash paytida kutib qolinmaydi.
let preparing = false
async function prepareVoices() {
  if (preparing || !voice.status().ready) return
  preparing = true
  try {
    await voice.clip(HELLO.uz, 'uz')
    for (const name of api.soonNames()) await voice.clip(name, 'uz')
  } catch (error) { console.error(error) } finally { preparing = false }
}
const timer = setInterval(() => { try { api.tick() } catch (error) { console.error(error) } push.run(); prepareVoices(); backup.run() }, 20e3)
const server = createApp({ api, distDir: resolve(root, 'dist'), filesDir, voice, live, push }).listen(port, () => console.log(`med-soft: http://localhost:${port}`))
live.attach(server)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { clearInterval(timer); push.close(); live.close(); server.close(() => { store.close(); process.exit(0) }); server.closeIdleConnections() })
}
