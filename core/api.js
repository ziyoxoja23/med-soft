// Tizimning barcha qoidalari shu yerda: kim nima qila oladi, ukol jadvali, eslatmalar, hisob-kitob.
// Server (SQLite) va brauzerdagi demo aynan shu kodni ishlatadi.
import { APPT, INCOMES, KINDS, LEADS, METHODS, PAST, ROLES, ROOMS, ROUTES, SCHEMA, SOURCES, WARDS, FILES, FILE_LIMIT, FILE_TYPES } from './schema.js'
import { financeActions } from './finance.js'
import { visitBundle } from './fhir.js'
import { DEPARTMENTS, PANELS, fieldsOf, flagOf } from './specialties.js'
import { addDays, addMinutes, diffMinutes, now, today, weekday, epoch } from './time.js'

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
const DEVICE = ['sessions', 'pushes'] // qurilmaga bog'liq, zaxira nusxaga tushmaydi
// Brauzerlarning rasmiy xabar xizmatlari. Boshqa manzilga server so'rov yubormaydi.
const PUSH_HOSTS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/
const NUDGE = [0, 5, 10, 15] // ukol belgilanmasa, vaqti kelgach shu daqiqalarda telefonga eslatiladi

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
export const HELLO = { uz: 'Ukol vaqti keldi. Bemor:', ru: 'Пора делать укол. Пациент:', en: 'Injection time. Patient:' }
const UPLOADERS = ['doctor', 'nurse', 'lab', 'reception', 'admin'] // bemorga hujjat biriktira oladiganlar
const TASKERS = ['doctor', 'nurse', 'manager', 'ceo', 'admin'] // ishlar ro'yxati bilan ishlaydiganlar
const BOSSES = ['manager', 'ceo', 'admin'] // hamma ishni ko'radi va boshqaradi
const isMine = (u, task) => task.userId === u.id || (!task.userId && u.role === 'nurse')
const STORE = ['storekeeper', 'pharmacist', 'admin', 'ceo'] // ombor bilan ishlaydiganlar
const PEOPLE = ALL.filter((r) => r !== 'storekeeper') // omborchi bemorlar ro'yxatini ko'rmaydi
const LIMITED = ['cashier', 'accountant', 'pharmacist', 'lab'] // tibbiy ma'lumotni ko'rmaydigan lavozimlar
const DAY = 1440

