import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import WebSocket from 'ws'
import { createApi } from '../core/api.js'
import { createMemoryStore } from '../core/memory-store.js'
import { seedDemo } from '../core/seed.js'
import { createApp, readCookie } from '../server/app.js'
import { auth } from '../server/auth.js'
import { createLive } from '../server/live.js'

test("jonli aloqa: o'zgarish hamma ekranga boradi, begona ulana olmaydi", async (t) => {
  const store = createMemoryStore()
  const live = createLive({ allowed: (cookie) => api.allowed(readCookie({ headers: { cookie } })), beat: 80, wait: 10 })
  const api = createApi({ store, auth, changed: live.changed })
  seedDemo(store, auth)
  const server = createApp({ api, distDir: '/yoq', filesDir: '/tmp', live }).listen(0)
  live.attach(server)
  await once(server, 'listening')
  t.after(() => { live.close(); server.close(); server.closeAllConnections() })
  const base = `127.0.0.1:${server.address().port}`, token = (login) => api.login(login, 'demo123').token
  const open = (cookie, origin = `http://${base}`, path = '/api/live') => new WebSocket(`ws://${base}${path}`, { headers: { Cookie: `med_session=${cookie}` }, origin })
  const refused = async (ws) => (await once(ws, 'unexpected-response'))[1].statusCode
  const nurse = token('hamshira'), kassa = token('kassa')
  assert.equal(await refused(open('soxta')), 401)
  assert.equal(await refused(open(nurse, 'http://boshqa.uz')), 403)
  assert.equal(await refused(open(nurse, undefined, '/boshqa')), 404)

  const one = open(nurse), two = open(kassa), got = []
  one.on('message', (m) => got.push(String(m)))
  await Promise.all([once(one, 'open'), once(two, 'open')])
  api.call(nurse, 'patients.list') // o'qish hech kimni bezovta qilmaydi
  await new Promise((done) => setTimeout(done, 60))
  assert.deepEqual(got, [])
  const heard = Promise.all([once(one, 'message'), once(two, 'message')])
  const reception = token('reception')
  api.call(reception, 'patients.create', { name: 'Yangi Bemor', phone: '1', gender: 'male' })
  api.call(reception, 'patients.create', { name: 'Ikkinchi Bemor', phone: '2', gender: 'male' })
  assert.deepEqual((await heard).map(([m]) => String(m)), ['change', 'change']) // bemor ma'lumoti yuborilmaydi
  assert.equal(got.length, 1)
  // Mobil ilova: javob o'zgarishgacha kutib turadi
  const wait = async (cookie, since) => { const r = await fetch(`http://${base}/api/live.wait`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: `med_session=${cookie}` }, body: JSON.stringify({ since }) }); return [r.status, (await r.json()).data?.version] }
  assert.equal((await wait('soxta', 0))[0], 401)
  const [, version] = await wait(kassa, 0)
  let early = true
  const next = wait(kassa, version).then((r) => { assert.equal(early, false); return r })
  await new Promise((done) => setTimeout(done, 60))
  early = false
  api.call(reception, 'patients.create', { name: 'Uchinchi Bemor', phone: '3', gender: 'male' })
  assert.deepEqual(await next, [200, version + 1])
  const closed = once(one, 'close')
  api.logout(nurse)
  await closed
  assert.equal(two.readyState, WebSocket.OPEN)
})
