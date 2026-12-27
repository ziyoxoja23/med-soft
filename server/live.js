// Jonli yangilanish (WebSocket, /api/live). Kimdir biror narsani o'zgartirsa, ochiq turgan hamma ekranga faqat "yangilandi"
// degan belgi boradi. Ma'lumotning o'zi yuborilmaydi: har kim o'z huquqi bo'yicha odatdagi so'rov bilan qayta o'qiydi.
import { WebSocketServer } from 'ws'

const PATH = '/api/live'
const sameSite = (req) => {
  const host = (process.env.TRUST_PROXY && req.headers['x-forwarded-host']) || req.headers.host
  try { return new URL(req.headers.origin).host === host } catch { return false }
}

export function createLive({ allowed, beat = 30e3, wait = 120 }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  let timer = null, version = Date.now()
  const waiting = new Set()
  const heart = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive || !allowed(ws.cookie)) { ws.terminate(); continue }
      ws.alive = false
      ws.ping()
    }
  }, beat)
  heart.unref()
  return {
    attach(server) {
      server.on('upgrade', (req, socket, head) => {
        const no = (status) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`)
        socket.on('error', () => {})
        if (req.url.split('?')[0] !== PATH) return no('404 Not Found')
        if (!sameSite(req)) return no('403 Forbidden') // boshqa sayt xodimning seansi bilan ulana olmaydi
        if (!allowed(req.headers.cookie)) return no('401 Unauthorized')
        wss.handleUpgrade(req, socket, head, (ws) => {
          Object.assign(ws, { alive: true, cookie: req.headers.cookie })
          ws.on('pong', () => { ws.alive = true })
          ws.on('error', () => {})
        })
      })
    },
    // Ketma-ket o'zgarishlar bitta xabarga yig'iladi.
    changed() {
      timer ??= setTimeout(() => {
        timer = null
        version++
        for (const done of [...waiting]) done()
        for (const ws of wss.clients) if (ws.readyState === ws.OPEN) ws.send('change')
      }, wait)
    },
    // Mobil ilova yopiq turganda ham bilib tursin: javob biror narsa o'zgarganda yoki `ms` o'tganda qaytadi.
    wait(since, res, ms = 50e3) {
      const done = () => { clearTimeout(limit); waiting.delete(done); if (!res.writableEnded && !res.destroyed) res.json({ data: { version } }) }
      const limit = setTimeout(done, ms)
      if (Number(since) !== version) return done()
      waiting.add(done)
      res.on('close', () => { clearTimeout(limit); waiting.delete(done) })
    },
    count: () => wss.clients.size + waiting.size,
    close() { clearInterval(heart); clearTimeout(timer); for (const done of [...waiting]) done(); for (const ws of wss.clients) ws.terminate() },
  }
}
