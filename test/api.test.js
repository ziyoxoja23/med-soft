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
    assert.equal(mine()[0].title, 'Ukol vaqti yaqinlashdi')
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

  test(`${label}: palatalar`, () => {
    const { store, as } = setup()
    const reception = as('reception'), admin = as('admin')
    const room = admin('wards.save', { name: '9-palata', type: 'common', floor: '1', beds: 2, price: 100000 })
    assert.throws(() => reception('wards.save', { name: 'x', type: 'common', beds: 1 }), { status: 403 })
    const stay = reception('stays.admit', { patientId: 10, wardId: room.id, bed: 2, doctorId: 4, reason: 'Kuzatuv' })
    assert.equal(as('hamshira')('notifications.list').items[0].title, 'Palataga bemor yotqizildi')
    assert.throws(() => reception('stays.admit', { patientId: 10, wardId: room.id, bed: 1 }), /allaqachon/)
    assert.throws(() => reception('stays.admit', { patientId: 9, wardId: room.id, bed: 2 }), /band/)
    assert.throws(() => reception('stays.admit', { patientId: 9, wardId: room.id, bed: 3 }), /bunday joy/)
    assert.throws(() => admin('wards.save', { ...room, beds: 1 }), /2-joyda bemor bor/)
    assert.throws(() => admin('wards.save', { ...room, active: false }), /bemor bor/)
    assert.equal(as('doktor')('patients.get', { id: 10 }).stay.ward, '9-palata')
    // 2 kun-u 1 soat yotdi, keyin 4-palataga (250 000) o'tdi: 2 kun eski narxda, qolgani yangi narxda.
    store.update('stays', stay.id, { since: addMinutes(now(), -(2 * 1440 + 60)) })
    reception('stays.move', { id: stay.id, wardId: 4, bed: 2 })
    const done = reception('stays.discharge', { id: stay.id })
    assert.equal(store.get('invoices', done.invoiceId).total, 2 * 100000 + 250000)
    assert.throws(() => reception('stays.discharge', { id: stay.id }), { status: 409 })
    assert.equal(admin('wards.list').find((w) => w.id === 4).stays.length, 1)
  })

  test(`${label}: ko'rikka kelgan odam`, () => {
    const { store, as } = setup()
    const reception = as('reception')
    const people = store.count('patients')
    const a = reception('appointments.walkIn', { name: 'Yangi Odam', phone: '1', gender: 'female', doctorId: 6, reason: "Ko'rik" })
    const b = reception('appointments.walkIn', { patientId: a.patientId, doctorId: 6 })
    assert.equal(store.count('patients'), people + 1)
    assert.notEqual(`${a.date} ${a.time}`, `${b.date} ${b.time}`)
    assert.equal(store.get('invoices', a.invoiceId).total, 130000)
    assert.throws(() => reception('appointments.walkIn', { name: 'X', phone: '1', gender: '', doctorId: 6 }), /Jinsi/)
    assert.throws(() => reception('appointments.walkIn', { name: 'Chala', phone: '1', gender: 'male', doctorId: 7 }), /Doktor/)
    assert.equal(store.all('patients', { name: 'Chala' }).length, 0, 'xato bo\'lsa karta ham ochilmaydi')
  })

  test(`${label}: apteka`, () => {
    const { store, as } = setup()
    const shop = as('apteka')
    const drug = shop('products.save', { name: 'Analgin 500 mg', kind: 'drug', unit: 'dona', price: 1000, qty: 10, minQty: 3 })
    assert.equal(drug.qty, 10)
    assert.throws(() => shop('products.save', { name: 'analgin 500 MG', kind: 'drug', unit: 'dona', price: 1 }), /bor/)
    shop('products.move', { id: drug.id, type: 'in', qty: 5 })
    assert.throws(() => shop('products.move', { id: drug.id, type: 'out', qty: 2 }), /Sabab/)
    assert.throws(() => shop('products.move', { id: drug.id, type: 'out', qty: 99, note: 'x' }), /faqat 15/)
    const sale = { patientId: 4, items: [{ productId: drug.id, qty: 12 }] }
    assert.throws(() => shop('products.sell', sale), { code: 'ALLERGY' })
    const invoice = shop('products.sell', { ...sale, confirmAllergy: true })
    assert.equal(invoice.total, 12000)
    assert.equal(store.get('products', drug.id).qty, 3)
    assert.equal(shop('notifications.list').items[0].title, 'Dori tugayapti')
    assert.throws(() => as('kassa')('products.move', { id: drug.id, type: 'in', qty: 1 }), { status: 403 })
    as('kassa')('invoices.void', { id: invoice.id })
    assert.equal(store.get('products', drug.id).qty, 15)
    const moves = shop('stock.list', { from: today(), to: today() }).filter((m) => m.productId === drug.id)
    assert.equal(moves.reduce((s, m) => s + m.qty, 0), 15, "tarix yig'indisi qoldiqqa teng")
    store.update('products', drug.id, { expires: addDays(today(), -1) })
    assert.throws(() => shop('products.sell', { patientId: 2, items: [{ productId: drug.id, qty: 1 }] }), /muddati/)
    assert.equal(shop('patients.get', { id: 1 }).records, undefined)
  })

  test(`${label}: tahlil, yo'nalish varaqasi va tarix`, () => {
    const { store, as } = setup()
    const doctor = as('doktor'), lab = as('laborant')
    const [order, second] = doctor('orders.create', { patientId: 10, serviceIds: [4, 6] })
    assert.equal(order.panel, 'cbc')
    assert.equal(lab('notifications.list').items[0].title, 'Yangi tahlil buyurtmasi')
    assert.throws(() => lab('orders.result', { id: order.id, results: [{ name: 'Gemoglobin', value: ' ' }] }), /Natija/)
    const done = lab('orders.result', { id: order.id, results: [{ name: 'Gemoglobin', value: '90', unit: 'g/l', norm: '120-160' }, { name: 'EChT', value: '5', norm: '2-15' }] })
    assert.deepEqual(done.results.map((r) => r.flag), ['low', ''])
    assert.match(doctor('notifications.list').items[0].title, /me'yordan/)
    assert.throws(() => as('doktor2')('orders.cancel', { id: second.id }), { status: 403 })
    doctor('orders.cancel', { id: second.id })
    assert.equal(store.get('invoices', second.invoiceId).status, 'void')
    const record = doctor('records.create', { patientId: 10, complaint: 'a', diagnosis: 'b', department: 'cardiology', extra: { ecg: 'Sinus', yolgon: 'x' } })
    assert.deepEqual(record.extra, { ecg: 'Sinus' })
    const past = as('hamshira')('history.add', { patientId: 10, kind: 'injection', title: 'Vitamin C', period: '2020' })
    assert.throws(() => doctor('history.remove', { id: past.id }), { status: 403 })
    const view = doctor('patients.get', { id: 10 })
    assert.equal(view.past.length, 1)
    assert.equal(view.orders.length, 2)
    assert.equal(as('reception')('patients.get', { id: 10 }).orders, undefined)
    assert.equal(as('reception')('patients.get', { id: 10 }).past, undefined)
    assert.equal(lab('patients.get', { id: 1 }).records, undefined)
  })

  test(`${label}: lidlar`, () => {
    const { store, as } = setup()
    const admin = as('admin')
    assert.throws(() => as('doktor')('leads.list'), { status: 403 })
    const reception = as('reception')
    const lead = reception('leads.save', { name: 'Yangi Lid', phone: '+998 90 555 44 33', source: 'instagram', interest: 'Terapevt' })
    assert.throws(() => reception('leads.save', { name: 'Yana', phone: '905554433', source: 'call' }), /ochiq lid/)
    assert.throws(() => reception('leads.move', { id: lead.id, status: 'lost' }), /Sabab/)
    reception('leads.move', { id: lead.id, status: 'contacted' })
    const people = store.count('patients')
    assert.throws(() => reception('leads.convert', { id: lead.id, gender: 'male', doctorId: 4, date: addDays(today(), -1), time: '10:00' }))
    assert.equal(store.count('patients'), people)
    const done = reception('leads.convert', { id: lead.id, gender: 'male', doctorId: 4, date: addDays(today(), 1), time: '10:00' })
    assert.equal(done.status, 'booked')
    assert.equal(store.all('appointments', { patientId: done.patientId })[0].reason, 'Terapevt')
    assert.throws(() => admin('leads.move', { id: lead.id, status: 'lost', note: 'x' }), /aylantirilgan/)
  })

  test(`${label}: doktorlarning ish kuni va allergiya`, () => {
    const { store, as } = setup()
    const reception = as('reception'), day = today(), here = (id, date = day) => reception('doctors.day', { date }).find((d) => d.id === id).here
    assert.equal(here(12), false) // dam olish kuni
    assert.equal(here(12, addDays(day, 1)), true)
    const person = { name: 'Sinov', phone: '1', gender: 'male' }
    assert.throws(() => reception('appointments.walkIn', { ...person, doctorId: 12 }), /ishlamaydi/)
    assert.equal(store.all('patients').some((p) => p.name === 'Sinov'), false)
    reception('attendance.set', { userId: 12, date: day, here: true })
    const visit = reception('appointments.walkIn', { ...person, allergies: 'Analgin', doctorId: 12 })
    reception('attendance.set', { userId: 12, date: day, here: false })
    assert.equal(here(12), false)
    assert.equal(reception('appointments.list', { date: day }).find((a) => a.id === visit.id).doctorHere, false)
    assert.throws(() => reception('attendance.set', { userId: 12, date: addDays(day, -1), here: true }))
    assert.throws(() => as('hamshira')('attendance.set', { userId: 4, date: day, here: false }), { status: 403 })
    assert.equal(store.get('patients', visit.patientId).allergies, 'Analgin')
    as('hamshira')('patients.allergies', { id: visit.patientId, allergies: 'Analgin, Yod' })
    assert.equal(store.get('patients', visit.patientId).allergies, 'Analgin, Yod')
    const admin = as('admin'), doctor = store.get('users', 4)
    assert.throws(() => admin('users.update', { ...doctor, workDays: [] }), /ish kunini/)
    assert.deepEqual(admin('users.update', { ...doctor, workDays: [3, 1, 3] }).workDays, [1, 3])
  })

  test(`${label}: ukol eslatmasi smenadagi hamshiralarga boradi`, () => {
    const { store, api, as } = setup()
    const one = as('hamshira'), two = as('hamshira2'), day = today()
    const course = store.get('prescriptions', 1)
    assert.equal(course.nurseId, 7)
    const add = () => store.insert('injections', { prescriptionId: 1, patientId: course.patientId, dueAt: addMinutes(now(), -1), status: 'pending', note: '', reminded: 0 })
    const dose = add()
    // Ukol birinchi hamshiraga biriktirilgan, lekin smenadagi hammada jiringlaydi.
    assert.ok(two('injections.alarm').doses.some((d) => d.id === dose.id && d.patient && d.ward))
    one('attendance.set', { userId: 7, date: day, here: false }); one('attendance.set', { userId: 7, date: addDays(day, 0), here: false })
    store.insert('attendance', { userId: 7, date: addDays(day, -1), here: false, createdBy: 7, createdAt: now() })
    assert.deepEqual([one('injections.alarm').rings, one('injections.alarm').doses.length], [false, 0])
    const before = store.all('notifications', { userId: 7 }).length
    api.tick()
    assert.equal(store.all('notifications', { userId: 7 }).length, before)
    assert.ok(store.all('notifications', { userId: 8 }).some((n) => n.title === 'Ukol vaqti yaqinlashdi'))
    assert.throws(() => one('attendance.set', { userId: 8, date: day, here: false }), { status: 403 })
    // Smenada hech kim qolmasa, ukol e'tiborsiz qolmaydi.
    two('attendance.set', { userId: 8, date: day, here: false })
    store.insert('attendance', { userId: 8, date: addDays(day, -1), here: false, createdBy: 8, createdAt: now() })
    assert.equal(one('injections.alarm').rings, true)
    two('injections.mark', { id: dose.id, status: 'done' })
    assert.equal(one('injections.alarm').doses.some((d) => d.id === dose.id), false)
  })

  test(`${label}: mijozlar bazasi`, () => {
    const { store, as } = setup()
    const rows = as('ceo')('clients.list')
    assert.equal(rows.length, store.count('patients'))
    assert.equal(rows.reduce((s, c) => s + c.spent, 0), store.all('payments').reduce((s, p) => s + p.amount, 0))
    assert.equal('allergies' in rows[0], false)
    assert.throws(() => as('hamshira')('clients.list'), { status: 403 })
    const fresh = as('reception')('patients.create', { name: 'Yangi Mijoz', phone: '1', gender: 'male' })
    assert.deepEqual((({ visits, lastVisit, spent, debt }) => ({ visits, lastVisit, spent, debt }))(as('reception')('clients.list').find((c) => c.id === fresh.id)), { visits: 0, lastVisit: null, spent: 0, debt: 0 })
  })

  test(`${label}: DHP uchun FHIR xabari`, () => {
    const { store, api, as } = setup()
    const admin = as('admin'), record = store.all('records', { patientId: 1 })[0]
    admin('patients.update', { ...store.get('patients', 1), pinfl: '' })
    assert.throws(() => admin('dhp.bundle', { id: record.id }), /JShShIR/)
    assert.throws(() => as('ceo')('dhp.bundle', { id: record.id }), { status: 403 })
    assert.throws(() => admin('patients.update', { ...store.get('patients', 1), pinfl: '123' }), /14/)
    admin('patients.update', { ...store.get('patients', 1), pinfl: '10000000000000' })
    const bundle = admin('dhp.bundle', { id: record.id })
    const kinds = bundle.entry.map((e) => e.resource.resourceType)
    assert.deepEqual(kinds.slice(0, 3), ['Patient', 'Encounter', 'Condition'])
    assert.ok(kinds.includes('Observation'))
    assert.equal(bundle.entry[1].resource.subject.reference, bundle.entry[0].fullUrl)
    assert.equal(bundle.entry[2].resource.code.coding[0].code, record.icd)
    api.synced(record.id, true, 'Encounter/1')
    assert.equal(admin('dhp.list').rows.find((r) => r.id === record.id).sync, 'sent')
    assert.throws(() => admin('synced', {}), { status: 404 })
  })
}