export function createApi({ store, auth, info = () => ({}), changed = () => {} }) {
  const publicUser = (u) => u && { id: u.id, name: u.name, login: u.login, role: u.role, specialty: u.specialty, department: u.department, room: u.room, phone: u.phone, price: u.price, active: u.active, workDays: u.workDays }
  const need = (table, id, label) => store.get(table, id) ?? fail(`${label} topilmadi`, 404)
  const nameMap = (table) => new Map(store.all(table).map((r) => [r.id, r.name]))
  const activeUser = (id, role, label) => {
    const user = store.get('users', id)
    return user?.active && user.role === role ? user : fail(`${label} topilmadi`)
  }
  const onDuty = (user, day) => store.all('attendance', { userId: user.id, date: day }).at(-1)?.here ?? (!user.workDays?.length || user.workDays.includes(weekday(day)))
  const notify = (users, type, title, body, link) => {
    for (const u of users) if (u?.active) store.insert('notifications', { userId: u.id, type, title, body, link, read: false, createdAt: now() })
  }
  const byRole = (role) => store.all('users', { role, active: true })
  // Smenadagi hamshiralar. Tunda, soat 8 gacha, kechagi smena ham ishda hisoblanadi.
  // Smenada hech kim belgilanmagan bo'lsa, ukol eslatmasiz qolmasligi uchun hammaga boradi.
  const shiftNurses = () => {
    const all = byRole('nurse'), night = now().slice(11, 13) < '08'
    const here = all.filter((n) => onDuty(n, today()) || (night && onDuty(n, addDays(today(), -1))))
    return here.length ? here : all
  }
  // Kun bemorlari: palatada yotganlar, shu kuni ukoli borlar va CEO qo'shganlar.
  const shiftPatients = (day) => {
    const stays = store.all('stays', { status: 'active' }), wards = nameMap('wards')
    const rows = new Map(store.all('shiftPatients', { date: day }).map((x) => [x.patientId, x]))
    const doses = store.all('injections', { dueAt: { gte: day, lte: day + 'T23:59:59' } }).filter((d) => d.status !== 'cancelled')
    return [...new Set([...stays.filter((s) => s.admittedAt.slice(0, 10) <= day).map((s) => s.patientId), ...doses.map((d) => d.patientId), ...rows.keys()])].map((id) => {
      const p = store.get('patients', id), stay = stays.find((s) => s.patientId === id), row = rows.get(id)
      return { id, name: p.name, cardNo: p.cardNo, allergies: p.allergies, place: stay ? `${wards.get(stay.wardId)}, ${stay.bed}-joy` : '', stayDoctorId: stay?.doctorId ?? null, doses: doses.filter((d) => d.patientId === id).length, nurseId: row?.nurseId ?? null, doctorId: row?.doctorId ?? null }
    }).sort((a, b) => (a.place ? 0 : 1) - (b.place ? 0 : 1) || a.place.localeCompare(b.place) || a.name.localeCompare(b.name))
  }
  const putShift = (u, day, patientId, nurseId, doctorId) => {
    store.remove('shiftPatients', { date: day, patientId })
    return store.insert('shiftPatients', { date: day, patientId, nurseId, doctorId, createdBy: u.id, createdAt: now() })
  }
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
    pinfl: !p.pinfl || /^\d{14}$/.test(String(p.pinfl).trim()) ? String(p.pinfl ?? '').trim() : fail("JShShIR 14 ta raqamdan iborat. Bilmasangiz, bo'sh qoldiring"),
  })
  const patientView = (user, p) => (LIMITED.includes(user.role)
    ? { id: p.id, cardNo: p.cardNo, name: p.name, phone: p.phone, ...(user.role === 'pharmacist' && { allergies: p.allergies }) }
    : p)
  const recordFields = (p) => ({
    complaint: str(p.complaint, 'Shikoyat', { required: true, max: 4000 }),
    diagnosis: str(p.diagnosis, 'Tashxis', { required: true, max: 2000 }),
    icd: str(p.icd, 'MKB-10 kodi', { max: 20 }), pressure: str(p.pressure, 'Bosim', { max: 20 }),
    temperature: str(p.temperature, 'Harorat', { max: 10 }), pulse: str(p.pulse, 'Puls', { max: 10 }),
    weight: str(p.weight, 'Vazn', { max: 10 }), treatment: str(p.treatment, 'Davolash', { max: 4000 }),
    notes: str(p.notes, 'Izoh', { max: 4000 }), department: p.department ? oneOf(p.department, DEPARTMENTS, "Yo'nalish") : '',
    extra: Object.fromEntries(fieldsOf(p.department).map(([key, label]) => [key, str(p.extra?.[key], label, { max: 1000 })]).filter(([, v]) => v)),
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
        nurse: users.get(c.nurseId) ?? null, walkIn: !!c.walkIn, doctor: users.get(c.doctorId) ?? (c.prescriber || "ko'rsatilmagan"), doneByName: users.get(i.doneBy) ?? null,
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
      return { ...a, patient: p.name, cardNo: p.cardNo, phone: p.phone, doctor: users.get(a.doctorId)?.name, specialty: users.get(a.doctorId)?.specialty, fee: invoice?.total ?? null, paid: invoice ? invoice.status : null, doctorHere: onDuty(users.get(a.doctorId), a.date) }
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
  // Palatalar: 24 soat bir kun hisoblanadi. Boshqa palataga o'tganda to'liq kunlar eski narxda qoladi.
  const roomKind = (w) => w.kind || 'ward'
  const roomFields = (p, old) => {
    const kind = oneOf(p.kind, ROOMS, 'Xona turi'), ward = kind === 'ward', end = ward ? 'palata' : 'xona'
    let name = str(p.name, 'Xona nomi', { required: true, max: 60 })
    if (/^\d+$/.test(name)) name = `${name}-${end}`
    // 5-xona palata bo'lsa, nomi 5-palata bo'ladi va aksincha.
    else if (old && roomKind(old) !== kind && name === old.name) name = name.replace(/^(\d+)-(xona|palata)$/, `$1-${end}`)
    return {
      name, kind, floor: str(p.floor, 'Qavat', { max: 20 }), active: p.active !== false, type: ward ? oneOf(p.type, WARDS, 'Turi') : old?.type ?? '',
      beds: ward ? int(p.beds, 'Joylar soni', { min: 1, max: 100 }) : 0, price: ward ? int(p.price || 0, 'Narx') : old?.price ?? 0,
    }
  }
  const staffRoom = (value) => {
    const name = str(value, 'Xona', { max: 60 }), room = name && store.all('wards', { name })[0]
    if (name && (!room || roomKind(room) === 'ward')) fail("Bunday xona yo'q. Avval Xonalar bo'limida qo'shing")
    return name
  }
  // Eski bazada xona faqat xodim kartasida yozilgan edi: har biri uchun xona ochiladi.
  store.transaction(() => {
    for (const x of store.all('users').filter((x) => x.room)) {
      const name = /^\d+$/.test(x.room) ? `${x.room}-xona` : x.room, room = store.all('wards', { name })[0]
      if (!room) store.insert('wards', { name, kind: x.role === 'doctor' ? 'doctor' : 'other', type: '', floor: '', beds: 0, price: 0, active: true })
      if (name !== x.room) store.update('users', x.id, { room: name })
    }
  })
  const segment = (ward, days) => ({ name: `Palata: ${ward.name}`, price: ward.price, qty: days })
  const stayItems = (stay) => {
    const days = Math.max(Math.ceil(diffMinutes(now(), stay.since) / DAY), stay.charges.length ? 0 : 1)
    return [...stay.charges, ...(days ? [segment(store.get('wards', stay.wardId), days)] : [])]
  }
  const total = (items) => items.reduce((s, i) => s + i.price * i.qty, 0)
  const freeBed = (wardId, bed) => {
    const ward = need('wards', wardId, 'Palata')
    if (roomKind(ward) !== 'ward') fail('Bu xona palata emas')
    if (!ward.active) fail('Bu palata yopilgan')
    const at = int(bed, "Joy", { min: 1 })
    if (at > ward.beds) fail("Bu palatada bunday joy yo'q")
    if (store.all('stays', { wardId: ward.id, status: 'active' }).some((s) => s.bed === at)) fail('Bu joy band. Boshqa joy tanlang', 409)
    return { ward, bed: at }
  }
  const activeStay = (id) => {
    const stay = need('stays', id, 'Bemor')
    return stay.status === 'active' ? stay : fail('Bemor allaqachon chiqarilgan', 409)
  }

  // Apteka: qoldiq faqat shu yerda o'zgaradi va har bir o'zgarish tarixga yoziladi.
  const moveStock = (user, product, type, qty, extra = {}) => {
    const left = product.qty + qty
    if (left < 0) fail(`${product.name}: aptekada faqat ${product.qty} ${product.unit} bor`)
    store.update('products', product.id, { qty: left })
    if (product.qty > product.minQty && left <= product.minQty) {
      notify([...byRole('pharmacist'), ...byRole('ceo')], 'stock', 'Dori tugayapti', `${product.name}: ${left} ${product.unit} qoldi`, '/pharmacy')
      notify(byRole('storekeeper'), 'stock', 'Aptekada dori tugayapti', `${product.name}: ${left} ${product.unit} qoldi`, '/store')
    }
    return store.insert('stockMoves', { productId: product.id, type, qty, left, note: '', createdBy: user.id, createdAt: now(), ...extra })
  }
  // Ombor: har bir kirim alohida partiya. Muddati eng yaqin partiya birinchi ketadi.
  const lotsOf = (id) => store.all('lots', { productId: id }).sort((a, b) => (a.expires || '9999').localeCompare(b.expires || '9999') || a.id - b.id)
  const sumQty = (rows) => rows.reduce((n, x) => n + x.qty, 0)
  const addLot = (u, product, qty, { expires = '', cost = 0, supplier = '', ...extra }) => {
    store.insert('lots', { productId: product.id, qty, expires, cost, supplier, createdAt: now() })
    if (cost) store.update('products', product.id, { cost })
    return store.insert('stockMoves', { productId: product.id, place: 'store', type: 'in', qty, left: sumQty(lotsOf(product.id)), party: supplier, cost, note: '', createdBy: u.id, createdAt: now(), ...extra })
  }
  // Muddati o'tgan partiya aptekaga ham, bo'limga ham berilmaydi: uni faqat hisobdan chiqarish mumkin.
  const takeLots = (u, product, type, qty, extra = {}) => {
    const all = lotsOf(product.id), usable = ['shop', 'place'].includes(type) ? all.filter((l) => !l.expires || l.expires >= today()) : all
    const before = sumQty(all), have = sumQty(usable)
    if (have < qty) fail(have < before ? `${product.name}: omborda muddati o'tmagani ${have} ${product.unit}` : `${product.name}: omborda faqat ${have} ${product.unit} bor`)
    const taken = []
    for (let rest = qty, i = 0; rest > 0; i++) {
      const lot = usable[i], n = Math.min(rest, lot.qty)
      if (n === lot.qty) store.remove('lots', { id: lot.id }); else store.update('lots', lot.id, { qty: lot.qty - n })
      taken.push({ ...lot, qty: n }); rest -= n
    }
    const left = before - qty
    store.insert('stockMoves', { productId: product.id, place: 'store', type, qty: -qty, left, party: '', note: '', cost: Math.round(taken.reduce((n, l) => n + l.cost * l.qty, 0) / qty), createdBy: u.id, createdAt: now(), ...extra })
    if (product.minStock && before > product.minStock && left <= product.minStock) notify([...byRole('storekeeper'), ...byRole('ceo')], 'stock', 'Omborda tugayapti', `${product.name}: ${left} ${product.unit} qoldi`, '/store')
    return taken
  }
  // Qatorlar: [{ productId, qty, ... }] bitta hujjatda bitta mahsulot bir marta
  const stockLines = (items) => {
    if (!Array.isArray(items) || !items.length || items.length > 100) fail('Mahsulot tanlanmagan')
    if (new Set(items.map((i) => Number(i.productId))).size !== items.length) fail('Bitta mahsulot ikki marta yozilgan')
    return items.map((i) => ({ ...i, product: need('products', i.productId, 'Mahsulot'), qty: int(i.qty, 'Soni', { min: 1, max: 1e6 }) }))
  }
  const createVisit = (u, patient, p, day, at) => {
    const doctor = activeUser(p.doctorId, 'doctor', 'Doktor')
    if (!onDuty(doctor, day)) fail(`${doctor.name} bu kuni ishlamaydi. Boshqa doktor yoki kunni tanlang`)
    const invoice = doctor.price > 0
      ? addInvoice(u, patient.id, [{ name: `Qabul: ${doctor.specialty || doctor.name}`, price: doctor.price, qty: 1 }], 'appointment', doctor.id)
      : null
    const row = store.insert('appointments', {
      patientId: patient.id, doctorId: doctor.id, date: day, time: at, reason: str(p.reason, 'Sabab'),
      status: 'waiting', invoiceId: invoice?.id ?? null, createdBy: u.id, createdAt: now(),
    })
    notify([doctor], 'appointment', 'Yangi qabul', `${patient.name}, ${day} soat ${at}`, '/appointments')
    return row
  }
  const createPatient = (u, p) => {
    const row = store.insert('patients', { ...patientFields(p), createdAt: now(), createdBy: u.id })
    return store.update('patients', row.id, { cardNo: `MS-${String(row.id).padStart(5, '0')}` })
  }
  // Laborant faqat buyurtmaga biriktirilgan, qabulxona faqat o'zi yuklagan hujjatni ko'radi.
  const filesFor = (user, where) => {
    const users = nameMap('users')
    return store.all('files', where).reverse()
      .filter((f) => CLINICAL.includes(user.role) || f.createdBy === user.id || (user.role === 'lab' && f.orderId))
      .map(({ key, ...f }) => ({ ...f, author: users.get(f.createdBy), mine: f.createdBy === user.id || user.role === 'admin' }))
  }
  const createCourse = (u, patient, p, more = {}) => {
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
      ? addInvoice(u, patient.id, [{ name: `${service.name}: ${drug}`, price: service.price, qty: count }], 'injection', more.walkIn ? null : u.id) : null
    const course = store.insert('prescriptions', {
      patientId: patient.id, doctorId: more.walkIn ? null : u.id, nurseId: nurse?.id ?? null, serviceId: service?.id ?? null, invoiceId: invoice?.id ?? null,
      drug, dose, route, times, days, startDate, note: str(p.note, 'Izoh'), status: 'active', createdAt: now(), createdBy: u.id, ...more,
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
    if (more.walkIn) notify(shiftNurses(), 'injection', "Ko'chadan ukolga keldi", `${patient.name}: ${drug} ${dose}`, `/patients/${patient.id}/injections`)
    else notify(nursesFor(course), 'injection', 'Yangi ukol tayinlandi', `${patient.name}: ${drug} ${dose}, kuniga ${times.length} mahal, ${days} kun`, `/patients/${patient.id}/injections`)
    return course
  }
  const busy = (doctorId, day, at) => store.all('appointments', { doctorId, date: day }).some((a) => a.time === at && a.status !== 'cancelled')
  const sum = (rows, key = 'amount') => rows.reduce((s, r) => s + r[key], 0)

  const workDays = (value) => {
    if (!Array.isArray(value) || !value.length) fail('Kamida bitta ish kunini belgilang')
    return [...new Set(value.map((d) => int(d, 'Ish kunlari', { min: 1, max: 7 })))].sort()
  }
  // Rasm brauzerda kichraytirib yuboriladi. Boshqa ko'rinishdagi matn qabul qilinmaydi.
  const photo = (value, old) => (!value ? '' : value === old?.photo || (String(value).length <= 90_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)) ? String(value) : fail("Rasm noto'g'ri yoki juda katta"))
  const userFields = (actor, p, old) => {
    const role = oneOf(p.role, ROLES, 'Lavozim')
    if (actor.role !== 'admin' && (role === 'admin' || old?.role === 'admin')) fail("Admin hisobini faqat admin o'zgartira oladi", 403)
    const login = str(p.login, 'Login', { required: true, max: 40 }).toLowerCase()
    if (!/^[a-z0-9._-]{3,40}$/.test(login)) fail("Login kamida 3 ta lotin harfi yoki raqamdan iborat bo'lsin")
    if (store.all('users', { login }).some((u) => u.id !== old?.id)) fail('Bu login band')
    return {
      name: str(p.name, 'Ism', { required: true, max: 120 }), login, role,
      specialty: str(p.specialty, 'Mutaxassislik', { max: 80 }), department: p.department ? oneOf(p.department, DEPARTMENTS, "Yo'nalish") : '', room: staffRoom(p.room),
      phone: str(p.phone, 'Telefon', { max: 30 }), price: int(p.price || 0, 'Qabul narxi'), active: p.active !== false,
      photo: p.photo === undefined ? old?.photo ?? '' : photo(p.photo, old),
      workDays: !['doctor', 'nurse'].includes(role) ? null : p.workDays === undefined ? old?.workDays ?? null : p.workDays === null ? null : workDays(p.workDays),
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
      .map(({ id, name, role, specialty, department, room, price }) => ({ id, name, role, specialty, department, room, price }))],
    'staff.photos': [ALL, () => Object.fromEntries(store.all('users').filter((x) => x.photo).map((x) => [x.name, x.photo]))],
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
    'patients.list': [PEOPLE, (u, p) => {
      const q = str(p.q, 'Qidiruv', { max: 100 }).toLowerCase()
      const digits = q.replace(/\D/g, '')
      const lastVisit = new Map()
      if (!LIMITED.includes(u.role)) for (const a of store.all('appointments', { status: 'done' })) if (a.date > (lastVisit.get(a.patientId) ?? '')) lastVisit.set(a.patientId, a.date)
      return store.all('patients')
        .filter((x) => !q || x.name.toLowerCase().includes(q) || x.cardNo.toLowerCase().includes(q)
          || (digits.length > 2 && x.phone.replace(/\D/g, '').includes(digits)))
        .reverse().slice(0, 200).map((x) => ({ ...patientView(u, x), ...(!LIMITED.includes(u.role) && { lastVisit: lastVisit.get(x.id) ?? null }) }))
    }],
    // Mijozlar bazasi: aloqa va hisob-kitob, tibbiy ma'lumotsiz.
    'clients.list': [['reception', 'manager', 'ceo', 'admin'], () => {
      const group = (table) => Map.groupBy(store.all(table), (r) => r.patientId)
      const visits = group('appointments'), invoices = group('invoices'), payments = group('payments'), users = nameMap('users')
      return store.all('patients').reverse().map((x) => {
        const own = visits.get(x.id) ?? [], done = own.filter((a) => a.status === 'done').sort((a, b) => b.date.localeCompare(a.date))
        const next = own.filter((a) => a.status === 'waiting' && a.date >= today()).map((a) => a.date).sort()[0]
        return {
          id: x.id, name: x.name, cardNo: x.cardNo, phone: x.phone, address: x.address, birth: x.birth, createdAt: x.createdAt,
          visits: done.length, lastVisit: done[0]?.date ?? null, doctor: done[0] ? users.get(done[0].doctorId) : null, nextVisit: next ?? null,
          spent: sum(payments.get(x.id) ?? []), debt: (invoices.get(x.id) ?? []).filter((i) => ['unpaid', 'partial'].includes(i.status)).reduce((s, i) => s + i.total - i.paid, 0),
        }
      })
    }],
    'patients.get': [PEOPLE, (u, p) => {
      const patient = need('patients', p.id, 'Bemor')
      const out = { patient: patientView(u, patient) }
      const users = nameMap('users')
      const withDoctor = (r) => ({ ...r, doctor: users.get(r.doctorId) ?? (r.prescriber || "ko'rsatilmagan"), nurse: users.get(r.nurseId) ?? null })
      if (CLINICAL.includes(u.role)) out.records = store.all('records', { patientId: patient.id }).reverse().map(withDoctor)
      if ([...CLINICAL, 'reception'].includes(u.role)) {
        out.prescriptions = store.all('prescriptions', { patientId: patient.id }).reverse().map(withDoctor)
        out.injections = injectionViews(store.all('injections', { patientId: patient.id }))
        out.appointments = appointmentViews(store.all('appointments', { patientId: patient.id })).reverse()
        const stay = store.all('stays', { patientId: patient.id, status: 'active' })[0]
        out.stay = stay ? { ...stay, ward: store.get('wards', stay.wardId).name } : null
        out.stays = store.all('stays', { patientId: patient.id }).reverse().map((s) => withDoctor({ ...s, ward: store.get('wards', s.wardId).name }))
      }
      if (UPLOADERS.includes(u.role)) out.files = filesFor(u, { patientId: patient.id })
      if (CLINICAL.includes(u.role)) {
        out.orders = store.all('orders', { patientId: patient.id }).reverse().map((o) => ({ ...withDoctor(o), doneByName: users.get(o.doneBy) ?? null }))
        out.past = store.all('pastHistory', { patientId: patient.id }).reverse().map((h) => ({ ...h, author: users.get(h.createdBy) }))
        out.medicines = store.all('stockMoves', { patientId: patient.id }).filter((m) => ['sale', 'return'].includes(m.type)).reverse()
          .map((m) => { const x = store.get('products', m.productId); return { id: m.id, type: m.type, name: x.name, unit: x.unit, qty: Math.abs(m.qty), createdAt: m.createdAt } })
      }
      if (['cashier', 'accountant', 'reception', 'ceo', 'admin'].includes(u.role)) out.invoices = invoiceViews(store.all('invoices', { patientId: patient.id }))
      return out
    }],
    'patients.create': [['reception', 'doctor', 'admin'], createPatient, true],
    'patients.update': [['reception', 'doctor', 'admin'], (u, p) => {
      need('patients', p.id, 'Bemor')
      return store.update('patients', p.id, patientFields(p))
    }, true],

    // Allergiyani hamshira ham yozadi: ukol paytida aniqlanishi mumkin.
    'patients.allergies': [['reception', 'doctor', 'nurse', 'admin'], (u, p) => {
      const patient = need('patients', p.id, 'Bemor')
      return store.update('patients', patient.id, { allergies: str(p.allergies, 'Allergiya') })
    }, true],

    // ---- Doktorlarning ish kuni ----
    'doctors.day': [['reception', 'admin', 'ceo'], (u, p) => {
      const day = date(p.date, 'Sana')
      const visits = store.all('appointments', { date: day })
      return store.all('users', { role: 'doctor', active: true }).map((d) => {
        const own = visits.filter((a) => a.doctorId === d.id)
        return {
          id: d.id, name: d.name, specialty: d.specialty, department: d.department, room: d.room, price: d.price, here: onDuty(d, day),
          waiting: own.filter((a) => a.status === 'waiting').length, busy: own.some((a) => a.status === 'in_progress'),
        }
      })
    }],
    'doctors.get': [['reception', 'admin', 'ceo'], (u, p) => {
      const d = need('users', p.id, 'Doktor')
      if (d.role !== 'doctor') fail('Doktor topilmadi', 404)
      const visits = store.all('appointments', { doctorId: d.id }), done = visits.filter((a) => a.status === 'done'), patients = new Map(store.all('patients').map((x) => [x.id, x]))
      return {
        id: d.id, name: d.name, specialty: d.specialty, room: d.room, phone: d.phone, price: d.price, active: d.active, here: onDuty(d, today()), workDays: d.workDays?.length ? d.workDays : [1, 2, 3, 4, 5, 6, 7], since: d.createdAt,
        done: done.length, people: new Set(done.map((a) => a.patientId)).size, waiting: visits.filter((a) => a.date === today() && a.status === 'waiting').length, top: topPatients(visits),
        visits: visits.toSorted((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)).slice(0, 50).map((a) => ({ id: a.id, date: a.date, time: a.time, reason: a.reason, status: a.status, patientId: a.patientId, patient: patients.get(a.patientId).name, phone: patients.get(a.patientId).phone })),
      }
    }],
    // Smenani CEO qo'yadi. Qabulxona faqat doktor kelgan yoki kelmaganini belgilaydi.
    'shifts.week': [['ceo', 'admin'], (u, p) => {
      const from = date(p.from, 'Sana'), days = Array.from({ length: 7 }, (_, i) => addDays(from, i))
      return [...byRole('nurse'), ...byRole('doctor')].map((x) => ({ id: x.id, name: x.name, role: x.role, specialty: x.specialty, days: days.map((d) => onDuty(x, d)) }))
    }],
    'shifts.day': [['ceo', 'admin'], (u, p) => {
      const day = date(p.date, 'Sana')
      const staff = (role) => byRole(role).map((x) => ({ id: x.id, name: x.name, specialty: x.specialty, here: onDuty(x, day) }))
      return { nurses: staff('nurse'), doctors: staff('doctor'), patients: shiftPatients(day) }
    }],
    'shifts.assign': [['ceo', 'admin'], (u, p) => {
      const day = date(p.date, 'Sana'), patient = need('patients', p.patientId, 'Bemor')
      if (day < today()) fail("O'tgan kunni o'zgartirib bo'lmaydi")
      const nurse = p.nurseId ? activeUser(p.nurseId, 'nurse', 'Hamshira') : null, doctor = p.doctorId ? activeUser(p.doctorId, 'doctor', 'Doktor') : null
      const old = store.all('shiftPatients', { date: day, patientId: patient.id })[0]
      for (const who of [nurse, doctor]) if (who && ![old?.nurseId, old?.doctorId].includes(who.id) && !onDuty(who, day)) fail(`${who.name} bu kuni ishda emas`)
      if (day === today()) notify([nurse?.id !== old?.nurseId && nurse, doctor?.id !== old?.doctorId && doctor].filter(Boolean), 'task', 'Smenangizga bemor biriktirildi', patient.name, `/patients/${patient.id}`)
      return putShift(u, day, patient.id, nurse?.id ?? null, doctor?.id ?? null)
    }, true],
    // Biriktirilmagan bemorlarni ishdagilarga teng bo'ladi. Palatadagi bemorga avval o'z doktori qo'yiladi.
    'shifts.split': [['ceo', 'admin'], (u, p) => {
      const day = date(p.date, 'Sana')
      if (day < today()) fail("O'tgan kunni o'zgartirib bo'lmaydi")
      const nurses = byRole('nurse').filter((x) => onDuty(x, day)), doctors = byRole('doctor').filter((x) => onDuty(x, day))
      if (!nurses.length && !doctors.length) fail("Bu kuni ishda hech kim yo'q")
      const rows = shiftPatients(day), load = new Map([...nurses, ...doctors].map((x) => [x.id, rows.filter((r) => r.nurseId === x.id || r.doctorId === x.id).length])), added = new Map()
      const take = (x) => { if (!x) return null; load.set(x.id, load.get(x.id) + 1); added.set(x, (added.get(x) ?? 0) + 1); return x.id }
      const least = (team) => team.toSorted((a, b) => load.get(a.id) - load.get(b.id))[0]
      for (const r of rows) {
        if (r.nurseId && r.doctorId) continue
        const nurseId = r.nurseId ?? take(least(nurses)), doctorId = r.doctorId ?? take(doctors.find((d) => d.id === r.stayDoctorId) ?? least(doctors))
        putShift(u, day, r.id, nurseId, doctorId)
      }
      if (day === today()) for (const [who, n] of added) notify([who], 'task', 'Smenangizga bemor biriktirildi', `${n} ta bemor`, '/')
      return { count: rows.length }
    }, true],
    // Doktor va hamshira o'z smenasidagi bemorlarini ko'radi. Tunda, soat 8 gacha, kechagi smena davom etadi.
    'shifts.mine': [['doctor', 'nurse'], (u) => {
      const key = u.role === 'nurse' ? 'nurseId' : 'doctorId', other = u.role === 'nurse' ? 'doctorId' : 'nurseId', users = nameMap('users')
      const of = (day) => shiftPatients(day).filter((r) => r[key] === u.id)
      const own = of(today()), rows = own.length || now().slice(11, 13) >= '08' ? own : of(addDays(today(), -1))
      return rows.map((r) => ({ id: r.id, name: r.name, place: r.place, allergies: r.allergies, doses: r.doses, partner: users.get(r[other]) ?? null }))
    }],
    'attendance.set': [['ceo', 'admin', 'reception'], (u, p) => {
      const user = store.get('users', p.userId), day = date(p.date, 'Sana')
      if (!user?.active || !['doctor', 'nurse'].includes(user.role)) fail('Xodim topilmadi')
      if (u.role === 'reception' && user.role !== 'doctor') fail("Hamshiralar smenasini CEO qo'yadi", 403)
      if (day < today()) fail("O'tgan kunni o'zgartirib bo'lmaydi")
      store.remove('attendance', { userId: user.id, date: day })
      return store.insert('attendance', { userId: user.id, date: day, here: p.here === true, createdBy: u.id, createdAt: now() })
    }, true],

    // ---- Navbat va qabul ----
    'appointments.list': [['reception', 'doctor', 'nurse', 'manager', 'admin', 'ceo'], (u, p) => {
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
      if (busy(doctor.id, day, at)) fail(`${doctor.name} soat ${at} da band. Boshqa vaqt tanlang`)
      return createVisit(u, patient, p, day, at)
    }, true],
    // Oldindan yozilmay, ko'rikka kelgan odam: kartasi yo'q bo'lsa ochiladi va hozirgi navbatga qo'yiladi.
    'appointments.walkIn': [['reception', 'admin'], (u, p) => {
      const patient = p.patientId ? need('patients', p.patientId, 'Bemor') : createPatient(u, p)
      let at = now()
      while (busy(Number(p.doctorId), at.slice(0, 10), at.slice(11, 16))) at = addMinutes(at, 1)
      return createVisit(u, patient, p, at.slice(0, 10), at.slice(11, 16))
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
      // O'zgargan varaqa DHP ga qayta yuborilishi kerak bo'ladi
      return store.update('records', p.id, { ...recordFields(p), updatedAt: now(), sync: '' })
    }, true],

    // ---- Ukol tayinlash va jadval ----
    'prescriptions.create': [['doctor'], (u, p) => createCourse(u, need('patients', p.patientId, 'Bemor'), p), true],
    // Ko'chadan faqat ukol olgani kelgan odam. Birinchi ukol hozir, shuning uchun smenadagi hamshiralarga eslatma o'sha zahoti boradi.
    'injections.walkIn': [['reception', 'nurse', 'admin'], (u, p) => {
      const patient = p.patientId ? need('patients', p.patientId, 'Bemor') : createPatient(u, p)
      if (!Array.isArray(p.times) || !p.times.length) fail('Ukol vaqtlarini kiriting')
      return createCourse(u, patient, { ...p, startDate: today(), times: [now().slice(11, 16), ...p.times.slice(1)], nurseId: null }, { walkIn: true, prescriber: str(p.prescriber, 'Shifokor', { max: 120 }) })
    }, true],
    'injections.walkIns': [['reception', 'nurse', 'admin'], (u, p) => {
      const day = date(p.date, 'Sana')
      const rows = store.all('injections', { dueAt: { gte: day, lte: day + 'T23:59:59' } }).filter((d) => d.status !== 'cancelled')
      return injectionViews(rows).filter((d) => d.walkIn).map((d) => {
        const course = store.get('prescriptions', d.prescriptionId), doses = store.all('injections', { prescriptionId: course.id }), invoice = course.invoiceId && store.get('invoices', course.invoiceId)
        return { id: d.id, courseId: course.id, active: course.status === 'active', patientId: d.patientId, patient: d.patient, phone: store.get('patients', d.patientId).phone, drug: d.drug, dose: d.dose, dueAt: d.dueAt, status: d.status, done: doses.filter((x) => x.status === 'done').length, all: doses.length, paid: invoice ? invoice.status : null }
      })
    }],
    'prescriptions.cancel': [['doctor', 'admin', 'reception'], (u, p) => {
      const course = need('prescriptions', p.id, 'Ukol kursi')
      if (u.role === 'reception' && !course.walkIn) fail("Kursni faqat tayinlagan doktor to'xtata oladi", 403)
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
    // Vaqti kelgan, hali belgilanmagan ukollar: smenadagi hamshirada jiringlaydi.
    'injections.alarm': [['nurse'], (u) => {
      const time = now()
      const duty = onDuty(u, today()), rings = shiftNurses().some((n) => n.id === u.id)
      const rows = rings ? store.all('injections', { status: 'pending', dueAt: { gte: addMinutes(time, -12 * 60), lte: time } }) : []
      const stays = new Map(store.all('stays', { status: 'active' }).map((x) => [x.patientId, x])), wards = nameMap('wards')
      return { duty, rings, doses: injectionViews(rows).sort((a, b) => a.dueAt.localeCompare(b.dueAt)).map((d) => { const x = stays.get(d.patientId); return { ...d, ward: x ? wards.get(x.wardId) : null, bed: x?.bed ?? null } }) }
    }],
    // Mobil ilova: yopiq turganda ham jiringlashi uchun bir kunlik ukol jadvalini va o'qilmagan xabarlarni oladi.
    'app.sync': [['nurse', 'doctor'], (u) => {
      const time = now(), nurse = u.role === 'nurse'
      const rings = nurse && shiftNurses().some((n) => n.id === u.id)
      const rows = rings ? store.all('injections', { status: 'pending', dueAt: { gte: addMinutes(time, -12 * 60), lte: addMinutes(time, 24 * 60) } }) : []
      const stays = new Map(store.all('stays', { status: 'active' }).map((x) => [x.patientId, x])), wards = nameMap('wards')
      const place = (id) => { const x = stays.get(id); return x ? `${wards.get(x.wardId)}, ${x.bed}-joy` : '' }
      return {
        role: u.role, rings,
        doses: injectionViews(rows).sort((a, b) => a.dueAt.localeCompare(b.dueAt)).map((d) => ({ id: d.id, patientId: d.patientId, at: epoch(d.dueAt), hour: d.dueAt.slice(11, 16), patient: d.patient, what: `${d.drug}, ${d.dose}`, place: place(d.patientId) || (d.walkIn ? "Ko'chadan kelgan" : ''), allergies: d.allergies || '' })),
        // Ukol vaqti hamshirada budilnik bo'lib jiringlaydi, shuning uchun u haqdagi xabar takrorlanmaydi.
        notices: store.all('notifications', { userId: u.id, read: false }).filter((n) => !nurse || !(n.type === 'injection' || n.title === 'Ukol kechikmoqda')).slice(-10).map((n) => ({ id: n.id, title: n.title, body: n.body })),
      }
    }],
    // Bosh ekranga o'rnatilgan veb-ilova: shu telefonga yopiq turganda ham eslatma boradi. Bitta telefon faqat oxirgi kirgan xodimniki.
    'push.save': [['nurse', 'doctor'], (u, p) => {
      let url, site
      try { url = new URL(p.endpoint); site = new URL(p.origin) } catch { fail("So'rov noto'g'ri") }
      if (url.protocol !== 'https:' || url.port || !PUSH_HOSTS.test(url.hostname) || url.href.length > 1000) fail('Bu brauzer eslatmasi qo\'llanmaydi')
      store.remove('pushes', { endpoint: url.href })
      for (const old of store.all('pushes', { userId: u.id }).slice(0, -9)) store.remove('pushes', { id: old.id })
      store.insert('pushes', { userId: u.id, endpoint: url.href, origin: site.origin.slice(0, 200), createdAt: now() })
      return true
    }, true],
    'push.remove': [ALL, (u, p) => { store.remove('pushes', { userId: u.id, endpoint: str(p.endpoint, 'Manzil', { required: true, max: 1000 }) }); return true }, true],
    // Ovozda o'qiladigan matn. Faqat bazadagi ism yoki tayyor ibora: istalgan matnni o'qitib bo'lmaydi.
    'voice.text': [['nurse'], (u, p) => {
      if (p.hello) return { text: HELLO[oneOf(p.hello, HELLO, 'Til')], lang: p.hello }
      return { text: p.self ? u.name : need('patients', p.patientId, 'Bemor').name, lang: 'uz' }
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
    // Adashib bosilgan "Qildim"ni shu hamshiraning o'zi 10 daqiqa ichida qaytara oladi.
    'injections.unmark': [['nurse'], (u, p) => {
      const dose = need('injections', p.id, 'Ukol')
      if (dose.status !== 'done' || dose.doneBy !== u.id || dose.doneAt < addMinutes(now(), -10)) fail("Bu belgini endi qaytarib bo'lmaydi", 409)
      const course = store.get('prescriptions', dose.prescriptionId)
      if (course.status === 'done') {
        store.update('prescriptions', course.id, { status: 'active' })
        const patient = store.get('patients', dose.patientId)
        notify([store.get('users', course.doctorId)], 'info', 'Ukol belgisi qaytarildi', `${patient.name}: ${course.drug}`, `/patients/${patient.id}/injections`)
      }
      return store.update('injections', dose.id, { status: 'pending', note: '', doneAt: null, doneBy: null })
    }, true],

    // ---- Kassa ----
    'invoices.list': [['cashier', 'accountant', 'reception', 'ceo', 'admin'], (u, p) => {
      const rows = p.status === 'open'
        ? store.all('invoices').filter((i) => ['unpaid', 'partial'].includes(i.status) || i.paid > i.total)
        : store.all('invoices', range(p).where)
      return invoiceViews(rows)
    }],
    'invoices.get': [['cashier', 'accountant', 'reception', 'ceo', 'admin'], (u, p) => {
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
      // Aptekadan berilgan mahsulotlar omborga qaytadi.
      for (const m of store.all('stockMoves', { invoiceId: invoice.id, type: 'sale' })) {
        moveStock(u, store.get('products', m.productId), 'return', -m.qty, { patientId: m.patientId, invoiceId: invoice.id })
      }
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
    'payments.list': [['cashier', 'accountant', 'ceo', 'admin'], (u, p) => {
      const users = nameMap('users'), patients = nameMap('patients')
      return store.all('payments', range(p).where).reverse()
        .map((x) => ({ ...x, patient: patients.get(x.patientId), cashier: users.get(x.cashierId) }))
    }],
    ...financeActions({ store, tools: { ROLES, fail, str, int, oneOf, need, notify, byRole, nameMap, range } }),

    // ---- Bemorning avvalgi tarixi ----
    'history.add': [['doctor', 'nurse'], (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor')
      return store.insert('pastHistory', {
        patientId: patient.id, kind: oneOf(p.kind, PAST, 'Turi'), title: str(p.title, 'Nomi', { required: true, max: 300 }),
        period: str(p.period, 'Qachon', { max: 60 }), note: str(p.note, 'Izoh', { max: 2000 }), createdBy: u.id, createdAt: now(),
      })
    }, true],
    'history.remove': [['doctor', 'nurse'], (u, p) => {
      if (need('pastHistory', p.id, 'Yozuv').createdBy !== u.id) fail("Yozuvni faqat uni kiritgan xodim o'chira oladi", 403)
      store.remove('pastHistory', { id: Number(p.id) })
    }, true],

    // ---- Tahlil va tekshiruvlar ----
    'orders.create': [['doctor'], (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor')
      const ids = [...new Set((Array.isArray(p.serviceIds) ? p.serviceIds : []).map(Number))]
      if (!ids.length || ids.length > 20) fail('Tahlil tanlanmagan')
      const note = str(p.note, 'Izoh')
      const rows = ids.map((id) => {
        const s = need('services', id, 'Xizmat')
        if (!s.active || s.category === 'injection') fail(`${s.name} hozir faol emas`)
        const invoice = s.price > 0 ? addInvoice(u, patient.id, [{ name: s.name, price: s.price, qty: 1 }], 'lab', u.id) : null
        return store.insert('orders', { patientId: patient.id, doctorId: u.id, serviceId: s.id, invoiceId: invoice?.id ?? null, name: s.name, panel: s.panel || 'free', note, status: 'new', results: [], conclusion: '', createdAt: now() })
      })
      notify(byRole('lab'), 'lab', 'Yangi tahlil buyurtmasi', `${patient.name}: ${rows.map((r) => r.name).join(', ')}`, '/lab')
      return rows
    }, true],
    'orders.list': [['lab', 'doctor', 'nurse', 'admin'], (u, p) => {
      const users = nameMap('users')
      const own = u.role === 'doctor' ? { doctorId: u.id } : {}
      const rows = store.all('orders', p.status === 'new' ? { status: 'new', ...own } : own).filter((o) => o.status !== 'cancelled')
      return (p.status === 'new' ? rows : rows.filter((o) => o.status === 'done').reverse().slice(0, 300)).map((o) => {
        const x = store.get('patients', o.patientId), invoice = o.invoiceId && store.get('invoices', o.invoiceId)
        return { ...o, files: filesFor(u, { orderId: o.id }).map(({ thumb, ...f }) => f), patient: x.name, cardNo: x.cardNo, birth: x.birth, gender: x.gender, doctor: users.get(o.doctorId), doneByName: users.get(o.doneBy) ?? null, paid: invoice ? invoice.status : null }
      })
    }],
    'orders.result': [['lab', 'doctor'], (u, p) => {
      const order = need('orders', p.id, 'Buyurtma')
      if (order.status === 'cancelled') fail('Bu buyurtma bekor qilingan')
      if (u.role === 'doctor' && order.doctorId !== u.id) fail('Bu boshqa doktorning buyurtmasi', 403)
      if (!Array.isArray(p.results) || p.results.length > 60) fail("Natija noto'g'ri")
      const results = p.results.filter((r) => String(r?.value ?? '').trim()).map((r) => {
        const row = { name: str(r.name, "Ko'rsatkich", { required: true, max: 120 }), value: str(r.value, 'Qiymat', { max: 200 }), unit: str(r.unit, 'Birlik', { max: 40 }), norm: str(r.norm, "Me'yor", { max: 60 }) }
        return { ...row, flag: flagOf(row.value, row.norm) }
      })
      const conclusion = str(p.conclusion, 'Xulosa', { max: 4000 })
      if (!results.length && !conclusion) fail('Natija yoki xulosa kiriting')
      const patient = store.get('patients', order.patientId), doctor = store.get('users', order.doctorId)
      if (doctor.id !== u.id) notify([doctor], 'lab', results.some((r) => r.flag) ? "Tahlil tayyor, me'yordan chetga chiqish bor" : 'Tahlil tayyor', `${patient.name}: ${order.name}`, `/patients/${patient.id}/labs`)
      return store.update('orders', order.id, { results, conclusion, status: 'done', doneAt: now(), doneBy: u.id })
    }, true],
    // Fayl mazmunini server (server/app.js) yoki sinov bazasi (src/lib/demo.js) saqlaydi, bu yerda faqat ma'lumoti va ruxsatlar.
    'files.add': [UPLOADERS, (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor'), order = p.orderId ? need('orders', p.orderId, 'Tahlil') : null
      if (order && order.patientId !== patient.id) fail('Tahlil boshqa bemorga tegishli')
      if (u.role === 'lab' && !order) fail('Tahlil buyurtmasini tanlang')
      const name = str(p.name, 'Fayl nomi', { required: true, max: 160 })
      const type = name.includes('.') ? name.split('.').at(-1).toLowerCase() : ''
      if (!Object.hasOwn(FILE_TYPES, type)) fail('Bu turdagi fayl qabul qilinmaydi. Rasm, PDF, DICOM, Word yoki Excel yuklang')
      const size = int(p.size, 'Fayl hajmi')
      if (!size) fail("Fayl bo'sh")
      if (size > FILE_LIMIT) fail('Fayl juda katta. Eng ko\'pi 30 MB')
      if (!/^[\w-]{16,64}$/.test(p.key ?? '')) fail("So'rov noto'g'ri")
      const thumb = typeof p.thumb === 'string' && p.thumb.length <= 60000 && /^data:image\/jpeg;base64,[\w+/=]+$/.test(p.thumb) ? p.thumb : ''
      const row = store.insert('files', { patientId: patient.id, orderId: order?.id ?? null, kind: oneOf(p.kind, FILES, 'Turi'), name, type, size, note: str(p.note, 'Izoh', { max: 300 }), thumb, key: p.key, createdBy: u.id, createdAt: now() })
      if (order && order.doctorId !== u.id) notify([store.get('users', order.doctorId)], 'lab', "Tahlilga fayl qo'shildi", `${patient.name}: ${order.name}`, `/patients/${patient.id}/files`)
      return { id: row.id }
    }, true],
    'files.read': [UPLOADERS, (u, p) => {
      const file = need('files', p.id, 'Fayl')
      if (!filesFor(u, { id: file.id }).length) fail("Bu amal uchun ruxsatingiz yo'q", 403)
      return file
    }],
    'files.remove': [UPLOADERS, (u, p) => {
      const file = need('files', p.id, 'Fayl')
      if (file.createdBy !== u.id && u.role !== 'admin') fail("Faylni faqat uni yuklagan xodim yoki admin o'chiradi", 403)
      store.remove('files', { id: file.id })
      return file
    }, true],
    'orders.cancel': [['doctor', 'admin'], (u, p) => {
      const order = need('orders', p.id, 'Buyurtma')
      if (u.role === 'doctor' && order.doctorId !== u.id) fail('Bu boshqa doktorning buyurtmasi', 403)
      if (order.status !== 'new') fail('Tayyor tahlilni bekor qilib bo\'lmaydi')
      resizeInvoice(order.invoiceId, 0)
      return store.update('orders', order.id, { status: 'cancelled' })
    }, true],

    // ---- Lidlar: klinikaga qiziqqan, hali bemor bo'lmagan odamlar ----
    'leads.list': [['reception', 'manager', 'admin', 'ceo'], () => {
      const users = nameMap('users')
      return store.all('leads').reverse().map((l) => ({ ...l, author: users.get(l.createdBy) ?? null }))
    }],
    'leads.save': [['reception', 'manager', 'admin', 'ceo'], (u, p) => {
      const fields = {
        name: str(p.name, 'Ism', { required: true, max: 120 }), phone: str(p.phone, 'Telefon', { required: true, max: 30 }), source: oneOf(p.source, SOURCES, 'Manba'),
        interest: str(p.interest, 'Nima qiziqtiradi', { max: 300 }), note: str(p.note, 'Izoh', { max: 2000 }), nextAt: p.nextAt ? date(p.nextAt, 'Keyingi aloqa') : '', updatedAt: now(),
      }
      if (p.id) { need('leads', p.id, 'Lid'); return store.update('leads', p.id, fields) }
      const digits = (x) => x.replace(/\D/g, '').slice(-9)
      const same = store.all('leads').find((l) => digits(l.phone).length > 6 && digits(l.phone) === digits(fields.phone) && !['came', 'lost'].includes(l.status))
      if (same) fail(`Bu telefon bilan ochiq lid bor: ${same.name}`)
      return store.insert('leads', { ...fields, status: 'new', createdBy: u.id, createdAt: now() })
    }, true],
    'leads.move': [['reception', 'manager', 'admin', 'ceo'], (u, p) => {
      const lead = need('leads', p.id, 'Lid')
      const status = oneOf(p.status, LEADS, 'Holat'), note = str(p.note, 'Sabab', { required: status === 'lost', max: 500 })
      if (lead.patientId && !['booked', 'came'].includes(status)) fail('Bu lid bemorga aylantirilgan')
      return store.update('leads', lead.id, { status, updatedAt: now(), ...(note && { note: [lead.note, note].filter(Boolean).join('\n') }) })
    }, true],
    'leads.convert': [['reception', 'admin'], (u, p) => {
      const lead = need('leads', p.id, 'Lid')
      if (lead.patientId) fail('Bu lid bemorga aylantirilgan')
      const patient = createPatient(u, { name: lead.name, phone: lead.phone, gender: p.gender, birth: p.birth, allergies: p.allergies })
      const day = date(p.date, 'Sana'), at = time(p.time, 'Vaqt')
      if (day < today()) fail("O'tgan kunga yozib bo'lmaydi")
      if (busy(Number(p.doctorId), day, at)) fail('Doktor bu vaqtda band. Boshqa vaqt tanlang')
      createVisit(u, patient, { doctorId: p.doctorId, reason: lead.interest }, day, at)
      return store.update('leads', lead.id, { status: 'booked', patientId: patient.id, nextAt: '', updatedAt: now() })
    }, true],

    // ---- DMED / DHP bilan almashinuv ----
    'dhp.list': [['admin'], () => {
      const users = nameMap('users')
      return { ready: !!info().dhp, host: info().dhp ?? null, rows: store.all('records').reverse().slice(0, 300).map((r) => {
        const x = store.get('patients', r.patientId)
        return { id: r.id, patientId: x.id, patient: x.name, cardNo: x.cardNo, hasPinfl: !!x.pinfl, hasIcd: !!r.icd, doctor: users.get(r.doctorId), createdAt: r.createdAt, sync: r.sync || '', syncAt: r.syncAt, syncNote: r.syncNote }
      }) }
    }],
    'dhp.bundle': [['admin'], (u, p) => {
      const record = need('records', p.id, 'Varaqa'), patient = store.get('patients', record.patientId)
      const day = record.createdAt.slice(0, 10), same = (r) => r.doctorId === record.doctorId && r.createdAt.slice(0, 10) === day
      return visitBundle({
        patient, record, doctor: store.get('users', record.doctorId).name, uuid: () => crypto.randomUUID(),
        courses: store.all('prescriptions', { patientId: patient.id }).filter(same), orders: store.all('orders', { patientId: patient.id, status: 'done' }).filter(same),
      })
    }, true],

    // ---- Qilinadigan ishlar ----
    'tasks.list': [TASKERS, (u) => {
      const users = nameMap('users'), week = addDays(today(), -7), boss = BOSSES.includes(u.role)
      return store.all('tasks')
        .filter((x) => (boss || isMine(u, x) || x.createdBy === u.id) && (x.status === 'open' || x.doneAt >= week))
        .map((x) => ({ ...x, mine: isMine(u, x), patient: x.patientId ? store.get('patients', x.patientId)?.name : null, assignee: users.get(x.userId) ?? null, author: users.get(x.createdBy), doneByName: users.get(x.doneBy) ?? null }))
        .sort((a, b) => (a.status === 'done' ? a.doneAt.localeCompare(b.doneAt) : (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'))))
    }],
    // Hamshira faqat o'ziga ish yozadi, doktor o'ziga va hamshiralarga, CEO va admin hammaga.
    'tasks.add': [TASKERS, (u, p) => {
      const title = str(p.title, 'Ish', { required: true, max: 300 }), day = date(p.date, 'Sana')
      if (day < today()) fail("O'tgan kunga ish yozib bo'lmaydi")
      const team = u.role !== 'nurse' && p.userId === 'nurses'
      const who = u.role === 'nurse' ? u : team ? null : store.get('users', p.userId)
      if (!team && (!who?.active || !['doctor', 'nurse'].includes(who.role))) fail('Xodim topilmadi')
      if (u.role === 'doctor' && who?.role === 'doctor' && who.id !== u.id) fail("Bu amal uchun ruxsatingiz yo'q", 403)
      const patient = p.patientId ? need('patients', p.patientId, 'Bemor') : null
      const task = store.insert('tasks', { title, userId: who?.id ?? null, patientId: patient?.id ?? null, date: day, time: p.time ? time(p.time, 'Vaqt') : '', status: 'open', createdBy: u.id, createdAt: now() })
      notify((who ? [who] : byRole('nurse')).filter((x) => x.id !== u.id), 'task', 'Yangi ish berildi', patient ? `${patient.name}: ${title}` : title, '/tasks')
      return task
    }, true],
    'tasks.mark': [TASKERS, (u, p) => {
      const task = need('tasks', p.id, 'Ish'), done = p.done === true
      if (!isMine(u, task) && !BOSSES.includes(u.role)) fail("Bu amal uchun ruxsatingiz yo'q", 403)
      if ((task.status === 'done') === done) fail('Bu ish allaqachon belgilangan', 409)
      if (done && task.createdBy !== u.id) notify([store.get('users', task.createdBy)], 'task', 'Ish bajarildi', `${u.name}: ${task.title}`, '/tasks')
      return store.update('tasks', task.id, done ? { status: 'done', doneBy: u.id, doneAt: now() } : { status: 'open', doneBy: null, doneAt: null })
    }, true],
    'tasks.remove': [TASKERS, (u, p) => {
      const task = need('tasks', p.id, 'Ish')
      if (task.createdBy !== u.id && !BOSSES.includes(u.role)) fail("Bu amal uchun ruxsatingiz yo'q", 403)
      store.remove('tasks', { id: task.id })
      return { ok: true }
    }, true],

    // ---- Xonalar va palatalar ----
    'wards.list': [['reception', 'doctor', 'nurse', 'manager', 'ceo', 'admin'], () => {
      const users = nameMap('users')
      const stays = store.all('stays', { status: 'active' }).map((s) => {
        const p = store.get('patients', s.patientId)
        return { ...s, patient: p.name, cardNo: p.cardNo, allergies: p.allergies, doctor: users.get(s.doctorId) ?? null, due: total(stayItems(s)) }
      })
      return store.all('wards').filter((w) => roomKind(w) === 'ward').map((w) => ({ ...w, stays: stays.filter((s) => s.wardId === w.id) }))
    }],
    'rooms.list': [['admin', 'ceo'], () => {
      const stays = store.all('stays', { status: 'active' }), users = store.all('users').filter((x) => x.active && x.room)
      return store.all('wards').map((w) => ({ ...w, kind: roomKind(w), taken: stays.filter((s) => s.wardId === w.id).length, staff: users.filter((x) => x.room === w.name).map(({ id, name, role }) => ({ id, name, role })) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'uz', { numeric: true }))
    }],
    'rooms.save': [['admin', 'ceo'], (u, p) => {
      const old = p.id ? need('wards', p.id, 'Xona') : null, fields = roomFields(p, old)
      if (store.all('wards').some((w) => w.id !== old?.id && w.name.toLowerCase() === fields.name.toLowerCase())) fail(`${fields.name} allaqachon bor. Boshqa raqam yoki nom yozing`)
      const taken = old ? store.all('stays', { wardId: old.id, status: 'active' }) : []
      if (taken.length && (!fields.active || fields.kind !== 'ward')) fail('Palatada bemor bor. Avval bemorlarni chiqaring')
      if (taken.some((s) => s.bed > fields.beds)) fail(`${Math.max(...taken.map((s) => s.bed))}-joyda bemor bor. Joylar sonini bundan kamaytirib bo'lmaydi`)
      const doctors = fields.kind === 'doctor' && Array.isArray(p.doctorIds) ? p.doctorIds.map((id) => activeUser(Number(id), 'doctor', 'Doktor').id) : null
      const room = old ? store.update('wards', old.id, fields) : store.insert('wards', fields)
      // Xona nomi o'zgarsa, xodim yangi nom bilan qoladi. Palataga aylansa, xodim xonasiz qoladi.
      for (const x of old ? store.all('users', { room: old.name }) : []) store.update('users', x.id, { room: fields.kind === 'ward' || (doctors && x.role === 'doctor' && !doctors.includes(x.id)) ? '' : room.name })
      for (const id of doctors ?? []) store.update('users', id, { room: room.name })
      return room
    }, true],
    'rooms.addMany': [['admin', 'ceo'], (u, p) => {
      const from = int(p.from, 'Birinchi raqami', { min: 1, max: 9999 }), count = int(p.count, 'Xonalar soni', { min: 1, max: 50 }), names = new Set(store.all('wards').map((w) => w.name.toLowerCase()))
      const rows = Array.from({ length: count }, (_, i) => roomFields({ ...p, name: String(from + i), active: true }))
      const taken = rows.find((r) => names.has(r.name.toLowerCase()))
      if (taken) fail(`${taken.name} allaqachon bor. Boshqa raqamdan boshlang`)
      return rows.map((r) => store.insert('wards', r))
    }, true],
    'rooms.remove': [['admin', 'ceo'], (u, p) => {
      const room = need('wards', p.id, 'Xona')
      if (store.all('stays', { wardId: room.id }).length) fail("Bu palatada bemor yotgan, tarixi saqlanadi. O'chirish o'rniga yopib qo'ying")
      for (const x of store.all('users', { room: room.name })) store.update('users', x.id, { room: '' })
      store.remove('wards', { id: room.id })
      return { ok: true }
    }, true],
    'stays.admit': [['reception', 'admin'], (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor')
      if (store.all('stays', { patientId: patient.id, status: 'active' }).length) fail('Bu bemor allaqachon palatada yotibdi', 409)
      const { ward, bed } = freeBed(p.wardId, p.bed)
      const doctor = p.doctorId ? activeUser(p.doctorId, 'doctor', 'Doktor') : null
      const stay = store.insert('stays', {
        patientId: patient.id, wardId: ward.id, bed, doctorId: doctor?.id ?? null, reason: str(p.reason, 'Sabab'),
        status: 'active', admittedAt: now(), since: now(), charges: [], createdBy: u.id,
      })
      notify([...byRole('nurse'), ...(doctor ? [doctor] : [])], 'ward', 'Palataga bemor yotqizildi', `${patient.name}: ${ward.name}, ${bed}-joy`, '/wards')
      return stay
    }, true],
    'stays.move': [['reception', 'admin'], (u, p) => {
      const stay = activeStay(p.id)
      const { ward, bed } = freeBed(p.wardId, p.bed)
      const patch = { wardId: ward.id, bed }
      const days = Math.floor(diffMinutes(now(), stay.since) / DAY)
      if (ward.id !== stay.wardId && days > 0) {
        patch.charges = [...stay.charges, segment(store.get('wards', stay.wardId), days)]
        patch.since = addMinutes(stay.since, days * DAY)
      }
      return store.update('stays', stay.id, patch)
    }, true],
    'stays.discharge': [['reception', 'doctor', 'admin'], (u, p) => {
      const stay = activeStay(p.id)
      const items = stayItems(stay).filter((i) => i.price > 0)
      const invoice = items.length ? addInvoice(u, stay.patientId, items, 'stay', stay.doctorId) : null
      if (invoice) notify(byRole('cashier'), 'money', 'Bemor palatadan chiqdi', `${store.get('patients', stay.patientId).name}: ${invoice.total} so'm hisob ochildi`, '/invoices')
      return store.update('stays', stay.id, { status: 'done', dischargedAt: now(), invoiceId: invoice?.id ?? null })
    }, true],

    // ---- Apteka va ombor ----
    'products.list': [ALL, (u) => {
      const lots = Map.groupBy(store.all('lots'), (l) => l.productId)
      return store.all('products').sort((a, b) => a.name.localeCompare(b.name)).map(({ cost, ...x }) => ({ ...x, ...(STORE.includes(u.role) && { cost }), stock: sumQty(lots.get(x.id) ?? []) }))
    }],
    'products.save': [STORE, (u, p) => {
      const fields = {
        name: str(p.name, 'Nomi', { required: true, max: 120 }), kind: oneOf(p.kind, KINDS, 'Turi'), unit: str(p.unit, "O'lchov birligi", { required: true, max: 20 }),
        price: int(p.price, 'Narx'), minQty: int(p.minQty || 0, 'Eng kam qoldiq'), minStock: int(p.minStock || 0, 'Eng kam qoldiq'), active: p.active !== false,
      }
      const expires = p.expires ? date(p.expires, 'Yaroqlilik muddati') : ''
      if (store.all('products').some((x) => x.id !== Number(p.id) && x.name.toLowerCase() === fields.name.toLowerCase())) fail("Bu nomli mahsulot ro'yxatda bor")
      if (p.id) { need('products', p.id, 'Mahsulot'); return store.update('products', p.id, { ...fields, ...(p.expires !== undefined && { expires }) }) }
      const inShop = int(p.qty || 0, 'Soni'), inStore = int(p.stock || 0, 'Soni'), cost = int(p.cost || 0, 'Kirim narxi')
      const product = store.insert('products', { ...fields, expires: inShop ? expires : '', qty: 0, cost })
      if (inShop) moveStock(u, product, 'in', inShop)
      if (inStore) addLot(u, product, inStore, { expires, cost, note: "Boshlang'ich qoldiq" })
      return store.get('products', product.id)
    }, true],
    'products.move': [['pharmacist', 'admin', 'ceo'], (u, p) => {
      const product = need('products', p.id, 'Mahsulot')
      return moveStock(u, product, 'out', -int(p.qty, 'Soni', { min: 1, max: 1e6 }), { note: str(p.note, 'Sabab', { required: true }) })
    }, true],
    'products.sell': [['pharmacist', 'admin'], (u, p) => {
      const patient = need('patients', p.patientId, 'Bemor')
      if (!Array.isArray(p.items) || !p.items.length || p.items.length > 50) fail('Dori tanlanmagan')
      if (new Set(p.items.map((i) => Number(i.productId))).size !== p.items.length) fail('Bitta dori ikki marta yozilgan')
      const lines = p.items.map((i) => {
        const product = need('products', i.productId, 'Dori')
        if (!product.active) fail(`${product.name} hozir faol emas`)
        if (product.expires && product.expires < today()) fail(`${product.name}: yaroqlilik muddati o'tgan`)
        return { product, qty: int(i.qty, 'Soni', { min: 1, max: 1000 }) }
      })
      const allergy = words(patient.allergies)
      const risky = lines.find(({ product }) => words(product.name).some((d) => allergy.some((a) => d.startsWith(a) || a.startsWith(d))))
      if (risky && !p.confirmAllergy) fail(`Diqqat: bemorda allergiya bor (${patient.allergies})`, 409, 'ALLERGY')
      const items = lines.filter((l) => l.product.price > 0).map(({ product, qty }) => ({ name: product.name, price: product.price, qty }))
      const invoice = items.length ? addInvoice(u, patient.id, items, 'pharmacy') : null
      for (const { product, qty } of lines) moveStock(u, product, 'sale', -qty, { patientId: patient.id, invoiceId: invoice?.id ?? null })
      return invoice
    }, true],
    'store.list': [STORE, () => {
      const rows = store.all('products').sort((a, b) => a.name.localeCompare(b.name)).map((x) => { const lots = lotsOf(x.id); return { ...x, lots, stock: sumQty(lots), value: lots.reduce((n, l) => n + l.qty * l.cost, 0), soonest: lots[0]?.expires ?? '' } })
      return {
        rows, places: store.all('wards').filter((w) => w.active).map((w) => w.name).sort((a, b) => a.localeCompare(b, 'uz', { numeric: true })),
        suppliers: [...new Set(store.all('stockMoves', { place: 'store', type: 'in' }).map((m) => m.party).filter(Boolean))].sort(),
      }
    }],
    'store.receive': [STORE, (u, p) => {
      const supplier = str(p.supplier, 'Yetkazib beruvchi', { max: 120 }), note = str(p.note, 'Izoh')
      let owed = 0
      for (const { product, ...i } of stockLines(p.items)) {
        const expires = i.expires ? date(i.expires, 'Yaroqlilik muddati') : ''
        if (expires && expires < today()) fail(`${product.name}: yaroqlilik muddati o'tgan`)
        const cost = int(i.cost || 0, 'Kirim narxi')
        addLot(u, product, i.qty, { supplier, note, expires, cost })
        owed += cost * i.qty
      }
      // Tovar puli buxgalterda qarz bo'lib turadi, to'langanda chiqimga yoziladi.
      if (owed) store.insert('bills', { supplier: supplier || "Ko'rsatilmagan", amount: owed, paid: 0, status: 'open', note, createdBy: u.id, createdAt: now() })
      return { ok: true }
    }, true],
    // to: shop (aptekaga), place (bo'limga yoki xonaga), off (hisobdan chiqarish)
    'store.issue': [STORE, (u, p) => {
      const to = oneOf(p.to, { shop: 1, place: 1, off: 1 }, 'Turi'), lines = stockLines(p.items)
      const party = to === 'place' ? str(p.place, "Bo'lim", { required: true, max: 120 }) : '', note = str(p.note, 'Sabab', { required: to === 'off' })
      for (const { product, qty } of lines) {
        const taken = takeLots(u, product, to, qty, { party, note })
        if (to !== 'shop') continue
        // Aptekada bitta muddat ko'rinadi: qolgan va kelganining eng yaqini.
        const dates = [product.qty > 0 && product.expires, ...taken.map((l) => l.expires)].filter(Boolean).sort()
        moveStock(u, store.update('products', product.id, { expires: dates[0] ?? '' }), 'in', qty, { note: 'Ombordan' })
      }
      if (to === 'shop') notify(byRole('pharmacist').filter((x) => x.id !== u.id), 'stock', 'Ombordan mahsulot keldi', lines.map((l) => `${l.product.name}: ${l.qty} ${l.product.unit}`).join(', ').slice(0, 300), '/pharmacy')
      return { ok: true }
    }, true],
    // Sanoq: haqiqiy soni yoziladi, farqi tarixga tushadi.
    'store.count': [STORE, (u, p) => {
      const product = need('products', p.id, 'Mahsulot'), real = int(p.qty, 'Soni', { max: 1e6 }), note = str(p.note, 'Izoh')
      if (p.place === 'shop') {
        if (u.role === 'storekeeper') fail("Bu amal uchun ruxsatingiz yo'q", 403)
        if (real !== product.qty) moveStock(u, product, 'count', real - product.qty, { note })
        return { diff: real - product.qty }
      }
      const lots = lotsOf(product.id), diff = real - sumQty(lots)
      if (diff > 0) addLot(u, product, diff, { expires: lots.at(-1)?.expires, cost: product.cost ?? 0, type: 'count', note })
      if (diff < 0) takeLots(u, product, 'count', -diff, { note })
      return { diff }
    }, true],
    'stock.list': [STORE, (u, p) => {
      const place = p.place === 'store' || u.role === 'storekeeper' ? 'store' : null
      const users = nameMap('users'), patients = nameMap('patients'), products = new Map(store.all('products').map((x) => [x.id, x]))
      return store.all('stockMoves', range(p).where).filter((m) => (m.place || null) === place).reverse()
        .map((m) => ({ ...m, product: products.get(m.productId).name, unit: products.get(m.productId).unit, patient: patients.get(m.patientId) ?? null, author: users.get(m.createdBy) }))
    }],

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
      }[u.role] ?? []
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
      const treatments = Object.entries(INCOMES).map(([key, name]) => {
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
    'users.list': [['admin', 'ceo'], () => store.all('users').map((x) => ({ ...publicUser(x), photo: x.photo ?? '' }))],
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
        category: oneOf(p.category, { service: 1, injection: 1, lab: 1 }, 'Turi'), panel: oneOf(p.panel || 'free', PANELS, 'Tahlil andozasi'), active: p.active !== false,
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

    // Yangi klinikada birinchi qadamlar. Hammasi bajarilsa, null qaytadi va karta yo'qoladi.
    'setup.steps': [['admin', 'ceo'], () => {
      const set = Object.fromEntries(store.all('settings').map((s) => [s.key, s.value]))
      const steps = { clinic: !!(set.clinicName && set.phone), rooms: store.count('wards') > 0, staff: byRole('doctor').length > 0 && byRole('nurse').length > 0, services: store.all('services').some((s) => s.active) }
      return Object.values(steps).every(Boolean) ? null : steps
    }],

    // ---- Dasturchi paneli ----
    'admin.system': [['admin'], () => ({
      ...info(), time: now(), sessions: store.all('sessions').filter((s) => s.expiresAt > now()).length,
      tables: Object.keys(SCHEMA).map((name) => ({ name, rows: store.count(name) })),
    })],
    'admin.rows': [['admin'], (u, p) => {
      const table = oneOf(p.table, SCHEMA, 'Jadval')
      const page = int(p.page ?? 0, 'Sahifa'), size = 25
      const hide = ['passHash', 'tokenHash', 'photo', 'endpoint']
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
      tables: Object.fromEntries(Object.keys(SCHEMA).filter((t) => !DEVICE.includes(t)).map((t) => [t, store.all(t)])),
    }), true],
    'admin.restore': [['admin'], (u, p) => {
      const tables = p.backup?.app === 'med-soft' && p.backup.tables
      if (!tables || !Array.isArray(tables.users)) fail("Bu med-soft zaxira fayli emas")
      if (!tables.users.some((x) => x.role === 'admin' && x.active && x.passHash)) fail("Zaxirada faol admin yo'q")
      for (const name of Object.keys(SCHEMA)) {
        store.remove(name, {})
        if (!DEVICE.includes(name)) for (const row of tables[name] ?? []) store.insert(name, row)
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
  const auditDetail = (p) => ['id', 'patientId', 'invoiceId', 'login', 'status', 'amount', 'drug', 'name', 'refund', 'wardId', 'bed', 'type', 'qty', 'userId', 'month']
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
    // Faqat server DHP javobini olgandan keyin chaqiradi, brauzerdan chaqirib bo'lmaydi.
    synced(id, ok, note) {
      store.transaction(() => store.update('records', id, { sync: ok ? 'sent' : 'error', syncAt: now(), syncNote: String(note ?? '').slice(0, 500) }))
      changed()
    },
    allowed: (token) => !!sessionOf(token),
    logout(token) { if (token) store.transaction(() => store.remove('sessions', { tokenHash: auth.tokenHash(token) })) },
    call(token, action, params = {}) {
      const found = sessionOf(token) ?? fail('Tizimga kiring', 401)
      const [roles, run, writes] = Object.hasOwn(actions, action) ? actions[action] : fail("Bunday amal yo'q", 404)
      if (!roles.includes(found.user.role)) fail("Bu amal uchun ruxsatingiz yo'q", 403)
      if (!params || typeof params !== 'object' || Array.isArray(params)) fail("So'rov noto'g'ri")
      if (!writes && action !== 'notifications.read') return run(found.user, params, found.session)
      const done = store.transaction(() => {
        const result = run(found.user, params, found.session)
        if (writes) log(found.user.id, action, auditDetail(params))
        return result ?? null
      })
      if (writes) changed()
      return done
    },
    // Yaqin bir soatda ukoli bor bemorlar: ovozi jiringlashdan oldin tayyorlab qo'yiladi.
    soonNames() {
      const time = now(), rows = store.all('injections', { status: 'pending', dueAt: { gte: addMinutes(time, -60), lte: addMinutes(time, 60) } })
      return [...new Set(rows.map((d) => d.patientId))].map((id) => store.get('patients', id).name)
    },
    // Hozir telefoniga turtki yuboriladigan xodimlar: ukol vaqti kelgan hamshiralar va yangi xabar olganlar.
    // memory: { last, sent } oldingi chaqiruvdan qoladi, shunda bitta eslatma ikki marta ketmaydi.
    pushTargets(memory) {
      const devices = store.all('pushes')
      if (!devices.length) { memory.last = undefined; return [] }
      const time = now(), users = new Set()
      const fresh = memory.last === undefined ? [] : store.all('notifications', { id: { gte: memory.last + 1 } })
      memory.last = memory.last === undefined ? store.all('notifications').at(-1)?.id ?? 0 : fresh.at(-1)?.id ?? memory.last
      memory.sent ??= new Map()
      for (const n of fresh) if (!(n.type === 'injection' || n.title === 'Ukol kechikmoqda') || store.get('users', n.userId)?.role !== 'nurse') users.add(n.userId)
      const due = store.all('injections', { status: 'pending', dueAt: { gte: addMinutes(time, -NUDGE.at(-1) - 5), lte: time } })
      for (const d of due) {
        const step = NUDGE.filter((m) => addMinutes(d.dueAt, m) <= time).length
        if ((memory.sent.get(d.id) ?? 0) >= step) continue
        memory.sent.set(d.id, step)
        for (const nurse of shiftNurses()) users.add(nurse.id)
      }
      if (memory.sent.size > 500) for (const id of memory.sent.keys()) if (!due.some((d) => d.id === id)) memory.sent.delete(id)
      return devices.filter((x) => users.has(x.userId) && store.get('users', x.userId)?.active)
    },
    forgetPush(endpoint) { store.transaction(() => store.remove('pushes', { endpoint })) },
    // Vaqti yaqinlashgan va kechikkan ukollar bo'yicha eslatma yuboradi. Doimiy ravishda chaqirib turiladi.
    tick() {
      const time = now()
      const due = store.all('injections', { status: 'pending', dueAt: { lte: addMinutes(time, REMIND_BEFORE) } }).filter((d) => d.reminded < 2)
      const todo = due.filter((d) => d.reminded < 1 || addMinutes(d.dueAt, OVERDUE_AFTER) <= time)
      // Soati belgilangan ish: vaqti kelganda kim qilishi kerak bo'lsa, o'shanga eslatiladi.
      const tasks = store.all('tasks', { status: 'open', date: time.slice(0, 10) }).filter((x) => x.time && !x.reminded && x.time <= time.slice(11, 16))
      if (!todo.length && !tasks.length) return 0
      const sent = store.transaction(() => {
        for (const d of todo) {
          const course = store.get('prescriptions', d.prescriptionId)
          const patient = store.get('patients', d.patientId)
          const late = addMinutes(d.dueAt, OVERDUE_AFTER) <= time
          const text = `${patient.name}: ${course.drug} ${course.dose}, soat ${d.dueAt.slice(11, 16)}`
          if (late) notify([...shiftNurses(), store.get('users', course.doctorId)], 'warning', 'Ukol kechikmoqda', text, `/patients/${patient.id}/injections`)
          else notify(shiftNurses(), 'injection', 'Ukol vaqti yaqinlashdi', text, '/injections')
          store.update('injections', d.id, { reminded: late ? 2 : 1 })
        }
        for (const x of tasks) {
          const patient = x.patientId && store.get('patients', x.patientId)
          notify(x.userId ? [store.get('users', x.userId)] : shiftNurses(), 'task', 'Ish vaqti keldi', patient ? `${patient.name}: ${x.title}` : x.title, '/tasks')
          store.update('tasks', x.id, { reminded: true })
        }
        return todo.length + tasks.length
      })
      changed()
      return sent
    },
  }
}
