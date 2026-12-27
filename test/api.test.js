import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApi } from '../core/api.js'
import { createMemoryStore } from '../core/memory-store.js'
import { seedDemo } from '../core/seed.js'
import { addDays, addMinutes, now, today } from '../core/time.js'
import { auth } from '../server/auth.js'
import { createSqliteStore } from '../server/sqlite-store.js'

const stores = { xotira: () => createMemoryStore(), sqlite: () => createSqliteStore(':memory:') }

for (const [label, make] of Object.entries(stores)) {
  const setup = () => {
    const store = make()
    seedDemo(store, auth)
    const api = createApi({ store, auth })
    const as = (login) => {
      const { token } = api.login(login, 'demo123')
      return (action, params) => api.call(token, action, params)
    }
    return { store, api, as }
  }
  const course = { patientId: 10, drug: 'Seftriakson', dose: '1 g', route: 'im', times: ['08:00', '20:00'], days: 3, startDate: addDays(today(), 1), nurseId: 7, serviceId: 1 }

  test(`${label}: login va ruxsatlar`, () => {
    const { api, as } = setup()
    assert.throws(() => api.login('admin', 'xato'), { status: 401 })
    assert.throws(() => api.login('yoq', 'demo123'), { status: 401 })
    assert.throws(() => api.call(null, 'auth.me'), { status: 401 })
    assert.throws(() => as('hamshira')('stats.summary', {}), { status: 403 })
    assert.throws(() => as('kassa')('records.create', {}), { status: 403 })
    assert.throws(() => as('ceo')('admin.rows', { table: 'users' }), { status: 403 })
    assert.throws(() => as('admin')('constructor', {}), { status: 404 })
    const view = as('kassa')('patients.get', { id: 1 })
    assert.deepEqual(Object.keys(view.patient), ['id', 'cardNo', 'name', 'phone'])
    assert.equal(view.records, undefined)
    assert.equal(as('ceo')('patients.get', { id: 1 }).records, undefined)
    assert.ok(!JSON.stringify(as('admin')('admin.rows', { table: 'users' })).includes('passHash'))
  })

  test(`${label}: ukol kursi, eslatma va hisob`, () => {
    const { store, api, as } = setup()
    const doctor = as('doktor'), nurse = as('hamshira')
    const row = doctor('prescriptions.create', course)
    const doses = store.all('injections', { prescriptionId: row.id })
    assert.equal(doses.length, 6)
    assert.equal(doses.at(-1).dueAt, `${addDays(today(), 3)}T20:00:00`)
    assert.equal(store.get('invoices', row.invoiceId).total, 6 * 15000)
    assert.equal(nurse('notifications.list').items[0].title, 'Yangi ukol tayinlandi')

    store.update('injections', doses[0].id, { dueAt: addMinutes(now(), 5) })
    api.tick()
    const mine = () => nurse('notifications.list').items.filter((n) => n.body.includes('Feruza'))
    assert.equal(mine()[0].title, 'Ukol vaqti keldi')
    const before = mine().length
    api.tick()
    assert.equal(mine().length, before, 'eslatma takrorlanmaydi')
    store.update('injections', doses[0].id, { dueAt: addMinutes(now(), -40) })
    api.tick()
    assert.equal(mine()[0].title, 'Ukol kechikmoqda')
    assert.ok(doctor('notifications.list').items.some((n) => n.title === 'Ukol kechikmoqda' && n.body.includes('Feruza')))

    nurse('injections.mark', { id: doses[0].id, status: 'done' })
    assert.throws(() => nurse('injections.mark', { id: doses[0].id, status: 'done' }), { status: 409 })
    assert.throws(() => nurse('injections.mark', { id: doses[5].id, status: 'done' }), /oldindan/)
    assert.throws(() => nurse('injections.mark', { id: doses[1].id, status: 'skipped' }), /Sabab/)

    assert.throws(() => as('doktor2')('prescriptions.cancel', { id: row.id, reason: 'x' }), { status: 403 })
    doctor('prescriptions.cancel', { id: row.id, reason: 'Dori almashtirildi' })
    assert.equal(store.get('invoices', row.invoiceId).total, 15000, 'faqat qilingan ukol hisobda qoladi')
    assert.equal(store.all('injections', { prescriptionId: row.id, status: 'pending' }).length, 0)
  })

  test(`${label}: bugun o'tib ketgan vaqtlar kurs oxiriga suriladi`, () => {
    const { store, as } = setup()
    const row = as('doktor')('prescriptions.create', { ...course, startDate: today(), times: ['00:00', '23:59'], days: 2 })
    const due = store.all('injections', { prescriptionId: row.id }).map((d) => d.dueAt)
    assert.equal(due.length, 4)
    assert.ok(due.every((d) => d >= now().slice(0, 16)))
  })

  test(`${label}: allergiya ogohlantirishi`, () => {
    const { as } = setup()
    const doctor = as('doktor')
    const risky = { ...course, patientId: 1, drug: 'Benzil penitsillin' }
    assert.throws(() => doctor('prescriptions.create', risky), { code: 'ALLERGY' })
    assert.ok(doctor('prescriptions.create', { ...risky, confirmAllergy: true }).id)
  })

  test(`${label}: qabul, to'lov va qaytarish`, () => {
    const { store, as } = setup()
    const reception = as('reception'), cashier = as('kassa')
    const p = reception('patients.create', { name: 'Test Bemor', phone: '+998 00', gender: 'male', birth: '1990-01-01' })
    assert.equal(p.cardNo, 'MS-00011')
    const slot = { patientId: p.id, doctorId: 4, date: addDays(today(), 2), time: '09:30' }
    const a = reception('appointments.create', slot)
    assert.throws(() => reception('appointments.create', slot), /band/)
    const pay = (extra) => cashier('payments.create', { invoiceId: a.invoiceId, method: 'cash', ...extra })
    assert.throws(() => pay({ amount: 120001 }), /ko'p/)
    assert.throws(() => pay({ amount: -5 }), /Summa/)
    assert.throws(() => pay({ amount: '' }), /Summa/)
    pay({ amount: 20000 })
    assert.equal(store.get('invoices', a.invoiceId).status, 'partial')
    pay({ amount: 100000 })
    assert.equal(store.get('invoices', a.invoiceId).status, 'paid')
    reception('appointments.setStatus', { id: a.id, status: 'cancelled' })
    assert.ok(cashier('invoices.list', { status: 'open' }).some((i) => i.id === a.invoiceId), 'qaytarilishi kerak pul kassada ko\'rinadi')
    pay({ amount: 120000, refund: true, note: 'Qabul bekor qilindi' })
    assert.equal(store.get('invoices', a.invoiceId).status, 'void')
    assert.equal(cashier('payments.list', { from: today(), to: today() }).filter((x) => x.invoiceId === a.invoiceId).reduce((s, x) => s + x.amount, 0), 0)
  })

  test(`${label}: varaqa qabulni yakunlaydi, xato bo'lsa hech narsa saqlanmaydi`, () => {
    const { store, as } = setup()
    const a = store.all('appointments', { date: today(), status: 'waiting', doctorId: 4 })[0]
    const doctor = as('doktor')
    const body = { patientId: a.patientId, appointmentId: a.id, complaint: 'Yo\'tal', diagnosis: 'Bronxit' }
    assert.throws(() => doctor('records.create', { ...body, diagnosis: '' }), /Tashxis/)
    assert.throws(() => as('doktor2')('records.create', body), { status: 403 })
    const r = doctor('records.create', body)
    assert.equal(store.get('appointments', a.id).status, 'done')
    assert.throws(() => as('doktor2')('records.update', { ...body, id: r.id }), { status: 403 })
    assert.throws(() => store.transaction(() => { store.insert('expenses', { amount: 1 }); throw new Error('x') }), /x/)
    assert.equal(store.all('expenses', { amount: 1 }).length, 0)
  })

  test(`${label}: xodimlar va zaxira`, () => {
    const { api, as } = setup()
    const admin = as('admin'), ceo = as('ceo')
    const me = admin('auth.me')
    assert.throws(() => admin('users.update', { ...me, active: false }), /Oxirgi/)
    assert.throws(() => ceo('users.update', { ...me, name: 'X' }), { status: 403 })
    assert.throws(() => ceo('users.create', { name: 'X', login: 'xxx', role: 'admin', password: 'secret1' }), { status: 403 })
    const nurse = as('hamshira'), n = nurse('auth.me')
    admin('users.update', { ...n, active: false })
    assert.throws(() => nurse('auth.me'), { status: 401 })
    assert.throws(() => api.login('hamshira', 'demo123'), { status: 403 })
    const backup = JSON.parse(JSON.stringify(admin('admin.backup')))
    const patients = backup.tables.patients.length
    as('reception')('patients.create', { name: 'Yangi', phone: '1', gender: 'male' })
    admin('admin.restore', { backup })
    const again = as('admin')
    assert.equal(again('patients.list').length, patients)
    assert.throws(() => again('admin.restore', { backup: { app: 'boshqa' } }), /zaxira/)
    const s = as('ceo')('stats.summary', { from: addDays(today(), -14), to: today() })
    assert.equal(s.daily.length, 15)
    assert.equal(s.income, s.treatments.reduce((t, m) => t + m.amount, 0))
    for (const login of ['admin', 'reception', 'doktor', 'hamshira2', 'kassa']) assert.ok(as(login)('stats.cards').every((c) => c.series.length === 7))
    assert.throws(() => as('kassa')('stats.doctor'), { status: 403 })
    assert.throws(() => as('hamshira2')('invoices.get', { id: 1 }), { status: 403 })
    assert.equal(as('kassa')('invoices.get', { id: 1 }).payments.length, 1)
    assert.equal(s.income, s.methods.reduce((t, m) => t + m.amount, 0))
  })
}
