// Jadvallar tavsifi. SQLite ham, brauzerdagi demo baza ham shu faylga tayanadi.
// Turlar: text, int, bool, json
export const SCHEMA = {
  users: {
    name: 'text', login: 'text', passHash: 'text', role: 'text', specialty: 'text', department: 'text',
    room: 'text', phone: 'text', price: 'int', active: 'bool', createdAt: 'text',
    photo: 'text', // kichik rasm: data:image/jpeg yoki dastur ichidagi fayl manzili
    workDays: 'json', // doktor va hamshiraning ish kunlari: 1 dushanba ... 7 yakshanba, bo'sh bo'lsa har kuni
    // Oylik qoidasi: belgilangan maosh, qabuldan foiz, tayinlagan ukol va tahlildan foiz, har smenaga, har ukolga
    salary: 'int', share: 'int', shareOrders: 'int', perShift: 'int', perDose: 'int',
  },
  // Ish jadvalidan farq qilgan kun: xodim kelmadi yoki dam olish kuni keldi.
  attendance: { userId: 'int', date: 'text', here: 'bool', createdBy: 'int', createdAt: 'text' },
  sessions: { tokenHash: 'text', userId: 'int', expiresAt: 'text' },
  patients: {
    cardNo: 'text', name: 'text', birth: 'text', gender: 'text', phone: 'text', address: 'text',
    blood: 'text', allergies: 'text', chronic: 'text', pinfl: 'text', createdAt: 'text', createdBy: 'int',
  },
  appointments: {
    patientId: 'int', doctorId: 'int', date: 'text', time: 'text', reason: 'text',
    status: 'text', invoiceId: 'int', createdBy: 'int', createdAt: 'text',
  },
  records: {
    patientId: 'int', doctorId: 'int', appointmentId: 'int', createdAt: 'text', updatedAt: 'text',
    complaint: 'text', pressure: 'text', temperature: 'text', pulse: 'text', weight: 'text',
    diagnosis: 'text', icd: 'text', treatment: 'text', notes: 'text',
    department: 'text', extra: 'json', sync: 'text', syncAt: 'text', syncNote: 'text',
  },
  // Klinikaga kelguncha bo'lgan kasalliklar, ukollar, operatsiyalar: bemor so'zidan yoziladi
  pastHistory: { patientId: 'int', kind: 'text', title: 'text', period: 'text', note: 'text', createdBy: 'int', createdAt: 'text' },
  orders: {
    patientId: 'int', doctorId: 'int', serviceId: 'int', invoiceId: 'int', name: 'text', panel: 'text', note: 'text', status: 'text',
    results: 'json', conclusion: 'text', createdAt: 'text', doneAt: 'text', doneBy: 'int',
  },
  // Rentgen, UZI, tahlil qog'ozi va boshqa hujjatlar. Faylning o'zi bazada emas: serverda data/files/, sinovda brauzer xotirasida (key bo'yicha).
  files: {
    patientId: 'int', orderId: 'int', kind: 'text', name: 'text', type: 'text', size: 'int', note: 'text', thumb: 'text', key: 'text', createdBy: 'int', createdAt: 'text',
  },
  leads: {
    name: 'text', phone: 'text', source: 'text', interest: 'text', status: 'text', note: 'text', nextAt: 'text',
    patientId: 'int', createdBy: 'int', createdAt: 'text', updatedAt: 'text',
  },
  prescriptions: {
    patientId: 'int', doctorId: 'int', nurseId: 'int', serviceId: 'int', invoiceId: 'int',
    drug: 'text', dose: 'text', route: 'text', times: 'json', days: 'int', startDate: 'text',
    note: 'text', status: 'text', createdAt: 'text',
    walkIn: 'bool', prescriber: 'text', createdBy: 'int', // ko'chadan ukolga kelgan odam: retseptni yozgan shifokor va kim qabul qilgani
  },
  injections: {
    prescriptionId: 'int', patientId: 'int', dueAt: 'text', status: 'text',
    doneAt: 'text', doneBy: 'int', note: 'text', reminded: 'int',
  },
  // Qilinadigan ishlar. userId bo'sh bo'lsa, ish barcha hamshiralarga berilgan.
  tasks: {
    title: 'text', userId: 'int', patientId: 'int', date: 'text', time: 'text', status: 'text',
    createdBy: 'int', createdAt: 'text', doneBy: 'int', doneAt: 'text', reminded: 'bool',
  },
  // Smenada qaysi bemorga kim qaraydi: bir kun va bir bemorga bitta yozuv.
  shiftPatients: { date: 'text', patientId: 'int', nurseId: 'int', doctorId: 'int', createdBy: 'int', createdAt: 'text' },
  notifications: {
    userId: 'int', type: 'text', title: 'text', body: 'text', link: 'text', read: 'bool', createdAt: 'text',
  },
  // Ilova yopiq turganda eslatma yuboriladigan telefonlar (server/push.js). endpoint: brauzerning o'zi bergan manzil.
  pushes: { userId: 'int', endpoint: 'text', origin: 'text', createdAt: 'text' },
  services: { name: 'text', category: 'text', panel: 'text', price: 'int', active: 'bool' },
  invoices: {
    patientId: 'int', items: 'json', total: 'int', paid: 'int', status: 'text',
    source: 'text', doctorId: 'int', createdBy: 'int', createdAt: 'text',
  },
  payments: {
    invoiceId: 'int', patientId: 'int', amount: 'int', method: 'text', note: 'text',
    cashierId: 'int', createdAt: 'text',
  },
  // userId va month: oylik yoki avans. billId: yetkazib beruvchi qarzi. method bo'sh bo'lsa naqd (eski yozuvlar).
  expenses: { category: 'text', amount: 'int', note: 'text', method: 'text', userId: 'int', month: 'text', billId: 'int', createdBy: 'int', createdAt: 'text' },
  payAdjust: { userId: 'int', month: 'text', kind: 'text', amount: 'int', note: 'text', createdBy: 'int', createdAt: 'text' }, // mukofot va ushlab qolish
  payrolls: { month: 'text', userId: 'int', parts: 'json', bonus: 'int', fine: 'int', gross: 'int', tax: 'int', social: 'int', net: 'int', createdBy: 'int', createdAt: 'text' }, // tasdiqlangan oy
  bills: { supplier: 'text', amount: 'int', paid: 'int', status: 'text', note: 'text', createdBy: 'int', createdAt: 'text' }, // yetkazib beruvchiga qarz
  cashCounts: { expected: 'int', counted: 'int', handed: 'int', diff: 'int', note: 'text', paymentId: 'int', expenseId: 'int', createdBy: 'int', createdAt: 'text' }, // kassani topshirish
  // Hamma xonalar shu jadvalda. kind: ward (palata), doctor (doktor xonasi), other. Bo'sh bo'lsa palata (eski yozuvlar).
  wards: { name: 'text', kind: 'text', type: 'text', floor: 'text', beds: 'int', price: 'int', active: 'bool' },
  stays: {
    patientId: 'int', wardId: 'int', bed: 'int', doctorId: 'int', reason: 'text', status: 'text',
    admittedAt: 'text', since: 'text', charges: 'json', dischargedAt: 'text', invoiceId: 'int', createdBy: 'int',
  },
  // qty, minQty, expires: aptekadagi qoldiq. Ombordagi qoldiq lots jadvalida, har bir kirim alohida partiya.
  products: { name: 'text', kind: 'text', unit: 'text', price: 'int', qty: 'int', minQty: 'int', expires: 'text', active: 'bool', cost: 'int', minStock: 'int' },
  lots: { productId: 'int', qty: 'int', expires: 'text', cost: 'int', supplier: 'text', createdAt: 'text' },
  stockMoves: { // place: store (ombor) yoki bo'sh (apteka). party: kimdan keldi yoki qaysi bo'limga ketdi
    place: 'text', party: 'text', cost: 'int',
    productId: 'int', type: 'text', qty: 'int', left: 'int', patientId: 'int', invoiceId: 'int',
    note: 'text', createdBy: 'int', createdAt: 'text',
  },
  settings: { key: 'text', value: 'text' },
  audit: { userId: 'int', action: 'text', detail: 'text', createdAt: 'text' },
}

