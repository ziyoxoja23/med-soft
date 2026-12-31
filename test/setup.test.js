import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApi } from '../core/api.js'
import { seedBase } from '../core/seed.js'
import { today } from '../core/time.js'
import { auth } from '../server/auth.js'
import { createBackup } from '../server/backup.js'
import { createSqliteStore } from '../server/sqlite-store.js'

test("yangi klinika: namuna bemor, xodim va narx yo'q, sozlash qadamlari bajarilgach yo'qoladi", (t) => {
  const store = createSqliteStore(':memory:'); t.after(() => store.close())
  seedBase(store, auth, 'birinchi-parol')
  const api = createApi({ store, auth }), admin = api.login('admin', 'birinchi-parol').token, call = (action, params) => api.call(admin, action, params)
  assert.throws(() => api.login('admin', 'demo123'))
  assert.equal(store.count('users'), 1); assert.equal(store.count('patients'), 0)
  assert.ok(store.all('services').every((s) => !s.active && s.price === 0))
  assert.deepEqual(call('setup.steps'), { clinic: false, rooms: false, staff: false, services: false })
  call('settings.save', { clinicName: 'Shifo', phone: '+998 71 000 00 00', address: '' })
  call('rooms.save', { name: '1', kind: 'doctor' })
  call('users.create', { name: 'Ali Valiyev', login: 'ali', password: 'parol-1', role: 'doctor', specialty: 'Terapevt', room: '1-xona', price: 100000 })
  call('users.create', { name: 'Nodira Karimova', login: 'nodira', password: 'parol-2', role: 'nurse' })
  assert.deepEqual(call('setup.steps'), { clinic: true, rooms: true, staff: true, services: false })
  const service = store.all('services')[0]
  call('services.save', { ...service, price: 20000, active: true })
  assert.equal(call('setup.steps'), null)
  assert.throws(() => api.call(api.login('nodira', 'parol-2').token, 'setup.steps'))
})

test("zaxira nusxa: kuniga bir marta, hujjatlar bilan, 14 kundan eskisi o'chadi", (t) => {
  const root = mkdtempSync(join(tmpdir(), 'zaxira-')), store = createSqliteStore(join(root, 'a.db')), dir = join(root, 'nusxa'), filesDir = join(root, 'files')
  t.after(() => { store.close(); rmSync(root, { recursive: true }) })
  seedBase(store, auth, 'birinchi-parol')
  mkdirSync(filesDir); writeFileSync(join(filesDir, 'rentgen'), 'rasm')
  mkdirSync(dir); for (let d = 1; d <= 16; d++) writeFileSync(join(dir, `med-soft-2020-01-${String(d).padStart(2, '0')}.db`), '')
  writeFileSync(join(dir, 'boshqa.txt'), '')
  const backup = createBackup({ store, filesDir, dir })
  backup.run()
  const made = join(dir, `med-soft-${today()}.db`), names = readdirSync(dir).filter((x) => x.endsWith('.db'))
  assert.equal(names.length, 14); assert.ok(names.includes(`med-soft-${today()}.db`)); assert.ok(readdirSync(dir).includes('boshqa.txt'))
  assert.deepEqual(readdirSync(join(dir, 'files')), ['rentgen'])
  assert.equal(backup.status().error, null); assert.ok(backup.status().last.startsWith(today()))
  store.insert('settings', { key: 'keyin', value: '1' }); backup.run()
  const copy = createSqliteStore(made); t.after(() => copy.close())
  assert.equal(copy.count('users'), 1); assert.equal(copy.all('settings', { key: 'keyin' }).length, 0)
})

test("zaxira nusxa: joy bo'lmasa xato ko'rinadi, dastur to'xtamaydi", (t) => {
  const root = mkdtempSync(join(tmpdir(), 'zaxira-')), store = createSqliteStore(':memory:')
  t.after(() => { store.close(); rmSync(root, { recursive: true }) }); t.mock.method(console, 'error', () => {})
  writeFileSync(join(root, 'fayl'), '')
  const backup = createBackup({ store, filesDir: join(root, 'yoq'), dir: join(root, 'fayl') })
  backup.run()
  assert.ok(backup.status().error); assert.equal(backup.status().last, null)
})
