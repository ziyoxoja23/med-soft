import { addDays, addMinutes, now, today } from './time.js'

const SERVICES = [
  ['Mushak ichiga ukol', 'injection', 15000], ['Vena ichiga ukol', 'injection', 25000], ['Tomchilatib quyish', 'injection', 60000],
  ['Umumiy qon tahlili', 'lab', 45000], ['Peshob tahlili', 'lab', 30000], ['Qondagi qand miqdori', 'lab', 25000],
  ['UTT (qorin bo\'shlig\'i)', 'service', 120000], ['EKG', 'service', 70000], ['Rentgen', 'service', 110000],
]

// Yangi klinika uchun: bitta admin, sozlamalar va xizmatlar namunasi.
export function seedBase(store, auth, adminPassword) {
  store.transaction(() => {
    store.insert('users', { name: 'Administrator', login: 'admin', passHash: auth.hash(adminPassword), role: 'admin', specialty: '', room: '', phone: '', price: 0, active: true, createdAt: now() })
    for (const [name, category, price] of SERVICES) store.insert('services', { name, category, price, active: true })
    for (const [key, value] of [['clinicName', 'Med Soft klinikasi'], ['phone', ''], ['address', '']]) store.insert('settings', { key, value })
  })
}

export const DEMO_USERS = [
  ['admin', 'Aziz Rahimov', 'admin', 'Dasturchi', '', 0],
  ['ceo', 'Nodira Karimova', 'ceo', 'Bosh direktor', '1', 0],
  ['reception', 'Malika Yusupova', 'reception', 'Qabulxona', '2', 0],
  ['doktor', 'Jasur Toshmatov', 'doctor', 'Terapevt', '101', 120000],
  ['doktor2', 'Dilfuza Ergasheva', 'doctor', 'Nevropatolog', '102', 150000],
  ['doktor3', 'Bobur Salimov', 'doctor', 'Pediatr', '103', 130000],
  ['hamshira', 'Gulnora Aliyeva', 'nurse', 'Muolaja xonasi', '110', 0],
  ['hamshira2', 'Sevara Nazarova', 'nurse', 'Muolaja xonasi', '111', 0],
  ['kassa', 'Otabek Mirzayev', 'cashier', 'Kassa', '3', 0],
]

const PATIENTS = [
  ['Anvar Qodirov', '1978-04-12', 'male', 'A(II) Rh+', 'Penitsillin', 'Gipertoniya'],
  ['Zulfiya Hamidova', '1990-09-03', 'female', 'O(I) Rh+', '', ''],
  ['Sardor Umarov', '2016-01-25', 'male', 'B(III) Rh+', '', 'Bronxial astma'],
  ['Mavluda Saidova', '1959-11-18', 'female', 'AB(IV) Rh+', 'Analgin', 'Qandli diabet 2-tur'],
  ['Rustam Ismoilov', '1985-06-30', 'male', 'O(I) Rh-', '', ''],
  ['Kamola Tursunova', '1997-02-14', 'female', 'A(II) Rh+', '', 'Migren'],
  ['Shuhrat Olimov', '1966-08-09', 'male', 'B(III) Rh-', 'Novokain', 'Osteoxondroz'],
  ['Nilufar Abdullayeva', '2019-05-21', 'female', 'A(II) Rh+', '', ''],
  ['Davron Xolmatov', '1972-12-01', 'male', 'O(I) Rh+', '', 'Surunkali gastrit'],
  ['Feruza Rasulova', '1988-03-27', 'female', 'B(III) Rh+', '', ''],
]
const CASES = [
  ['Bosh og\'rig\'i, bosim ko\'tarilishi', 'Arterial gipertenziya, 2-daraja', 'I10', 'Tuzni kamaytirish, bosimni kuniga 2 marta o\'lchash'],
  ['Yo\'tal, holsizlik, harorat', 'O\'tkir bronxit', 'J20.9', 'Iliq suyuqlik ichish, dam olish'],
  ['Hansirash, xirillash', 'Bronxial astma, yengil kechishi', 'J45.0', 'Allergenlardan saqlanish, ingalyator'],
  ['Chanqash, tez charchash', 'Qandli diabet, 2-tur', 'E11.9', 'Parhez, qandni nazorat qilish'],
  ['Bel og\'rig\'i', 'Bel osteoxondrozi', 'M42.1', 'Og\'ir yuk ko\'tarmaslik, davolovchi gimnastika'],
]
const COURSES = [
  // [bemor, doktor, hamshira, dori, doza, usul, xizmat, kunlar, boshlangan kun, vaqtlar]
  [1, 4, 7, 'Magniy sulfat 25%', '5 ml', 'im', 1, 7, -2, ['09:00', '21:00'], 'Sekin yuborilsin'],
  [2, 4, 7, 'Seftriakson', '1 g', 'im', 1, 5, -1, ['08:00', '20:00'], 'Sinama qo\'yilgan, manfiy'],
  [7, 5, 8, 'Meloksikam', '15 mg', 'im', 1, 5, -1, ['10:00'], ''],
  [4, 5, 7, 'Tiokt kislota', '600 mg', 'drip', 3, 6, -3, ['11:00'], 'Qandni o\'lchab, keyin quyilsin'],
  [6, 5, 8, 'Vitamin B12', '500 mkg', 'im', 1, 10, -4, ['14:00'], ''],
  [9, 4, 7, 'Pantoprazol', '40 mg', 'iv', 2, 3, 0, ['12:00', '18:00'], ''],
]

