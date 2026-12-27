import assert from 'node:assert/strict'
import { createPublicKey, verify } from 'node:crypto'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApi } from '../core/api.js'
import { seedDemo } from '../core/seed.js'
import { addMinutes, now } from '../core/time.js'
import { auth } from '../server/auth.js'
import { createPush } from '../server/push.js'
import { createSqliteStore } from '../server/sqlite-store.js'

const APPLE = 'https://web.push.apple.com/abc', GOOGLE = 'https://fcm.googleapis.com/fcm/send/xyz', SITE = 'https://klinika.uz'
function setup(t, status = 201) {
  const dir = mkdtempSync(join(tmpdir(), 'turtki-')), store = createSqliteStore(':memory:'), sent = []
  seedDemo(store, auth)
  for (const d of store.all('injections', { status: 'pending' })) store.update('injections', d.id, { dueAt: addMinutes(now(), 600), reminded: 0 })
  const api = createApi({ store, auth }), enter = (login) => api.login(login, 'demo123').token
  const push = createPush({ file: join(dir, 'kalit.json'), api, call: async (url, options) => { sent.push([url, options]); return new Response(null, { status }) } })
  t.after(() => { push.close(); store.close(); rmSync(dir, { recursive: true }) })
  return { dir, store, api, enter, push, sent }
}

test('turtki: ukol vaqtida bir marta boradi, belgilanmasa 5 daqiqadan keyin yana', async (t) => {
  const { store, api, enter, push, sent } = setup(t), nurse = enter('hamshira')
  api.call(nurse, 'push.save', { endpoint: APPLE, origin: SITE })
  await push.run()
  assert.equal(sent.length, 0)
  const dose = store.all('injections', { status: 'pending' })[0]
  store.update('injections', dose.id, { dueAt: now() })
  await push.run(); await push.run()
  assert.equal(sent.length, 1)
  store.update('injections', dose.id, { dueAt: addMinutes(now(), -6) })
  await push.run(); await push.run()
  assert.equal(sent.length, 2)
  api.call(nurse, 'injections.mark', { id: dose.id, status: 'done' })
  store.update('injections', dose.id, { dueAt: addMinutes(now(), -11) })
  await push.run()
  assert.equal(sent.length, 2)
})

test("turtki: ichida bemor ma'lumoti yo'q, imzo ochiq kalitga mos", async (t) => {
  const { dir, store, api, enter, push, sent } = setup(t)
  api.call(enter('hamshira'), 'push.save', { endpoint: APPLE, origin: SITE })
  store.update('injections', store.all('injections', { status: 'pending' })[0].id, { dueAt: now() })
  await push.run()
  const [url, options] = sent[0], [, token, key] = options.headers.Authorization.match(/^vapid t=(.+), k=(.+)$/)
  assert.equal(url, APPLE); assert.equal(options.body, undefined); assert.equal(options.redirect, 'error'); assert.equal(key, push.publicKey)
  const [head, body, mark] = token.split('.'), raw = Buffer.from(key, 'base64url'), claims = JSON.parse(Buffer.from(body, 'base64url'))
  const open = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } })
  assert.ok(verify('sha256', Buffer.from(`${head}.${body}`), { key: open, dsaEncoding: 'ieee-p1363' }, Buffer.from(mark, 'base64url')))
  assert.equal(claims.aud, 'https://web.push.apple.com'); assert.equal(claims.sub, SITE); assert.ok(claims.exp - Date.now() / 1000 < 86400)
  assert.equal(statSync(join(dir, 'kalit.json')).mode & 0o777, 0o600)
  assert.equal(createPush({ file: join(dir, 'kalit.json'), api }).publicKey, push.publicKey)
})

test('turtki: yangi xabar faqat egasiga, eskilari yuborilmaydi', async (t) => {
  const { api, enter, push, sent } = setup(t), doctor = enter('doktor')
  api.call(enter('hamshira'), 'push.save', { endpoint: APPLE, origin: SITE }); api.call(doctor, 'push.save', { endpoint: GOOGLE, origin: SITE })
  await push.run()
  const me = api.call(enter('hamshira'), 'auth.me')
  api.call(doctor, 'tasks.add', { title: "Bosimini o'lchash", userId: me.id, date: now().slice(0, 10) })
  await push.run(); await push.run()
  assert.deepEqual(sent.map(([url]) => url), [APPLE])
})

test("turtki: o'chirilgan ilova unutiladi, telefon oxirgi kirgan xodimniki", async (t) => {
  const { store, api, enter, push } = setup(t, 410), nurse = enter('hamshira'), doctor = enter('doktor')
  api.call(doctor, 'push.save', { endpoint: APPLE, origin: SITE }); api.call(nurse, 'push.save', { endpoint: APPLE, origin: SITE })
  assert.equal(store.count('pushes'), 1)
  api.call(doctor, 'push.remove', { endpoint: APPLE })
  assert.equal(store.count('pushes'), 1)
  store.update('injections', store.all('injections', { status: 'pending' })[0].id, { dueAt: now() })
  await push.run()
  assert.equal(store.count('pushes'), 0)
})

test('turtki: begona manzilga so\'rov yuborilmaydi, zaxiraga tushmaydi', (t) => {
  const { api, enter } = setup(t), nurse = enter('hamshira')
  for (const endpoint of ['http://web.push.apple.com/a', 'https://127.0.0.1/a', 'https://evil.uz/a', 'https://fcm.googleapis.com.evil.uz/a', 'https://fcm.googleapis.com:8443/a', '', null]) assert.throws(() => api.call(nurse, 'push.save', { endpoint, origin: SITE }))
  assert.throws(() => api.call(enter('ceo'), 'push.save', { endpoint: APPLE, origin: SITE }))
  api.call(nurse, 'push.save', { endpoint: APPLE, origin: SITE })
  const admin = enter('admin')
  assert.equal(api.call(admin, 'admin.backup').tables.pushes, undefined)
  assert.ok(!JSON.stringify(api.call(admin, 'admin.rows', { table: 'pushes' })).includes('apple'))
})
