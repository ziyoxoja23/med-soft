// Jadvallar tavsifi. SQLite ham, brauzerdagi demo baza ham shu faylga tayanadi.
// Turlar: text, int, bool, json
export const SCHEMA = {
  users: {
    name: 'text', login: 'text', passHash: 'text', role: 'text', specialty: 'text',
    room: 'text', phone: 'text', price: 'int', active: 'bool', createdAt: 'text',
  },
  sessions: { tokenHash: 'text', userId: 'int', expiresAt: 'text' },
  patients: {
    cardNo: 'text', name: 'text', birth: 'text', gender: 'text', phone: 'text', address: 'text',
    blood: 'text', allergies: 'text', chronic: 'text', createdAt: 'text', createdBy: 'int',
  },
  appointments: {
    patientId: 'int', doctorId: 'int', date: 'text', time: 'text', reason: 'text',
    status: 'text', invoiceId: 'int', createdBy: 'int', createdAt: 'text',
  },
  records: {
    patientId: 'int', doctorId: 'int', appointmentId: 'int', createdAt: 'text', updatedAt: 'text',
    complaint: 'text', pressure: 'text', temperature: 'text', pulse: 'text', weight: 'text',
    diagnosis: 'text', icd: 'text', treatment: 'text', notes: 'text',
  },
  prescriptions: {
    patientId: 'int', doctorId: 'int', nurseId: 'int', serviceId: 'int', invoiceId: 'int',
    drug: 'text', dose: 'text', route: 'text', times: 'json', days: 'int', startDate: 'text',
    note: 'text', status: 'text', createdAt: 'text',
  },
  injections: {
    prescriptionId: 'int', patientId: 'int', dueAt: 'text', status: 'text',
    doneAt: 'text', doneBy: 'int', note: 'text', reminded: 'int',
  },
  notifications: {
    userId: 'int', type: 'text', title: 'text', body: 'text', link: 'text', read: 'bool', createdAt: 'text',
  },
  services: { name: 'text', category: 'text', price: 'int', active: 'bool' },
  invoices: {
    patientId: 'int', items: 'json', total: 'int', paid: 'int', status: 'text',
    source: 'text', doctorId: 'int', createdBy: 'int', createdAt: 'text',
  },
  payments: {
    invoiceId: 'int', patientId: 'int', amount: 'int', method: 'text', note: 'text',
    cashierId: 'int', createdAt: 'text',
  },
  expenses: { category: 'text', amount: 'int', note: 'text', createdBy: 'int', createdAt: 'text' },
  settings: { key: 'text', value: 'text' },
  audit: { userId: 'int', action: 'text', detail: 'text', createdAt: 'text' },
}

export const INDEXES = [
  ['users', 'login', true], ['sessions', 'tokenHash', true], ['settings', 'key', true],
  ['appointments', 'date'], ['appointments', 'patientId'], ['records', 'patientId'],
  ['prescriptions', 'patientId'], ['injections', 'dueAt'], ['injections', 'prescriptionId'],
  ['injections', 'patientId'], ['notifications', 'userId'], ['invoices', 'patientId'],
  ['invoices', 'status'], ['payments', 'invoiceId'], ['payments', 'createdAt'],
]

export const ROLES = {
  admin: 'Admin (dasturchi)', ceo: 'CEO', reception: 'Reception',
  doctor: 'Doktor', nurse: 'Hamshira', cashier: 'Kassir',
}
export const ROUTES = { im: 'Mushak ichiga', iv: 'Vena ichiga', sc: 'Teri ostiga', drip: 'Tomchilab' }
export const METHODS = { cash: 'Naqd', card: 'Karta', click: 'Click', payme: 'Payme', transfer: "O'tkazma" }
export const APPT = { waiting: 'Kutmoqda', in_progress: 'Qabulda', done: 'Yakunlandi', cancelled: 'Bekor qilindi' }