export const INDEXES = [
  ['users', 'login', true], ['sessions', 'tokenHash', true], ['settings', 'key', true],
  ['appointments', 'date'], ['appointments', 'patientId'], ['records', 'patientId'],
  ['prescriptions', 'patientId'], ['shiftPatients', 'date'], ['injections', 'dueAt'], ['injections', 'prescriptionId'],
  ['injections', 'patientId'], ['notifications', 'userId'], ['pushes', 'userId'], ['invoices', 'patientId'],
  ['invoices', 'status'], ['payments', 'invoiceId'], ['payments', 'createdAt'],
  ['orders', 'patientId'], ['files', 'patientId'], ['files', 'orderId'], ['orders', 'status'], ['pastHistory', 'patientId'], ['leads', 'status'],
  ['stays', 'status'], ['stays', 'patientId'], ['stockMoves', 'createdAt'], ['stockMoves', 'invoiceId'], ['lots', 'productId'],
  ['expenses', 'createdAt'], ['expenses', 'month'], ['payAdjust', 'month'], ['payrolls', 'month'],
]

export const ROLES = {
  admin: 'Admin (dasturchi)', ceo: 'CEO', manager: 'Menejer', reception: 'Qabulxona',
  doctor: 'Doktor', nurse: 'Hamshira', cashier: 'Kassir', accountant: 'Buxgalter', pharmacist: 'Aptekachi', storekeeper: 'Omborchi', lab: 'Laborant',
}
export const ROUTES = { im: 'Mushak ichiga', iv: 'Vena ichiga', sc: 'Teri ostiga', drip: 'Tomchilab' }
export const METHODS = { cash: 'Naqd', card: 'Karta', click: 'Click', payme: 'Payme', transfer: "O'tkazma" }
export const INCOMES = { appointment: 'Doktor qabuli', injection: 'Ukollar', service: 'Tahlil va xizmatlar', lab: 'Laboratoriya', stay: 'Palatalar', pharmacy: 'Apteka' }
export const EXPENSES = Object.fromEntries(['Dori-darmon', 'Kommunal', "Xo'jalik", 'Ijara', 'Soliq', 'Jihoz va ta\'mir', 'Reklama', 'Boshqa'].map((x) => [x, x]))
export const ROOMS = { doctor: 'Doktor xonasi', ward: 'Palata', other: 'Oddiy xona' }
export const WARDS = { common: 'Umumiy', lux: 'Lyuks', intensive: 'Reanimatsiya', child: 'Bolalar', day: 'Kunduzgi' }
export const KINDS = { drug: 'Dori', item: 'Mahsulot' }
export const MOVES = { in: 'Kirim', out: 'Chiqim', sale: 'Bemorga berildi', return: 'Qaytdi', shop: "Aptekaga o'tkazildi", place: "Bo'limga berildi", off: 'Hisobdan chiqarildi', count: 'Sanab tuzatildi' }
export const FILES = { xray: 'Rentgen', lab: 'Tahlil natijasi', ultrasound: 'UZI', ct: 'MRT yoki KT', ecg: 'EKG', other: 'Boshqa hujjat' }
// Yuklash mumkin bo'lgan fayllar. Brauzer faylni faqat shu tur bilan ochadi, shuning uchun ichida kod bo'lgan sahifa ishga tushmaydi.
export const FILE_TYPES = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', dcm: 'application/dicom',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}
export const FILE_LIMIT = 30 * 1024 * 1024
export const PAST = { disease: 'Kasallik', injection: 'Ukol yoki dori', surgery: 'Operatsiya', vaccine: 'Emlash', other: 'Boshqa' }
export const LEADS = { new: 'Yangi', contacted: "Bog'lanildi", booked: 'Qabulga yozildi', came: 'Keldi', lost: "Yo'qotildi" }
export const SOURCES = { instagram: 'Instagram', telegram: 'Telegram', facebook: 'Facebook', site: 'Sayt', call: "Qo'ng'iroq", friend: 'Tanishidan', other: 'Boshqa' }
export const APPT = { waiting: 'Kutmoqda', in_progress: 'Qabulda', done: 'Yakunlandi', cancelled: 'Bekor qilindi' }