export function seedDemo(store, auth) {
  store.transaction(() => {
    const start = now(), day = today()
    const hash = auth.hash('demo123')
    for (const [login, name, role, specialty, room, price] of DEMO_USERS) {
      store.insert('users', { login, name, role, specialty, room, price, phone: '', passHash: hash, active: true, createdAt: start })
    }
    for (const [name, category, price] of SERVICES) store.insert('services', { name, category, price, active: true })
    for (const [key, value] of [['clinicName', 'Shifo Med klinikasi (demo)'], ['phone', '+998 00 000 00 00'], ['address', 'Toshkent']]) store.insert('settings', { key, value })
    PATIENTS.forEach(([name, birth, gender, blood, allergies, chronic], i) => {
      store.insert('patients', {
        cardNo: `MS-${String(i + 1).padStart(5, '0')}`, name, birth, gender, blood, allergies, chronic,
        phone: `+998 00 000 00 ${String(i + 1).padStart(2, '0')}`, address: 'Toshkent', createdBy: 3, createdAt: `${addDays(day, -20 + i * 2)}T09:30:00`,
      })
    })

    const bill = (patientId, items, source, doctorId, at, pay, method = 'cash') => {
      const total = items.reduce((s, i) => s + i.price * i.qty, 0)
      const paid = pay ? total : 0
      const invoice = store.insert('invoices', { patientId, items, total, paid, status: pay ? 'paid' : 'unpaid', source, doctorId, createdBy: 3, createdAt: at })
      if (pay) store.insert('payments', { invoiceId: invoice.id, patientId, amount: total, method, note: '', cashierId: 9, createdAt: at })
      return invoice
    }
    const methods = ['cash', 'card', 'click', 'cash', 'payme', 'card']
    const doctors = [4, 5, 6].map((id) => store.get('users', id))

    // O'tgan ikki hafta: qabullar, varaqalar, to'lovlar va chiqimlar
    for (let back = 14, n = 0; back >= 1; back--) {
      const d = addDays(day, -back)
      const visits = 2 + ((back * 7) % 4)
      for (let v = 0; v < visits; v++, n++) {
        const doctor = doctors[n % 3], patientId = (n * 3) % 10 + 1, at = `${d}T${String(9 + v * 2).padStart(2, '0')}:15:00`
        const invoice = bill(patientId, [{ name: `Qabul: ${doctor.specialty}`, price: doctor.price, qty: 1 }], 'appointment', doctor.id, at, true, methods[n % 6])
        const a = store.insert('appointments', { patientId, doctorId: doctor.id, date: d, time: at.slice(11, 16), reason: CASES[n % 5][0], status: 'done', invoiceId: invoice.id, createdBy: 3, createdAt: at })
        const [complaint, diagnosis, icd, treatment] = CASES[n % 5]
        store.insert('records', { patientId, doctorId: doctor.id, appointmentId: a.id, createdAt: at, complaint, diagnosis, icd, treatment, pressure: `${115 + (n % 4) * 10}/${75 + (n % 3) * 5}`, temperature: (36.5 + (n % 5) / 5).toFixed(1), pulse: String(68 + (n % 6) * 3), weight: '', notes: '' })
        if (n % 6 === 4) store.insert('appointments', { patientId: (patientId % 10) + 1, doctorId: doctor.id, date: d, time: `${String(10 + v * 2).padStart(2, '0')}:00`, reason: 'Nazorat', status: 'cancelled', invoiceId: null, createdBy: 3, createdAt: at })
        if (n % 3 === 0) bill(patientId, [{ name: SERVICES[3 + (n % 6)][0], price: SERVICES[3 + (n % 6)][2], qty: 1 }], 'service', null, at, true, methods[(n + 2) % 6])
      }
      if (back % 3 === 0) store.insert('expenses', { category: ['Dori-darmon', 'Kommunal', 'Xo\'jalik'][(back / 3) % 3], amount: 90000 + back * 9000, note: '', createdBy: 9, createdAt: `${d}T17:00:00` })
    }

    // Bugungi navbat
    ;[[2, 4, '09:00', 'done'], [5, 4, '10:30', 'waiting'], [9, 4, '11:30', 'waiting'], [6, 5, '10:00', 'waiting'], [7, 5, '12:00', 'waiting'], [3, 6, '11:00', 'waiting'], [8, 6, '15:00', 'waiting'], [10, 4, '16:00', 'waiting']]
      .forEach(([patientId, doctorId, t, status], i) => {
        const doctor = store.get('users', doctorId)
        const invoice = bill(patientId, [{ name: `Qabul: ${doctor.specialty}`, price: doctor.price, qty: 1 }], 'appointment', doctorId, start, i < 3, methods[i])
        store.insert('appointments', { patientId, doctorId, date: day, time: t, reason: CASES[i % 5][0], status, invoiceId: invoice.id, createdBy: 3, createdAt: start })
      })

    // Ukol kurslari
    COURSES.forEach(([patientId, doctorId, nurseId, drug, dose, route, serviceId, days, offset, times, note], i) => {
      const count = days * times.length, startDate = addDays(day, offset), service = store.get('services', serviceId)
      const invoice = bill(patientId, [{ name: `${service.name}: ${drug}`, price: service.price, qty: count }], 'injection', doctorId, offset ? `${startDate}T08:00:00` : start, i % 2 === 0, methods[i])
      const course = store.insert('prescriptions', { patientId, doctorId, nurseId, serviceId, invoiceId: invoice.id, drug, dose, route, times, days, startDate, note, status: 'active', createdAt: `${startDate}T07:30:00` })
      for (let d = 0; d < days; d++) for (const t of times) {
        const dueAt = `${addDays(startDate, d)}T${t}:00`
        const past = dueAt < addMinutes(start, -45)
        store.insert('injections', { prescriptionId: course.id, patientId, dueAt, status: past ? 'done' : 'pending', doneAt: past ? addMinutes(dueAt, 6) : null, doneBy: past ? nurseId : null, note: '', reminded: past ? 2 : 0 })
      }
    })
    // Eslatmani darhol ko'rish uchun: bir ukol hozir, biri 12 daqiqadan keyin.
    const soon = store.insert('prescriptions', { patientId: 5, doctorId: 4, nurseId: 7, serviceId: 1, drug: 'Ketorolak', dose: '30 mg', route: 'im', times: [], days: 1, startDate: day, note: 'Og\'riq kuchli bo\'lsa', status: 'active', createdAt: start })
    for (const m of [2, 12]) {
      const dueAt = addMinutes(start, m).slice(0, 16) + ':00'
      store.insert('injections', { prescriptionId: soon.id, patientId: 5, dueAt, status: 'pending', note: '', reminded: 0 })
    }
    store.update('prescriptions', soon.id, { times: store.all('injections', { prescriptionId: soon.id }).map((x) => x.dueAt.slice(11, 16)) })
  })
}
