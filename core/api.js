// Tizimning barcha qoidalari shu yerda: kim nima qila oladi, ukol jadvali, eslatmalar, hisob-kitob.
// Server (SQLite) va brauzerdagi demo aynan shu kodni ishlatadi.
import { APPT, METHODS, ROLES, ROUTES, SCHEMA } from './schema.js'
import { addDays, addMinutes, now, today } from './time.js'

export class ApiError extends Error {
  constructor(message, status = 400, code) {
    super(message)
    this.status = status
    this.code = code
  }
}
const fail = (message, status, code) => { throw new ApiError(message, status, code) }

const REMIND_BEFORE = 10 // daqiqa oldin hamshiraga eslatiladi
const OVERDUE_AFTER = 30 // daqiqa kechiksa doktorga ham xabar boradi
const SESSION_DAYS = 7

// ---- Tekshiruvlar ----
const str = (value, label, { required = false, max = 500 } = {}) => {
  const text = String(value ?? '').trim()
  if (required && !text) fail(`${label} kiritilmagan`)
  if (text.length > max) fail(`${label} juda uzun`)
  return text
}
const int = (value, label, { min = 0, max = 1e10 } = {}) => {
  const n = typeof value === 'string' && !value.trim() ? NaN : Number(value)
  if (!Number.isInteger(n) || n < min || n > max) fail(`${label} noto'g'ri`)
  return n
}
const oneOf = (value, options, label) => (Object.hasOwn(options, value ?? '') ? value : fail(`${label} noto'g'ri`))
const date = (value, label) => {
  const text = String(value ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) fail(`${label} noto'g'ri`)
  const ms = Date.parse(text + 'T00:00:00Z')
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== text) fail(`${label} noto'g'ri`)
  return text
}
const time = (value, label) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(value ?? '') ? value : fail(`${label} noto'g'ri`))
const words = (text) => String(text ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3)

const ALL = Object.keys(ROLES)
const CLINICAL = ['doctor', 'nurse', 'admin']

