import { dhpReady, sendBundle } from './dhp.js'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'

const COOKIE = 'med_session'
const readCookie = (req) => (req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)

// 15 daqiqada 10 tadan ortiq noto'g'ri urinish bo'lsa, kirish vaqtincha to'xtatiladi.
function createThrottle(limit = 10, windowMs = 15 * 60e3) {
  const hits = new Map()
  return {
    blocked(key) {
      const h = hits.get(key)
      if (h && h.until < Date.now()) hits.delete(key)
      return (hits.get(key)?.count ?? 0) >= limit
    },
    miss(key) {
      if (hits.size > 5000) for (const [k, h] of hits) if (h.until < Date.now()) hits.delete(k)
      const h = hits.get(key) ?? { count: 0, until: Date.now() + windowMs }
      h.count++
      hits.set(key, h)
    },
    clear: (key) => hits.delete(key),
  }
}

export function createApp({ api, distDir }) {
  const app = express()
  const throttle = createThrottle()
  app.disable('x-powered-by')
  app.set('trust proxy', process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : false)
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'",
    })
    next()
  })
  app.get('/api/health', (req, res) => res.json({ ok: true }))
  // Faqat JSON qabul qilinadi: SameSite cookie bilan birga bu boshqa saytdan yuborilgan so'rovlarni to'sadi.
  app.use('/api', (req, res, next) => {
    if (req.method !== 'POST' || !req.is('application/json')) return res.status(415).json({ error: "So'rov noto'g'ri" })
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use('/api/admin.restore', express.json({ limit: '100mb' }))
  app.use('/api', express.json({ limit: '256kb' }))

  app.post('/api/login', (req, res) => {
    const key = `${req.ip}|${String(req.body?.login ?? '').toLowerCase().slice(0, 40)}`
    if (throttle.blocked(key)) return res.status(429).json({ error: "Juda ko'p urinish. 15 daqiqadan keyin qayta kiring" })
    try {
      const { token, user } = api.login(req.body?.login, req.body?.password)
      throttle.clear(key)
      res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: req.secure, maxAge: 7 * 864e5, path: '/' })
      res.json({ data: user })
    } catch (error) {
      if (error.status === 401) throttle.miss(key)
      throw error
    }
  })
  app.post('/api/logout', (req, res) => {
    api.logout(readCookie(req))
    res.clearCookie(COOKIE, { path: '/' })
    res.json({ data: null })
  })
  app.post('/api/dhp.send', async (req, res) => {
    const bundle = api.call(readCookie(req), 'dhp.bundle', { id: req.body?.id })
    if (!dhpReady) return res.status(400).json({ error: 'DMED ulanishi hali sozlanmagan' })
    let place
    try { place = await sendBundle(bundle) } catch (error) {
      api.synced(req.body.id, false, error.message)
      return res.status(502).json({ error: error.message })
    }
    api.synced(req.body.id, true, place)
    res.json({ data: { place } })
  })
  app.post('/api/:action', (req, res) => {
    res.json({ data: api.call(readCookie(req), req.params.action, req.body) ?? null })
  })

  if (existsSync(distDir)) {
    app.use(express.static(distDir))
    app.get('/{*path}', (req, res) => res.sendFile(join(distDir, 'index.html')))
  }
  app.use((error, req, res, next) => {
    const status = error.status ?? 500
    if (status >= 500) console.error(error)
    res.status(status).json({ error: status >= 500 ? 'Serverda xatolik yuz berdi' : error.message, code: error.code })
  })
  return app
}
