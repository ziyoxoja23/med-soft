import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { HELLO, createApi } from '../core/api.js'
import { seedDemo } from '../core/seed.js'
import { createApp } from '../server/app.js'
import { auth } from '../server/auth.js'
import { createSqliteStore } from '../server/sqlite-store.js'
import { createVoice } from '../server/voice.js'

const reply = (status, body) => new Response(body, { status })
const sound = Buffer.alloc(2000, 7)

test('ovoz: har bir matn bir marta tayyorlanadi, kalit faqat so\'rov sarlavhasida', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ovoz-')), sent = []
  t.after(() => rmSync(dir, { recursive: true }))
  const voice = createVoice({ dir, key: 'maxfiy', voice: 'V1', call: async (url, options) => { sent.push([url, options]); return reply(200, sound) } })
  const [one, two] = await Promise.all([voice.clip('Anvar Qodirov', 'uz'), voice.clip('Anvar Qodirov', 'uz')])
  assert.equal(one, two)
  assert.deepEqual(readFileSync(one), sound)
  await voice.clip('Anvar Qodirov', 'uz')
  assert.equal(sent.length, 1)
  assert.match(sent[0][0], /\/v1\/text-to-speech\/V1\?/)
  assert.equal(sent[0][1].headers['xi-api-key'], 'maxfiy')
  assert.deepEqual(JSON.parse(sent[0][1].body), { text: 'Anvar Qodirov', model_id: 'eleven_v4', language_code: 'uz' })
  assert.equal(readdirSync(dir).length, 1)
})

test('ovoz: kalit yo\'q yoki xizmat rad etsa null, qayta-qayta so\'ralmaydi', async () => {
  let calls = 0
  assert.equal(await createVoice({ dir: '/yoq', key: '', call: () => calls++ }).clip('A', 'uz'), null)
  assert.equal(calls, 0)
  const voice = createVoice({ dir: '/yoq', key: 'k', call: async () => { calls++; return reply(402, JSON.stringify({ detail: { message: 'pullik reja kerak' } })) } })
  assert.equal(await voice.clip('A', 'uz'), null)
  assert.equal(await voice.clip('B', 'uz'), null)
  assert.equal(calls, 2) // asosiy va zaxira ovoz, keyin tanaffus
  assert.match(voice.status().error, /402: pullik reja kerak/)
})

test('ovoz: bepul tarifda zaxira ovoz o\'qiydi', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ovoz-')), used = []
  t.after(() => rmSync(dir, { recursive: true }))
  const voice = createVoice({ dir, key: 'k', voice: 'V1', call: async (url) => { const who = url.match(/speech\/(\w+)/)[1]; used.push(who); return who === 'V1' ? reply(402, '{}') : reply(200, sound) } })
  assert.deepEqual(readFileSync(await voice.clip('A', 'uz')), sound)
  assert.ok(await voice.clip('A', 'uz')); assert.ok(await voice.clip('B', 'uz'))
  assert.deepEqual(used, ['V1', 'EXAVITQu4vr4xnSDxMaL', 'EXAVITQu4vr4xnSDxMaL'])
  assert.deepEqual(voice.status(), { ready: true, error: '', spare: true })
})

test('ovoz: faqat hamshira va faqat bazadagi ism', async (t) => {
  const store = createSqliteStore(':memory:'), said = [], dir = mkdtempSync(join(tmpdir(), 'ovoz-'))
  seedDemo(store, auth)
  const api = createApi({ store, auth })
  const voice = createVoice({ dir, key: 'k', call: async (url, { body }) => { said.push(JSON.parse(body).text); return reply(200, sound) } })
  const server = createApp({ api, distDir: '/yoq', filesDir: dir, voice }).listen(0)
  t.after(() => { server.close(); server.closeAllConnections(); rmSync(dir, { recursive: true }) })
  const ask = (login, body) => fetch(`http://127.0.0.1:${server.address().port}/api/voice.clip`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: login ? `med_session=${api.login(login, 'demo123').token}` : '' }, body: JSON.stringify(body) })
  const good = await ask('hamshira', { patientId: 1, text: 'boshqa matn' })
  assert.equal(good.status, 200)
  assert.match(good.headers.get('content-type'), /audio\/mpeg/)
  assert.equal((await good.arrayBuffer()).byteLength, 2000)
  await (await ask('hamshira', { hello: 'uz' })).arrayBuffer()
  assert.deepEqual(said, [store.get('patients', 1).name, HELLO.uz])
  assert.deepEqual([(await ask('kassa', { patientId: 1 })).status, (await ask('', { patientId: 1 })).status, (await ask('hamshira', { hello: 'constructor' })).status], [403, 401, 400])
  assert.ok(api.soonNames().every((name) => typeof name === 'string'))
})