export function createApi({ store, auth, info = () => ({}) }) {
  const publicUser = (u) => u && { id: u.id, name: u.name, login: u.login, role: u.role, specialty: u.specialty, room: u.room, phone: u.phone, price: u.price, active: u.active }
  const need = (table, id, label) => store.get(table, id) ?? fail(`${label} topilmadi`, 404)
  const nameMap = (table) => new Map(store.all(table).map((r) => [r.id, r.name]))
  const activeUser = (id, role, label) => {
    const user = store.get('users', id)
    return user?.active && user.role === role ? user : fail(`${label} topilmadi`)
  }
  const notify = (users, type, title, body, link) => {
    for (const u of users) if (u?.active) store.insert('notifications', { userId: u.id, type, title, body, link, read: false, createdAt: now() })
  }
  const byRole = (role) => store.all('users', { role, active: true })
  const nursesFor = (prescription) => {
    const own = prescription.nurseId && store.get('users', prescription.nurseId)
    return own?.active ? [own] : byRole('nurse')
  }
  const addInvoice = (user, patientId, items, source, doctorId = null) => store.insert('invoices', {
    patientId, items, total: items.reduce((s, i) => s + i.price * i.qty, 0), paid: 0, status: 'unpaid',
    source, doctorId, createdBy: user.id, createdAt: now(),
  })
  const invoiceStatus = (total, paid) => (paid <= 0 ? 'unpaid' : paid < total ? 'partial' : 'paid')
  // Xizmat bekor bo'lganda hisob qayta hisoblanadi; ortiqcha to'langan pul haqida kassaga xabar boradi.
  const resizeInvoice = (invoiceId, qty) => {
    const invoice = invoiceId && store.get('invoices', invoiceId)
    if (!invoice || invoice.status === 'void') return
    const items = invoice.items.map((i) => ({ ...i, qty }))
    const total = items.reduce((s, i) => s + i.price * i.qty, 0)
    const status = total === 0 && invoice.paid === 0 ? 'void' : invoiceStatus(total, invoice.paid)
    store.update('invoices', invoice.id, { items, total, status: total === 0 && invoice.paid > 0 ? 'paid' : status })
    if (invoice.paid > total) {
      const patient = store.get('patients', invoice.patientId)
      notify(byRole('cashier'), 'money', 'Pul qaytarish kerak', `${patient.name}: ${invoice.paid - total} so'm ortiqcha to'langan`, '/invoices')
    }
  }

  const patientFields = (p) => ({
    name: str(p.name, 'Bemor ismi', { required: true, max: 120 }),
    birth: p.birth ? (date(p.birth, "Tug'ilgan sana") <= today() ? p.birth : fail("Tug'ilgan sana kelajakda bo'lishi mumkin emas")) : '',
    gender: oneOf(p.gender, { male: 1, female: 1 }, 'Jinsi'),
    phone: str(p.phone, 'Telefon', { required: true, max: 30 }),
    address: str(p.address, 'Manzil'), blood: str(p.blood, 'Qon guruhi', { max: 10 }),
    allergies: str(p.allergies, 'Allergiya'), chronic: str(p.chronic, 'Surunkali kasalliklar'),
  })
  const patientView = (user, p) => (user.role === 'cashier'
    ? { id: p.id, cardNo: p.cardNo, name: p.name, phone: p.phone }
    : p)
  const recordFields = (p) => ({
    complaint: str(p.complaint, 'Shikoyat', { required: true, max: 4000 }),
    diagnosis: str(p.diagnosis, 'Tashxis', { required: true, max: 2000 }),
    icd: str(p.icd, 'MKB-10 kodi', { max: 20 }), pressure: str(p.pressure, 'Bosim', { max: 20 }),
    temperature: str(p.temperature, 'Harorat', { max: 10 }), pulse: str(p.pulse, 'Puls', { max: 10 }),
    weight: str(p.weight, 'Vazn', { max: 10 }), treatment: str(p.treatment, 'Davolash', { max: 4000 }),
    notes: str(p.notes, 'Izoh', { max: 4000 }),
  })
  const injectionViews = (rows) => {
    const users = nameMap('users')
    const courses = new Map(), patients = new Map()
    const cached = (map, table, id) => map.get(id) ?? map.set(id, store.get(table, id)).get(id)
    return rows.map((i) => {
      const c = cached(courses, 'prescriptions', i.prescriptionId)
      const p = cached(patients, 'patients', i.patientId)
      return {
        ...i, drug: c.drug, dose: c.dose, route: c.route, courseNote: c.note, nurseId: c.nurseId, doctorId: c.doctorId,
        nurse: users.get(c.nurseId) ?? null, doctor: users.get(c.doctorId), doneByName: users.get(i.doneBy) ?? null,
        patient: p.name, cardNo: p.cardNo, allergies: p.allergies,
      }
    }).sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  }
  const invoiceViews = (rows) => {
    const patients = new Map(store.all('patients').map((p) => [p.id, p]))
    return rows.map((i) => ({ ...i, patient: patients.get(i.patientId)?.name, cardNo: patients.get(i.patientId)?.cardNo }))
      .sort((a, b) => b.id - a.id)
  }
  const appointmentViews = (rows) => {
    const users = new Map(store.all('users').map((u) => [u.id, u]))
    return rows.map((a) => {
      const p = store.get('patients', a.patientId)
      const invoice = a.invoiceId && store.get('invoices', a.invoiceId)
      return { ...a, patient: p.name, cardNo: p.cardNo, phone: p.phone, doctor: users.get(a.doctorId)?.name, specialty: users.get(a.doctorId)?.specialty, fee: invoice?.total ?? null, paid: invoice ? invoice.status : null }
    }).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  }
  const range = (p) => {
    const from = date(p.from, 'Boshlanish sanasi'), to = date(p.to, 'Tugash sanasi')
    if (from > to) fail("Sana oralig'i noto'g'ri")
    if (addDays(from, 366) < to) fail("Oraliq bir yildan oshmasin")
    return { from, to, where: { createdAt: { gte: from, lte: to + 'T23:59:59' } } }
  }
  // Dashboard kartochkasi: oxirgi 7 kun, kunma-kun qator va undan oldingi 7 kunga nisbatan o'zgarish.
  const trend = (key, entries, money = false) => {
    const start = addDays(today(), -13)
    const days = Array.from({ length: 14 }, (_, i) => addDays(start, i))
    const totals = new Map(days.map((d) => [d, 0]))
    for (const [day, amount] of entries) if (totals.has(day)) totals.set(day, totals.get(day) + amount)
    const values = [...totals.values()]
    const add = (list) => list.reduce((a, b) => a + b, 0)
    const before = add(values.slice(0, 7)), value = add(values.slice(7))
    return { key, money, value, series: values.slice(7), change: before > 0 ? Math.round(((value - before) / before) * 100) : null }
  }
  const ones = (rows, key) => rows.map((r) => [r[key].slice(0, 10), 1])
  const topPatients = (appointments) => {
    const counts = new Map()
    for (const a of appointments) if (a.status !== 'cancelled') counts.set(a.patientId, (counts.get(a.patientId) ?? 0) + 1)
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, visits]) => {
      const p = store.get('patients', id)
      return { id, name: p.name, phone: p.phone, visits }
    })
  }
  const byStatus = (appointments) => Object.fromEntries(Object.keys(APPT).map((s) => [s, appointments.filter((a) => a.status === s).length]))
  const sum = (rows, key = 'amount') => rows.reduce((s, r) => s + r[key], 0)

  const userFields = (actor, p, old) => {
    const role = oneOf(p.role, ROLES, 'Lavozim')
    if (actor.role !== 'admin' && (role === 'admin' || old?.role === 'admin')) fail("Admin hisobini faqat admin o'zgartira oladi", 403)
    const login = str(p.login, 'Login', { required: true, max: 40 }).toLowerCase()
    if (!/^[a-z0-9._-]{3,40}$/.test(login)) fail("Login kamida 3 ta lotin harfi yoki raqamdan iborat bo'lsin")
    if (store.all('users', { login }).some((u) => u.id !== old?.id)) fail('Bu login band')
    return {
      name: str(p.name, 'Ism', { required: true, max: 120 }), login, role,
      specialty: str(p.specialty, 'Mutaxassislik', { max: 80 }), room: str(p.room, 'Xona', { max: 20 }),
      phone: str(p.phone, 'Telefon', { max: 30 }), price: int(p.price || 0, 'Qabul narxi'), active: p.active !== false,
    }
  }
  const password = (value) => (String(value ?? '').length >= 6 && String(value).length <= 200
    ? auth.hash(String(value)) : fail("Parol kamida 6 belgidan iborat bo'lsin"))

  // Har bir amal: [ruxsat berilgan lavozimlar, funksiya, o'zgartiradimi]
  const actions = {
    // ---- Umumiy ----
    'auth.me': [ALL, (u) => publicUser(u)],
    'auth.changePassword': [ALL, (u, p, session) => {
      if (!auth.verify(String(p.current ?? ''), u.passHash)) fail("Joriy parol noto'g'ri")
      store.update('users', u.id, { passHash: password(p.next) })
      for (const s of store.all('sessions', { userId: u.id })) if (s.id !== session.id) store.remove('sessions', { id: s.id })
    }, true],
    'settings.get': [ALL, () => Object.fromEntries(store.all('settings').map((s) => [s.key, s.value]))],
    'staff.list': [ALL, (u, p) => store.all('users', { active: true })
      .filter((x) => !p.role || x.role === p.role)
      .map(({ id, name, role, specialty, room, price }) => ({ id, name, role, specialty, room, price }))],
    'services.list': [ALL, () => store.all('services')],
    'notifications.list': [ALL, (u) => {
      const rows = store.all('notifications', { userId: u.id })
      return { unread: rows.filter((n) => !n.read).length, items: rows.slice(-50).reverse() }
    }],
    'notifications.read': [ALL, (u, p) => {
      for (const n of store.all('notifications', { userId: u.id, read: false })) {
        if (!p.id || n.id === p.id) store.update('notifications', n.id, { read: true })
      }
    }],

    // ---- Bemorlar ----
    'patients.list': [ALL, (u, p) => {
      const q = str(p.q, 'Qidiruv', { max: 100 }).toLowerCase()
      const digits = q.replace(/\D/g, '')
      const lastVisit = new Map()
      if (u.role !== 'cashier') for (const a of store.all('appointments', { status: 'done' })) if (a.date > (lastVisit.get(a.patientId) ?? '')) lastVisit.set(a.patientId, a.date)
      return store.all('patients')
        .filter((x) => !q || x.name.toLowerCase().includes(q) || x.cardNo.toLowerCase().includes(q)
          || (digits.length > 2 && x.phone.replace(/\D/g, '').includes(digits)))
        .reverse().slice(0, 200).map((x) => ({ ...patientView(u, x), ...(u.role !== 'cashier' && { lastVisit: lastVisit.get(x.id) ?? null }) }))
    }],
    'patients.get': [ALL, (u, p) => {
      const patient = need('patients', p.id, 'Bemor')
      const out = { patient: patientView(u, patient) }
      const users = nameMap('users')
      const withDoctor = (r) => ({ ...r, doctor: users.get(r.doctorId), nurse: users.get(r.nurseId) ?? null })
      if (CLINICAL.includes(u.role)) out.records = store.all('records', { patientId: patient.id }).reverse().map(withDoctor)
      if ([...CLINICAL, 'reception'].includes(u.role)) {
        out.prescriptions = store.all('prescriptions', { patientId: patient.id }).reverse().map(withDoctor)
        out.injections = injectionViews(store.all('injections', { patientId: patient.id }))
        out.appointments = appointmentViews(store.all('appointments', { patientId: patient.id })).reverse()
      }
      if (['cashier', 'reception', 'ceo', 'admin'].includes(u.role)) out.invoices = invoiceViews(store.all('invoices', { patientId: patient.id }))
      return out
    }],
    'patients.create': [['reception', 'doctor', 'admin'], (u, p) => {
      const row = store.insert('patients', { ...patientFields(p), createdAt: now(), createdBy: u.id })
      return store.update('patients', row.id, { cardNo: `MS-${String(row.id).padStart(5, '0')}` })
    }, true],
    'patients.update': [['reception', 'doctor', 'admin'], (u, p) => {
      need('patients', p.id, 'Bemor')
      return store.update('patients', p.id, patientFields(p))
    }, true],

    // ---- Navbat va qabul ----
    'appointments.list': [['reception', 'doctor', 'nurse', 'admin', 'ceo'], (u, p) => {
      const where = { date: date(p.date, 'Sana') }
      if (u.role === 'doctor') where.doctorId = u.id
      else if (p.doctorId) where.doctorId = int(p.doctorId, 'Doktor')
      return appointmentViews(store.all('appointments', where))
    }],
    'appointments.create': [['reception', 'admin'], (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor')
      const doctor = activeUser(p.doctorId, 'doctor', 'Doktor')
      const day = date(p.date, 'Sana'), at = time(p.time, 'Vaqt')
      if (day < today()) fail("O'tgan kunga yozib bo'lmaydi")
      if (store.all('appointments', { doctorId: doctor.id, date: day }).some((a) => a.time === at && a.status !== 'cancelled')) {
        fail(`${doctor.name} soat ${at} da band. Boshqa vaqt tanlang`)
      }
      const invoice = doctor.price > 0
        ? addInvoice(u, patient.id, [{ name: `Qabul: ${doctor.specialty || doctor.name}`, price: doctor.price, qty: 1 }], 'appointment', doctor.id)
        : null
      const row = store.insert('appointments', {
        patientId: patient.id, doctorId: doctor.id, date: day, time: at, reason: str(p.reason, 'Sabab'),
        status: 'waiting', invoiceId: invoice?.id ?? null, createdBy: u.id, createdAt: now(),
      })
      notify([doctor], 'appointment', 'Yangi qabul', `${patient.name}, ${day} soat ${at}`, '/appointments')
      return row
    }, true],
    'appointments.setStatus': [['reception', 'doctor', 'admin'], (u, p) => {
      const row = need('appointments', p.id, 'Qabul')
      const status = oneOf(p.status, APPT, 'Holat')
      if (u.role === 'doctor' && row.doctorId !== u.id) fail('Bu boshqa doktorning qabuli', 403)
      if (['done', 'cancelled'].includes(row.status)) fail('Bu qabul allaqachon yopilgan')
      if (status === 'cancelled') resizeInvoice(row.invoiceId, 0)
      return store.update('appointments', row.id, { status })
    }, true],

    // ---- Kasallik varaqasi ----
    'records.create': [['doctor'], (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor')
      const fields = recordFields(p)
      let appointmentId = null
      if (p.appointmentId) {
        const a = need('appointments', p.appointmentId, 'Qabul')
        if (a.doctorId !== u.id || a.patientId !== patient.id) fail('Qabul bu bemorga tegishli emas', 403)
        if (a.status === 'cancelled') fail('Bu qabul bekor qilingan')
        appointmentId = a.id
        store.update('appointments', a.id, { status: 'done' })
      }
      return store.insert('records', { ...fields, patientId: patient.id, doctorId: u.id, appointmentId, createdAt: now() })
    }, true],
    'records.update': [['doctor'], (u, p) => {
      if (need('records', p.id, 'Varaqa').doctorId !== u.id) fail("Varaqani faqat uni yozgan doktor o'zgartira oladi", 403)
      return store.update('records', p.id, { ...recordFields(p), updatedAt: now() })
    }, true],

    // ---- Ukol tayinlash va jadval ----
    'prescriptions.create': [['doctor'], (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor')
      const drug = str(p.drug, 'Dori nomi', { required: true, max: 120 })
      const dose = str(p.dose, 'Doza', { required: true, max: 60 })
      const route = oneOf(p.route, ROUTES, 'Yuborish usuli')
      const days = int(p.days, 'Kunlar soni', { min: 1, max: 60 })
      const startDate = date(p.startDate, 'Boshlanish sanasi')
      if (startDate < today()) fail("Boshlanish sanasi o'tgan kun bo'lmasin")
      if (!Array.isArray(p.times) || !p.times.length || p.times.length > 12) fail('Ukol vaqtlarini kiriting')
      const times = [...new Set(p.times.map((t) => time(t, 'Ukol vaqti')))].sort()
      const nurse = p.nurseId ? activeUser(p.nurseId, 'nurse', 'Hamshira') : null
      const drugWords = words(drug)
      if (!p.confirmAllergy && words(patient.allergies).some((a) => drugWords.some((d) => d.startsWith(a) || a.startsWith(d)))) {
        fail(`Diqqat: bemorda allergiya bor (${patient.allergies})`, 409, 'ALLERGY')
      }
      const service = p.serviceId ? need('services', p.serviceId, 'Xizmat') : null
      const count = times.length * days
      const invoice = service && service.price > 0
        ? addInvoice(u, patient.id, [{ name: `${service.name}: ${drug}`, price: service.price, qty: count }], 'injection', u.id) : null
      const course = store.insert('prescriptions', {
        patientId: patient.id, doctorId: u.id, nurseId: nurse?.id ?? null, serviceId: service?.id ?? null, invoiceId: invoice?.id ?? null,
        drug, dose, route, times, days, startDate, note: str(p.note, 'Izoh'), status: 'active', createdAt: now(),
      })
      // Bugun o'tib ketgan vaqtlar tashlab o'tiladi va kurs oxiriga suriladi: dozalar soni kamaymaydi.
      const start = now()
      let made = 0
      for (let day = startDate; made < count; day = addDays(day, 1)) {
        for (const t of times) {
          const dueAt = `${day}T${t}:00`
          if (dueAt < start.slice(0, 16) || made >= count) continue
          store.insert('injections', { prescriptionId: course.id, patientId: patient.id, dueAt, status: 'pending', reminded: 0 })
          made++
        }
      }
      notify(nursesFor(course), 'injection', 'Yangi ukol tayinlandi', `${patient.name}: ${drug} ${dose}, kuniga ${times.length} mahal, ${days} kun`, `/patients/${patient.id}/injections`)
      return course
    }, true],
    'prescriptions.cancel': [['doctor', 'admin'], (u, p) => {
      const course = need('prescriptions', p.id, 'Ukol kursi')
      if (u.role === 'doctor' && course.doctorId !== u.id) fail("Kursni faqat tayinlagan doktor to'xtata oladi", 403)
      if (course.status !== 'active') fail('Bu kurs allaqachon yopilgan')
      const reason = str(p.reason, 'Sabab', { required: true })
      const doses = store.all('injections', { prescriptionId: course.id })
      for (const d of doses) if (d.status === 'pending') store.update('injections', d.id, { status: 'cancelled', note: reason })
      resizeInvoice(course.invoiceId, doses.filter((d) => d.status === 'done').length)
      const patient = store.get('patients', course.patientId)
      notify(nursesFor(course), 'warning', "Ukol to'xtatildi", `${patient.name}: ${course.drug}. ${reason}`, `/patients/${patient.id}/injections`)
      return store.update('prescriptions', course.id, { status: 'cancelled' })
    }, true],
    'injections.list': [CLINICAL, (u, p) => {
      const day = date(p.date, 'Sana')
      const rows = store.all('injections', { dueAt: { gte: day, lte: day + 'T23:59:59' } })
      // Bugungi ro'yxatda avvalgi kunlardan qolib ketgan ukollar ham ko'rinadi.
      if (day === today()) rows.push(...store.all('injections', { status: 'pending', dueAt: { lte: addDays(day, -1) + 'T23:59:59' } }))
      return injectionViews(rows.filter((r) => r.status !== 'cancelled'))
    }],
    'injections.mark': [['nurse'], (u, p) => {
      const dose = need('injections', p.id, 'Ukol')
      if (dose.status !== 'pending') fail("Bu ukol allaqachon belgilangan. Ro'yxatni yangilang", 409)
      const status = oneOf(p.status, { done: 1, skipped: 1 }, 'Holat')
      if (status === 'done' && dose.dueAt.slice(0, 10) > today()) fail("Kelgusi kundagi ukolni oldindan belgilab bo'lmaydi")
      const note = str(p.note, 'Sabab', { required: status === 'skipped' })
      const row = store.update('injections', dose.id, { status, note, doneAt: now(), doneBy: u.id })
      const course = store.get('prescriptions', dose.prescriptionId)
      const patient = store.get('patients', dose.patientId)
      const doctor = [store.get('users', course.doctorId)]
      if (status === 'skipped') {
        notify(doctor, 'warning', 'Ukol qilinmadi', `${patient.name}: ${course.drug}. Sabab: ${note}`, `/patients/${patient.id}/injections`)
      }
      if (!store.all('injections', { prescriptionId: course.id, status: 'pending' }).length) {
        store.update('prescriptions', course.id, { status: 'done' })
        notify(doctor, 'success', 'Ukol kursi tugadi', `${patient.name}: ${course.drug}`, `/patients/${patient.id}/injections`)
      }
      return row
    }, true],

    // ---- Kassa ----
    'invoices.list': [['cashier', 'reception', 'ceo', 'admin'], (u, p) => {
      const rows = p.status === 'open'
        ? store.all('invoices').filter((i) => ['unpaid', 'partial'].includes(i.status) || i.paid > i.total)
        : store.all('invoices', range(p).where)
      return invoiceViews(rows)
    }],
    'invoices.get': [['cashier', 'reception', 'ceo', 'admin'], (u, p) => {
      const invoice = need('invoices', p.id, 'Hisob')
      const users = nameMap('users'), patient = store.get('patients', invoice.patientId)
      return {
        ...invoiceViews([invoice])[0], phone: patient.phone, address: patient.address,
        author: users.get(invoice.createdBy), doctor: users.get(invoice.doctorId) ?? null,
        payments: store.all('payments', { invoiceId: invoice.id }).map((x) => ({ ...x, cashier: users.get(x.cashierId) })),
      }
    }],
    'invoices.create': [['cashier', 'reception', 'admin'], (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor')
      if (!Array.isArray(p.items) || !p.items.length || p.items.length > 50) fail('Xizmat tanlanmagan')
      const items = p.items.map((i) => {
        const s = need('services', i.serviceId, 'Xizmat')
        if (!s.active) fail(`${s.name} hozir faol emas`)
        return { name: s.name, price: s.price, qty: int(i.qty, 'Soni', { min: 1, max: 1000 }) }
      })
      return addInvoice(u, patient.id, items, 'service')
    }, true],
    'invoices.void': [['cashier', 'admin'], (u, p) => {
      const invoice = need('invoices', p.id, 'Hisob')
      if (invoice.paid > 0) fail("Avval to'langan pulni qaytaring")
      if (invoice.status === 'void') fail('Hisob allaqachon bekor qilingan')
      return store.update('invoices', invoice.id, { status: 'void' })
    }, true],
    'payments.create': [['cashier'], (u, p) => {
      const invoice = need('invoices', p.invoiceId, 'Hisob')
      if (invoice.status === 'void') fail('Bu hisob bekor qilingan')
      const refund = !!p.refund
      const amount = int(p.amount, 'Summa', { min: 1 })
      if (!refund && amount > invoice.total - invoice.paid) fail("Summa qarzdan ko'p")
      if (refund && amount > invoice.paid) fail("Summa to'langan puldan ko'p")
      const note = str(p.note, 'Qaytarish sababi', { required: refund })
      const signed = refund ? -amount : amount
      const paid = invoice.paid + signed
      const payment = store.insert('payments', {
        invoiceId: invoice.id, patientId: invoice.patientId, amount: signed, note,
        method: oneOf(p.method, METHODS, "To'lov turi"), cashierId: u.id, createdAt: now(),
      })
      store.update('invoices', invoice.id, { paid, status: invoice.total === 0 ? (paid ? 'paid' : 'void') : invoiceStatus(invoice.total, paid) })
      return payment
    }, true],
    'payments.list': [['cashier', 'ceo', 'admin'], (u, p) => {
      const users = nameMap('users'), patients = nameMap('patients')
      return store.all('payments', range(p).where).reverse()
        .map((x) => ({ ...x, patient: patients.get(x.patientId), cashier: users.get(x.cashierId) }))
    }],
    'expenses.list': [['cashier', 'ceo', 'admin'], (u, p) => {
      const users = nameMap('users')
      return store.all('expenses', range(p).where).reverse().map((x) => ({ ...x, author: users.get(x.createdBy) }))
    }],
    'expenses.create': [['cashier', 'ceo'], (u, p) => store.insert('expenses', {
      category: str(p.category, 'Turi', { required: true, max: 60 }), amount: int(p.amount, 'Summa', { min: 1 }),
      note: str(p.note, 'Izoh'), createdBy: u.id, createdAt: now(),
    }), true],

    // ---- Dashboardlar ----
    'stats.cards': [ALL, (u) => {
      const from = addDays(today(), -13), to = today()
      const stamp = { gte: from, lte: to + 'T23:59:59' }
      const visits = store.all('appointments', { date: { gte: from, lte: to }, ...(u.role === 'doctor' && { doctorId: u.id }) })
      const done = visits.filter((a) => a.status === 'done')
      const given = () => store.all('injections', { status: 'done', doneAt: stamp })
      const amounts = (rows) => rows.map((r) => [r.createdAt.slice(0, 10), r.amount])
      const payments = () => store.all('payments', { createdAt: stamp })
      const cards = {
        patients: () => trend('patients', ones(store.all('patients', { createdAt: stamp }), 'createdAt')),
        visits: () => trend('visits', ones(visits.filter((a) => a.status !== 'cancelled'), 'date')),
        done: () => trend('done', ones(done, 'date')),
        cancelled: () => trend('cancelled', ones(visits.filter((a) => a.status === 'cancelled'), 'date')),
        injections: () => trend('injections', ones(given(), 'doneAt')),
        mine: () => trend('mine', ones(given().filter((d) => d.doneBy === u.id), 'doneAt')),
        courses: () => trend('courses', ones(store.all('prescriptions', { doctorId: u.id, createdAt: stamp }), 'createdAt')),
        records: () => trend('records', ones(store.all('records', { doctorId: u.id, createdAt: stamp }), 'createdAt')),
        income: () => trend('income', amounts(payments()), true),
        cash: () => trend('cash', amounts(payments().filter((p) => p.method === 'cash')), true),
        payments: () => trend('payments', ones(payments(), 'createdAt')),
        expense: () => trend('expense', amounts(store.all('expenses', { createdAt: stamp })), true),
      }
      const keys = {
        admin: ['patients', 'visits', 'injections', 'income'], ceo: ['patients', 'visits', 'injections', 'income'],
        reception: ['patients', 'visits', 'done', 'cancelled'], doctor: ['visits', 'records', 'courses', 'done'],
        nurse: ['mine', 'injections'], cashier: ['income', 'cash', 'payments', 'expense'],
      }[u.role]
      return keys.map((k) => cards[k]())
    }],
    'stats.doctor': [['doctor'], (u) => {
      const from = addDays(today(), -13), to = today()
      const all = store.all('appointments', { doctorId: u.id })
      const recent = all.filter((a) => a.date >= from && a.date <= to)
      const courses = store.all('prescriptions', { doctorId: u.id })
      const daily = []
      for (let d = from; d <= to; d = addDays(d, 1)) {
        const on = recent.filter((a) => a.date === d)
        daily.push({ date: d, all: on.length, done: on.filter((a) => a.status === 'done').length })
      }
      return {
        daily, status: byStatus(recent), top: topPatients(all),
        totals: {
          patients: new Set(all.map((a) => a.patientId)).size, visits: all.filter((a) => a.status === 'done').length,
          upcoming: all.filter((a) => a.date > to && a.status === 'waiting').length,
          records: store.all('records', { doctorId: u.id }).length, activeCourses: courses.filter((c) => c.status === 'active').length,
          finishedCourses: courses.filter((c) => c.status === 'done').length,
        },
      }
    }],
    'stats.summary': [['ceo', 'admin'], (u, p) => {
      const { from, to, where } = range(p)
      const payments = store.all('payments', where), expenses = store.all('expenses', where)
      const appointments = store.all('appointments', { date: { gte: from, lte: to } })
      const doses = store.all('injections', { dueAt: { gte: from, lte: to + 'T23:59:59' } })
      const invoices = new Map(store.all('invoices').map((i) => [i.id, i]))
      const daily = []
      for (let d = from; d <= to; d = addDays(d, 1)) {
        const on = (r) => r.createdAt.slice(0, 10) === d
        const visits = byStatus(appointments.filter((a) => a.date === d))
        daily.push({
          date: d, income: sum(payments.filter(on)), expense: sum(expenses.filter(on)),
          done: visits.done, waiting: visits.waiting + visits.in_progress, cancelled: visits.cancelled,
        })
      }
      const methods = Object.keys(METHODS).map((m) => ({ key: m, amount: sum(payments.filter((x) => x.method === m)) }))
      const doctors = store.all('users', { role: 'doctor' }).map((d) => ({
        id: d.id, name: d.name, specialty: d.specialty || 'Boshqa', active: d.active,
        visits: appointments.filter((a) => a.doctorId === d.id && a.status === 'done').length,
        income: sum(payments.filter((x) => invoices.get(x.invoiceId)?.doctorId === d.id)),
      })).sort((a, b) => b.income - a.income)
      const nurses = store.all('users', { role: 'nurse' }).map((n) => {
        const own = doses.filter((x) => x.doneBy === n.id && x.status === 'done')
        return {
          id: n.id, name: n.name, done: own.length,
          late: own.filter((x) => x.doneAt > addMinutes(x.dueAt, OVERDUE_AFTER)).length,
        }
      })
      const income = sum(payments), expense = sum(expenses)
      const departments = Object.entries(Object.groupBy(doctors, (d) => d.specialty)).map(([name, list]) => ({ name, visits: sum(list, 'visits') }))
        .sort((a, b) => b.visits - a.visits)
      const sources = { appointment: 'Doktor qabuli', injection: 'Ukollar', service: 'Tahlil va xizmatlar' }
      const treatments = Object.entries(sources).map(([key, name]) => {
        const own = payments.filter((x) => invoices.get(x.invoiceId)?.source === key)
        return { key, name, count: new Set(own.map((x) => x.invoiceId)).size, amount: sum(own) }
      })
      const names = nameMap('patients')
      const latest = payments.slice(-5).reverse().map((x) => ({ id: x.id, invoiceId: x.invoiceId, patient: names.get(x.patientId), method: x.method, amount: x.amount, createdAt: x.createdAt }))
      return {
        income, expense, profit: income - expense, daily, methods, doctors, nurses, departments, treatments, latest,
        status: byStatus(appointments), top: topPatients(appointments),
        debt: [...invoices.values()].filter((i) => ['unpaid', 'partial'].includes(i.status)).reduce((s, i) => s + i.total - i.paid, 0),
        newPatients: store.all('patients', where).length,
        visits: appointments.filter((a) => a.status !== 'cancelled').length,
        cancelled: appointments.filter((a) => a.status === 'cancelled').length,
        doses: { done: doses.filter((x) => x.status === 'done').length, skipped: doses.filter((x) => x.status === 'skipped').length },
      }
    }],

    // ---- Xodimlar, xizmatlar, sozlamalar ----
    'users.list': [['admin', 'ceo'], () => store.all('users').map(publicUser)],
    'users.create': [['admin', 'ceo'], (u, p) => publicUser(store.insert('users', { ...userFields(u, p), passHash: password(p.password), createdAt: now() })), true],
    'users.update': [['admin', 'ceo'], (u, p) => {
      const old = need('users', p.id, 'Xodim')
      const fields = userFields(u, p, old)
      if (old.role === 'admin' && old.active && (fields.role !== 'admin' || !fields.active) && byRole('admin').length === 1) fail("Oxirgi adminni o'chirib bo'lmaydi")
      if (p.password) fields.passHash = password(p.password)
      if (!fields.active || p.password || fields.role !== old.role) {
        store.remove('sessions', { userId: old.id })
      }
      return publicUser(store.update('users', old.id, fields))
    }, true],
    'services.save': [['admin', 'ceo'], (u, p) => {
      const fields = {
        name: str(p.name, 'Xizmat nomi', { required: true, max: 120 }), price: int(p.price, 'Narx'),
        category: oneOf(p.category, { service: 1, injection: 1, lab: 1 }, 'Turi'), active: p.active !== false,
      }
      if (!p.id) return store.insert('services', fields)
      need('services', p.id, 'Xizmat')
      return store.update('services', p.id, fields)
    }, true],
    'settings.save': [['admin', 'ceo'], (u, p) => {
      for (const key of ['clinicName', 'phone', 'address']) {
        const value = str(p[key], 'Sozlama', { max: 200 })
        const row = store.all('settings', { key })[0]
        if (row) store.update('settings', row.id, { value })
        else store.insert('settings', { key, value })
      }
    }, true],

    // ---- Dasturchi paneli ----
    'admin.system': [['admin'], () => ({
      ...info(), time: now(), sessions: store.all('sessions').filter((s) => s.expiresAt > now()).length,
      tables: Object.keys(SCHEMA).map((name) => ({ name, rows: store.count(name) })),
    })],
    'admin.rows': [['admin'], (u, p) => {
      const table = oneOf(p.table, SCHEMA, 'Jadval')
      const page = int(p.page ?? 0, 'Sahifa'), size = 25
      const hide = ['passHash', 'tokenHash']
      const rows = store.all(table).reverse()
      return {
        total: rows.length, size, columns: ['id', ...Object.keys(SCHEMA[table]).filter((c) => !hide.includes(c))],
        rows: rows.slice(page * size, (page + 1) * size).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !hide.includes(k)))),
      }
    }],
    'admin.audit': [['admin'], () => {
      const users = nameMap('users')
      return store.all('audit').slice(-300).reverse().map((a) => ({ ...a, user: users.get(a.userId) ?? '-' }))
    }],
    'admin.backup': [['admin'], () => ({
      app: 'med-soft', version: 1, createdAt: now(),
      tables: Object.fromEntries(Object.keys(SCHEMA).filter((t) => t !== 'sessions').map((t) => [t, store.all(t)])),
    }), true],
    'admin.restore': [['admin'], (u, p) => {
      const tables = p.backup?.app === 'med-soft' && p.backup.tables
      if (!tables || !Array.isArray(tables.users)) fail("Bu med-soft zaxira fayli emas")
      if (!tables.users.some((x) => x.role === 'admin' && x.active && x.passHash)) fail("Zaxirada faol admin yo'q")
      for (const name of Object.keys(SCHEMA)) {
        store.remove(name, {})
        if (name !== 'sessions') for (const row of tables[name] ?? []) store.insert(name, row)
      }
    }, true],
  }

  const sessionOf = (token) => {
    if (!token) return null
    const session = store.all('sessions', { tokenHash: auth.tokenHash(token) })[0]
    if (!session || session.expiresAt < now()) return null
    const user = store.get('users', session.userId)
    return user?.active ? { session, user } : null
  }
  const auditDetail = (p) => ['id', 'patientId', 'invoiceId', 'login', 'status', 'amount', 'drug', 'name', 'refund']
    .filter((k) => p[k] !== undefined && p[k] !== '').map((k) => `${k}: ${String(p[k]).slice(0, 80)}`).join(', ')
  const log = (userId, action, detail) => store.insert('audit', { userId, action, detail, createdAt: now() })

  return {
    login(login, pass) {
      return store.transaction(() => {
        const user = store.all('users', { login: String(login ?? '').trim().toLowerCase() })[0]
        const ok = auth.verify(String(pass ?? ''), user?.passHash)
        if (!user || !ok) fail("Login yoki parol noto'g'ri", 401)
        if (!user.active) fail('Hisobingiz bloklangan. Administratorga murojaat qiling', 403)
        for (const s of store.all('sessions', { userId: user.id })) if (s.expiresAt < now()) store.remove('sessions', { id: s.id })
        const token = auth.newToken()
        store.insert('sessions', { tokenHash: auth.tokenHash(token), userId: user.id, expiresAt: addMinutes(now(), SESSION_DAYS * 1440) })
        log(user.id, 'auth.login', '')
        return { token, user: publicUser(user) }
      })
    },
    logout(token) { if (token) store.transaction(() => store.remove('sessions', { tokenHash: auth.tokenHash(token) })) },
    call(token, action, params = {}) {
      const found = sessionOf(token) ?? fail('Tizimga kiring', 401)
      const [roles, run, writes] = Object.hasOwn(actions, action) ? actions[action] : fail("Bunday amal yo'q", 404)
      if (!roles.includes(found.user.role)) fail("Bu amal uchun ruxsatingiz yo'q", 403)
      if (!params || typeof params !== 'object' || Array.isArray(params)) fail("So'rov noto'g'ri")
      if (!writes && action !== 'notifications.read') return run(found.user, params, found.session)
      return store.transaction(() => {
        const result = run(found.user, params, found.session)
        if (writes) log(found.user.id, action, auditDetail(params))
        return result ?? null
      })
    },
    // Vaqti yaqinlashgan va kechikkan ukollar bo'yicha eslatma yuboradi. Doimiy ravishda chaqirib turiladi.
    tick() {
      const time = now()
      const due = store.all('injections', { status: 'pending', dueAt: { lte: addMinutes(time, REMIND_BEFORE) } }).filter((d) => d.reminded < 2)
      const todo = due.filter((d) => d.reminded < 1 || addMinutes(d.dueAt, OVERDUE_AFTER) <= time)
      if (!todo.length) return 0
      return store.transaction(() => {
        for (const d of todo) {
          const course = store.get('prescriptions', d.prescriptionId)
          const patient = store.get('patients', d.patientId)
          const late = addMinutes(d.dueAt, OVERDUE_AFTER) <= time
          const text = `${patient.name}: ${course.drug} ${course.dose}, soat ${d.dueAt.slice(11, 16)}`
          if (late) notify([...nursesFor(course), store.get('users', course.doctorId)], 'warning', 'Ukol kechikmoqda', text, `/patients/${patient.id}/injections`)
          else notify(nursesFor(course), 'injection', 'Ukol vaqti keldi', text, '/injections')
          store.update('injections', d.id, { reminded: late ? 2 : 1 })
        }
        return todo.length
      })
    },
  }
}
