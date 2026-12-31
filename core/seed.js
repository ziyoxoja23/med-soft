import { flagOf } from './specialties.js'
import { addDays, addMinutes, now, today, weekday } from './time.js'

const SERVICES = [
  ['Mushak ichiga ukol', 'injection', 15000], ['Vena ichiga ukol', 'injection', 25000], ['Tomchilatib quyish', 'injection', 60000],
  ['Umumiy qon tahlili', 'lab', 45000, 'cbc'], ['Peshob tahlili', 'lab', 30000, 'urine'], ['Qondagi qand miqdori', 'lab', 25000, 'glucose'],
  ['UTT (qorin bo\'shlig\'i)', 'service', 120000], ['EKG', 'service', 70000], ['Rentgen', 'service', 110000],
  ['Biokimyoviy qon tahlili', 'lab', 95000, 'biochem'], ['Qalqonsimon bez gormonlari', 'lab', 140000, 'thyroid'], ['Koagulogramma', 'lab', 70000, 'coagulation'],
]

// Yangi klinika uchun: bitta admin, sozlamalar va xizmat nomlari. Narx o'ylab topilmaydi: admin yozib, "Faol" qilmaguncha xizmat hisobga chiqmaydi.
export function seedBase(store, auth, adminPassword) {
  store.transaction(() => {
    store.insert('users', { name: 'Administrator', login: 'admin', passHash: auth.hash(adminPassword), role: 'admin', specialty: '', room: '', phone: '', price: 0, active: true, createdAt: now() })
    for (const [name, category, , panel = 'free'] of SERVICES) store.insert('services', { name, category, price: 0, panel, active: false })
    for (const [key, value] of [['clinicName', ''], ['phone', ''], ['address', '']]) store.insert('settings', { key, value })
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
  ['apteka', 'Shahnoza Aminova', 'pharmacist', 'Apteka', '4', 0],
  ['laborant', 'Bekzod Tursunov', 'lab', 'Laboratoriya', '5', 0],
  ['doktor4', 'Kamron Yusupov', 'doctor', 'Kardiolog', '104', 160000],
  ['doktor5', 'Lobar Hakimova', 'doctor', 'Stomatolog', '105', 100000],
]
const DEPARTMENT = { doktor: 'therapy', doktor2: 'neurology', doktor3: 'pediatrics', doktor4: 'cardiology', doktor5: 'dentistry' }

const EXTRA = {
  therapy: { lungs: 'Vezikulyar nafas', heart: 'Aniq, ritmik', abdomen: "Yumshoq, og'riqsiz", edema: "Yo'q" },
  neurology: { mind: 'Aniq', pupils: 'D=S, reaksiya jonli', reflexes: 'D=S', strength: '5', romberg: 'Turgun' },
  pediatrics: { height: '118', vaccines: 'Yoshiga mos', growth: 'Yoshiga mos', throat: 'Toza' },
}
const LEADS = [
  ['Madina Karimova', 'instagram', "Bolani pediatrga ko'rsatmoqchi", 'new', 0], ['Jahongir Aliyev', 'call', 'EKG va kardiolog narxi', 'new', 1], ['Sitora Yoqubova', 'telegram', 'Bel og\'rig\'i, ukol kursi', 'contacted', 0],
  ['Ulugbek Sodiqov', 'site', 'Umumiy tekshiruv', 'contacted', -1], ['Gulbahor Ismatova', 'friend', 'Nevropatolog', 'booked', null], ['Sherzod Latipov', 'instagram', 'Laboratoriya tahlillari', 'came', null], ['Nargiza Tohirova', 'facebook', 'Narxi qimmatlik qildi', 'lost', null],
]
const WARDS = [['1-palata', 'common', '2', 6, 80000], ['2-palata', 'common', '2', 6, 80000], ['3-palata', 'child', '2', 4, 90000], ['4-palata', 'lux', '3', 2, 250000], ['5-palata', 'lux', '3', 1, 350000], ['Reanimatsiya', 'intensive', '1', 3, 400000]]
const PRODUCTS = [
  // [nomi, turi, birligi, narxi, soni, eng kam qoldiq, yaroqlilik (kun)]
  ['Seftriakson 1 g', 'drug', 'flakon', 12000, 84, 20, 420], ['Ketorolak 30 mg', 'drug', 'ampula', 6000, 45, 15, 300], ['Magniy sulfat 25%', 'drug', 'ampula', 4000, 12, 15, 510],
  ['Pantoprazol 40 mg', 'drug', 'flakon', 28000, 30, 10, 260], ['Meloksikam 15 mg', 'drug', 'ampula', 9000, 38, 10, 24], ['Vitamin B12 500 mkg', 'drug', 'ampula', 3500, 60, 20, 600],
  ['Tiokt kislota 600 mg', 'drug', 'flakon', 65000, 16, 5, 380], ['Penitsillin G 1 mln', 'drug', 'flakon', 8000, 25, 10, 330], ['Natriy xlorid 0,9% 200 ml', 'drug', 'flakon', 11000, 70, 25, 700],
  ['Shprits 5 ml', 'item', 'dona', 1500, 340, 100, 900], ['Tomizgich tizimi', 'item', 'dona', 5000, 42, 30, 800], ['Bint steril', 'item', 'dona', 4500, 55, 20, 0], ["Qo'lqop, juft", 'item', 'juft', 2500, 8, 40, 0],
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

// Ombor: [mahsulot, soni, kirim narxi, yaroqlilik (kun), yetkazib beruvchi, eng kam qoldiq]
const STOCK = [
  ['Seftriakson 1 g', 200, 9000, 420, 'Sinov Farm', 50], ['Seftriakson 1 g', 60, 8800, 45, 'Sinov Farm', 50], ['Ketorolak 30 mg', 150, 4200, 300, 'Sinov Farm', 40], ['Magniy sulfat 25%', 90, 2600, 510, 'Namuna Med', 30],
  ['Natriy xlorid 0,9% 200 ml', 120, 8000, 700, 'Namuna Med', 40], ['Shprits 5 ml', 1000, 900, 900, 'Namuna Med', 300], ['Tomizgich tizimi', 25, 3500, 800, 'Namuna Med', 30], ['Bint steril', 200, 3000, 0, 'Namuna Med', 50], ["Qo'lqop, juft", 300, 1700, 0, 'Namuna Med', 100],
]
// Oldin ochilgan sinov bazasiga ham omborchi va ombor qoldig'i shu bilan qo'shiladi.
export function seedDemoManager(store, auth) {
  store.insert('users', { login: 'menejer', name: 'Nodira Rahimova', role: 'manager', specialty: 'Menejer', department: '', room: '', price: 0, phone: '', passHash: auth.hash('demo123'), active: true, createdAt: now(), workDays: null })
}
export function seedDemoStore(store, auth) {
  store.transaction(() => {
    const day = today(), keeper = store.insert('users', { login: 'ombor', name: 'Dilshod Xoliqov', role: 'storekeeper', specialty: 'Ombor', department: '', room: '', price: 0, phone: '', passHash: auth.hash('demo123'), active: true, createdAt: now(), workDays: null })
    for (const [name, qty, cost, life, supplier, minStock] of STOCK) {
      const product = store.all('products', { name })[0]
      if (!product) continue
      const before = store.all('lots', { productId: product.id }).reduce((n, l) => n + l.qty, 0), at = `${addDays(day, -5)}T10:00:00`
      store.insert('lots', { productId: product.id, qty, cost, supplier, expires: life ? addDays(day, life) : '', createdAt: at })
      store.update('products', product.id, { cost, minStock })
      store.insert('stockMoves', { productId: product.id, place: 'store', type: 'in', qty, left: before + qty, party: supplier, cost, note: '', createdBy: keeper.id, createdAt: at })
    }
  })
}

// Moliya namunasi: buxgalter, oylik qoidalari, o'tgan oylardagi tushum va chiqim, yetkazib beruvchiga qarz.
const PAY = { doktor: [2000000, 35, 5], doktor2: [2000000, 35, 5], doktor3: [2000000, 35, 5], doktor4: [0, 40, 5], doktor5: [0, 40, 0], hamshira: [1500000, 0, 0, 60000, 2000], hamshira2: [1500000, 0, 0, 60000, 2000], reception: [3200000], kassa: [3000000], apteka: [3000000], ombor: [2800000], laborant: [3000000], menejer: [3500000], buxgalter: [4000000] }
export function seedDemoFinance(store, auth) {
  store.transaction(() => {
    const day = today(), keeper = store.insert('users', { login: 'buxgalter', name: 'Umida Sobirova', role: 'accountant', specialty: 'Buxgalteriya', department: '', room: '', price: 0, phone: '', passHash: auth.hash('demo123'), active: true, createdAt: now(), workDays: null })
    const months = [day.slice(0, 7)]
    for (let at = `${day.slice(0, 7)}-01`; months.length < 4;) { at = `${addDays(at, -1).slice(0, 7)}-01`; months.unshift(at.slice(0, 7)) }
    for (const user of store.all('users')) {
      const [salary = 0, share = 0, shareOrders = 0, perShift = 0, perDose = 0] = PAY[user.login] ?? []
      store.update('users', user.id, { salary, share, shareOrders, perShift, perDose, ...(PAY[user.login] && { createdAt: `${months[0]}-01T09:00:00` }) })
    }
    const doctors = ['doktor', 'doktor2', 'doktor3', 'doktor4', 'doktor5'].map((login) => store.all('users', { login })[0]).filter(Boolean), cashier = store.all('users', { role: 'cashier' })[0], count = store.count('patients')
    months.forEach((month, m) => {
      for (let n = 0; n < 120; n++) {
        const doctor = doctors[n % doctors.length], at = `${month}-${String(1 + ((n * 5) % 27)).padStart(2, '0')}T${String(9 + (n % 8)).padStart(2, '0')}:30:00`
        if (at.slice(0, 10) >= day) continue // bugun va kelajak kunlarga yozilmaydi
        const [source, name, price, doctorId] = n % 4 === 3 ? ['lab', 'Biokimyoviy qon tahlili', 95000, doctor.id] : n % 5 === 4 ? ['stay', 'Palata: 4-palata', 250000, doctor.id] : ['appointment', `Qabul: ${doctor.specialty}`, doctor.price, doctor.id]
        const qty = source === 'appointment' ? 4 + ((n + m) % 3) : 3, total = price * qty, patientId = (n * 3) % count + 1
        const invoice = store.insert('invoices', { patientId, items: [{ name, price, qty }], total, paid: total, status: 'paid', source, doctorId, createdBy: cashier?.id ?? keeper.id, createdAt: at })
        store.insert('payments', { invoiceId: invoice.id, patientId, amount: total, method: ['cash', 'card', 'click', 'payme'][n % 4], note: '', cashierId: cashier?.id ?? keeper.id, createdAt: at })
      }
      for (const [category, amount, date] of month === day.slice(0, 7) ? [] : [['Ijara', 3000000, '05'], ['Kommunal', 850000 + m * 90000, '12'], ['Dori-darmon', 1400000 + m * 150000, '15'], ['Reklama', 600000, '20']]) store.insert('expenses', { category, amount, method: 'transfer', note: '', userId: null, month: null, billId: null, createdBy: keeper.id, createdAt: `${month}-${date}T15:00:00` })
    })
    store.insert('bills', { supplier: 'Sinov Farm', amount: 2958000, paid: 0, status: 'open', note: '', createdBy: keeper.id, createdAt: `${addDays(day, -5)}T10:00:00` })
    store.insert('bills', { supplier: 'Namuna Med', amount: 3191500, paid: 0, status: 'open', note: '', createdBy: keeper.id, createdAt: `${addDays(day, -5)}T10:05:00` })
    // Kecha kechqurun kassa topshirilgan, kassada mayda pul qoldirilgan.
    const night = `${addDays(day, -1)}T19:00:00`, before = (name) => store.all(name).filter((x) => x.createdAt <= night).reduce((id, x) => Math.max(id, x.id), 0)
    store.insert('cashCounts', { expected: 1240000, counted: 1240000, handed: 1040000, diff: 0, note: '', paymentId: before('payments'), expenseId: before('expenses'), createdBy: cashier?.id ?? keeper.id, createdAt: night })
  })
}

// Sinov doktorlarining rasmlari dizayn faylidan olingan, public/people papkasida turadi.
export const seedDemoPhotos = (store) => {
  for (const [login, n] of [['doktor', 1], ['doktor2', 5], ['doktor3', 3], ['doktor4', 4], ['doktor5', 6], ['hamshira', 2], ['hamshira2', 7]]) for (const u of store.all('users', { login })) if (!u.photo) store.update('users', u.id, { photo: `./people/${n}.jpg` })
}

export function seedDemo(store, auth) {
  store.transaction(() => {
    const start = now(), day = today()
    const hash = auth.hash('demo123')
    for (const [login, name, role, specialty, room, price] of DEMO_USERS) {
      store.insert('users', { login, name, role, specialty, department: DEPARTMENT[login] ?? '', room, price, phone: '', passHash: hash, active: true, createdAt: start,
        // Kardiologning bugun dam olish kuni: qabulxona ekranida chiqmasligi ko'rinib tursin.
        workDays: login === 'doktor4' ? [1, 2, 3, 4, 5, 6, 7].filter((d) => d !== weekday(day)) : null })
    }
    for (const [name, category, price, panel = 'free'] of SERVICES) store.insert('services', { name, category, price, panel, active: true })
    for (const [key, value] of [['clinicName', 'Shifo Med klinikasi (demo)'], ['phone', '+998 00 000 00 00'], ['address', 'Toshkent']]) store.insert('settings', { key, value })
    PATIENTS.forEach(([name, birth, gender, blood, allergies, chronic], i) => {
      store.insert('patients', {
        cardNo: `MS-${String(i + 1).padStart(5, '0')}`, name, birth, gender, blood, allergies, chronic,
        // Sinov raqami: haqiqiy JShShIR 0 bilan boshlanmaydi. Yarmida bo'sh, DMED sahifasida ikkala holat ko'rinsin.
        pinfl: i % 2 ? '' : String(i + 1).padStart(14, '0'),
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
        store.insert('records', { patientId, doctorId: doctor.id, appointmentId: a.id, createdAt: at, complaint, diagnosis, icd, treatment, pressure: `${115 + (n % 4) * 10}/${75 + (n % 3) * 5}`, temperature: (36.5 + (n % 5) / 5).toFixed(1), pulse: String(68 + (n % 6) * 3), weight: '', notes: '', department: doctor.department, extra: EXTRA[doctor.department], sync: '' })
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
    // Palatalar va yotgan bemorlar
    for (const [name, type, floor, beds, price] of WARDS) store.insert('wards', { name, type, floor, beds, price, active: true })
    for (const [patientId, wardId, bed, doctorId, back, reason] of [[1, 1, 1, 4, 3, 'Bosimni nazorat qilish'], [7, 1, 3, 5, 1, "Bel og'rig'i, muolaja"], [4, 4, 1, 5, 4, 'Qand miqdorini barqarorlashtirish'], [3, 3, 2, 6, 2, 'Astma kuzatuvi']]) {
      const at = `${addDays(day, -back)}T10:20:00`
      store.insert('stays', { patientId, wardId, bed, doctorId, reason, status: 'active', admittedAt: at, since: at, charges: [], createdBy: 3 })
    }
    // Apteka: boshlang'ich kirim va bitta sotuv
    PRODUCTS.forEach(([name, kind, unit, price, qty, minQty, life]) => {
      const product = store.insert('products', { name, kind, unit, price, qty, minQty, expires: life ? addDays(day, life) : '', active: true })
      store.insert('stockMoves', { productId: product.id, type: 'in', qty: qty + (product.id === 1 ? 4 : 0), left: qty + (product.id === 1 ? 4 : 0), note: 'Birinchi kirim', createdBy: 10, createdAt: `${addDays(day, -6)}T09:00:00` })
    })
    seedDemoStore(store, auth)
    seedDemoManager(store, auth)
    const sold = bill(2, [{ name: 'Seftriakson 1 g', price: 12000, qty: 4 }], 'pharmacy', null, start, true, 'card')
    store.insert('stockMoves', { productId: 1, type: 'sale', qty: -4, left: 84, patientId: 2, invoiceId: sold.id, note: '', createdBy: 10, createdAt: start })

    // Tahlillar: tayyor va kutilayotgan
    const lab = (patientId, serviceId, doctorId, at, results) => {
      const service = store.get('services', serviceId)
      const invoice = bill(patientId, [{ name: service.name, price: service.price, qty: 1 }], 'lab', doctorId, at, !!results, 'card')
      store.insert('orders', { patientId, doctorId, serviceId, invoiceId: invoice.id, name: service.name, panel: service.panel, note: '', status: results ? 'done' : 'new', results: (results ?? []).map(([name, value, unit, norm]) => ({ name, value, unit, norm, flag: flagOf(value, norm) })), conclusion: '', createdAt: at, doneAt: results ? addMinutes(at, 90) : null, doneBy: results ? 11 : null })
    }
    lab(1, 4, 4, `${addDays(day, -3)}T11:00:00`, [['Gemoglobin', '138', 'g/l', '120-160'], ['Leykotsitlar', '10.8', '10⁹/l', '4-9'], ['Trombotsitlar', '245', '10⁹/l', '150-400'], ['EChT', '21', 'mm/soat', '2-15']])
    lab(4, 6, 5, `${addDays(day, -2)}T09:00:00`, [['Glyukoza', '9.4', 'mmol/l', '3.9-6.1']])
    lab(1, 10, 4, start, null)
    lab(5, 4, 4, start, null)
    // Klinikaga kelguncha bo'lgan tarix
    for (const [patientId, kind, title, period, note] of [[1, 'surgery', 'Appendektomiya', '2004', 'Asoratsiz'], [1, 'disease', "O'pka yallig'lanishi", '2019', 'Statsionarda davolangan'], [1, 'injection', 'Seftriakson, 7 kun', '2019', ''], [4, 'disease', 'Qandli diabet aniqlangan', '2015', '']]) {
      store.insert('pastHistory', { patientId, kind, title, period, note, createdBy: 4, createdAt: start })
    }
    LEADS.forEach(([name, source, interest, status, next], i) => store.insert('leads', { name, source, interest, status, phone: `+998 00 111 00 ${String(i + 1).padStart(2, '0')}`, note: '', nextAt: next === null ? '' : addDays(day, next), createdBy: 1, createdAt: `${addDays(day, -i)}T12:00:00`, updatedAt: start }))

    // Bugungi smenada kimga qaysi bemor biriktirilgani
    for (const [patientId, nurseId, doctorId] of [[1, 7, 4], [4, 8, 5], [5, 7, 4]]) store.insert('shiftPatients', { date: day, patientId, nurseId, doctorId, createdBy: 2, createdAt: start })
    // Qilinadigan ishlar
    for (const [title, userId, patientId, date, time, createdBy] of [
      ["Bosimini kuniga ikki marta o'lchab, kartaga yozish", null, 1, day, '18:00', 4], ['Bog\'lamni almashtirish', 7, 5, day, '', 4],
      ['Muolaja xonasidagi dorilar qoldig\'ini sanash', null, null, addDays(day, 1), '10:00', 1], ["Tahlil natijasini ko'rib, davolashni yangilash", 4, 1, day, '', 4],
    ]) store.insert('tasks', { title, userId, patientId, date, time, status: 'open', createdBy, createdAt: start })

    // Eslatmani darhol ko'rish uchun: bir ukol hozir, biri 12 daqiqadan keyin.
    const soon = store.insert('prescriptions', { patientId: 5, doctorId: 4, nurseId: 7, serviceId: 1, drug: 'Ketorolak', dose: '30 mg', route: 'im', times: [], days: 1, startDate: day, note: 'Og\'riq kuchli bo\'lsa', status: 'active', createdAt: start })
    for (const m of [2, 12]) {
      const dueAt = addMinutes(start, m).slice(0, 16) + ':00'
      store.insert('injections', { prescriptionId: soon.id, patientId: 5, dueAt, status: 'pending', note: '', reminded: 0 })
    }
    store.update('prescriptions', soon.id, { times: store.all('injections', { prescriptionId: soon.id }).map((x) => x.dueAt.slice(11, 16)) })
  })
  seedDemoFinance(store, auth)
  seedDemoPhotos(store)
}
