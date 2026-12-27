import { useEffect, useState } from 'react'
import { APPT, METHODS, ROUTES } from '../../core/schema.js'
import { addDays, addMinutes, now, today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { hour, money, num } from '../lib/format.js'
import { CalendarRange, ChevronDown } from 'lucide-react'
import { DEPARTMENTS, SPECIALTIES, fieldsOf } from '../../core/specialties.js'
import { Badge, Button, Form, Modal, PatientPicker, useApp } from '../ui.jsx'

export const WEEK = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
const APPT_TONE = { waiting: 'amber', in_progress: 'blue', done: 'green', cancelled: 'red' }
export const ApptBadge = ({ status }) => <Badge outline tone={APPT_TONE[status]}>{APPT[status]}</Badge>
export const InvoiceBadge = ({ invoice: i }) => (i.paid > i.total ? <Badge outline tone="red">Pul qaytarilsin</Badge>
  : <Badge outline tone={{ unpaid: 'red', partial: 'amber', paid: 'green', void: 'gray' }[i.status]}>{{ unpaid: "To'lanmagan", partial: "Qisman to'langan", paid: "To'langan", void: 'Bekor qilingan' }[i.status]}</Badge>)
export const PaidBadge = ({ status }) => (status === 'paid' ? <Badge outline tone="green">To'langan</Badge> : status === 'void' || !status ? <Badge>-</Badge> : <Badge outline tone="red">To'lanmagan</Badge>)

export const doseState = (d, time = now()) => (d.status !== 'pending' ? d.status : addMinutes(d.dueAt, 15) < time ? 'late' : d.dueAt <= addMinutes(time, 30) ? 'due' : 'later')
export const DOSE = { late: ['red', 'Kechikdi'], due: ['amber', 'Hozir'], later: ['blue', 'Kutilmoqda'], done: ['green', 'Qilindi'], skipped: ['gray', 'Qilinmadi'], cancelled: ['gray', "To'xtatilgan"] }

const GENDERS = [['', 'Tanlang'], ['male', 'Erkak'], ['female', 'Ayol']]

const COMMON = ['Penitsillin', 'Analgin', 'Novokain', 'Aspirin', 'Yod']
// "Yo'q" bosilsa maydon tozalanadi, "Bor" bosilsa nimaga allergiyasi borligi yoziladi.
function AllergyInput({ value, onChange, id }) {
  const [has, setHas] = useState(!!value)
  const list = value.split(',').map((x) => x.trim()).filter(Boolean)
  const toggle = (name) => onChange((list.includes(name) ? list.filter((x) => x !== name) : [...list, name]).join(', '))
  return (
    <div className="allergy-input"><div className="chips"><button type="button" aria-pressed={!has} onClick={() => { setHas(false); onChange('') }}>Yo'q</button><button type="button" aria-pressed={has} onClick={() => setHas(true)}>Bor</button></div>
      {has && <><input id={id} required value={value} onChange={(e) => onChange(e.target.value)} placeholder="Nimaga allergiyasi bor" aria-label="Nimaga allergiyasi bor" autoComplete="off" />
        <div className="chips">{COMMON.map((name) => <button key={name} type="button" aria-pressed={list.includes(name)} onClick={() => toggle(name)}>{name}</button>)}</div>
        <small>Doktor shu dorini tayinlasa, tizim ogohlantiradi</small></>}</div>
  )
}
export const allergyField = (show) => ({ name: 'allergies', label: 'Allergiyasi bormi?', type: 'custom', span: 'full', show, render: (v, set, all, id) => <AllergyInput id={id} value={v} onChange={set} /> })
export const AllergyForm = ({ patient, onClose }) => <Modal title="Allergiya" onClose={onClose}><p className="question"><b>{patient.name}</b></p><Form fields={[allergyField()]} initial={patient} onCancel={onClose} onSubmit={async (v) => { await send('patients.allergies', { id: patient.id, ...v }); onClose() }} /></Modal>

export function PatientForm({ patient, onClose, onSaved }) {
  const fields = [
    { name: 'name', label: 'Ism va familiya', required: true, span: 'full' },
    { name: 'phone', label: 'Telefon', required: true, type: 'tel', placeholder: '+998 90 123 45 67' },
    { name: 'birth', label: "Tug'ilgan sana", type: 'date', max: today() },
    { name: 'gender', label: 'Jinsi', type: 'select', required: true, options: GENDERS },
    { name: 'blood', label: 'Qon guruhi', type: 'select', options: ['', 'O(I) Rh+', 'O(I) Rh-', 'A(II) Rh+', 'A(II) Rh-', 'B(III) Rh+', 'B(III) Rh-', 'AB(IV) Rh+', 'AB(IV) Rh-'].map((b) => [b, b || "Noma'lum"]) },
    { name: 'address', label: 'Manzil', span: 'full' },
    allergyField(),
    { name: 'chronic', label: 'Surunkali kasalliklar' },
    { name: 'pinfl', label: 'JShShIR (PINFL)', placeholder: '14 ta raqam', span: 'full', hint: "Majburiy emas, bilmasangiz bo'sh qoldiring" },
  ]
  return <Modal title={patient ? "Bemor ma'lumotlari" : 'Yangi bemor'} onClose={onClose}><Form fields={fields} initial={patient} onCancel={onClose}
    onSubmit={async (v) => { const row = await send(patient ? 'patients.update' : 'patients.create', { ...v, id: patient?.id }); onClose(); onSaved?.(row) }} /></Modal>
}

// Faqat shu kuni ishda bo'lgan doktorlar chiqadi.
export function DoctorPick({ value, onChange, date, id }) {
  const { data } = useData('doctors.day', { date })
  const here = data?.filter((d) => d.here)
  useEffect(() => { if (value && here && !here.some((d) => d.id === Number(value))) onChange('') }, [value, data])
  if (!here) return null
  if (!here.length) return <p className="muted">Bu kuni ishda doktor yo'q</p>
  return <div className="doctor-pick" id={id} role="group" aria-label="Doktor">{here.map((d) => <button key={d.id} type="button" aria-pressed={d.id === Number(value)} onClick={() => onChange(d.id)}><b>{d.name}</b><small>{d.specialty || 'Shifokor'}{d.room && `, ${d.room}`}</small><small>{d.price ? money(d.price) : 'bepul'}{d.waiting > 0 && `, ${d.waiting} kutmoqda`}</small></button>)}</div>
}
export const doctorField = (value = '', day) => ({ name: 'doctorId', label: 'Doktor', required: true, type: 'custom', span: 'full', value, render: (v, set, all, id) => <DoctorPick id={id} value={v} onChange={set} date={day ?? all.date} /> })
export const needDoctor = (v) => { if (!v.doctorId) throw new Error('Doktorni tanlang') }

export function AppointmentForm({ patientId = '', doctorId = '', onClose }) {
  const [h, m] = hour(addMinutes(now(), 30)).split(':')
  const fields = [
    { name: 'patientId', label: 'Bemor', required: true, type: 'custom', span: 'full', value: patientId, render: (v, set, all, id) => <PatientPicker id={id} value={v} onChange={set} /> },
    { name: 'date', label: 'Sana', type: 'date', required: true, min: today(), value: today() },
    { name: 'time', label: 'Vaqt', type: 'time', required: true, value: `${h}:${m < 30 ? '00' : '30'}` },
    doctorField(doctorId),
    { name: 'reason', label: 'Sabab yoki shikoyat', span: 'full' },
  ]
  return <Modal title="Qabulga yozish" onClose={onClose}><Form fields={fields} submit="Yozish" onCancel={onClose} onSubmit={async (v) => { needDoctor(v); await send('appointments.create', v); onClose() }} /></Modal>
}

const personFields = (isNew) => [
  { name: 'mode', label: 'Klinikaga birinchi kelishimi?', type: 'custom', span: 'full', value: 'new', render: (v, set) => <div className="chips">{[['new', 'Birinchi marta'], ['old', 'Kartasi bor']].map(([k, label]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => set(k)}>{label}</button>)}</div> },
  { name: 'patientId', label: 'Bemor', required: true, type: 'custom', span: 'full', show: (v) => !isNew(v), render: (v, set, all, id) => <PatientPicker id={id} value={v} onChange={set} /> },
  { name: 'name', label: 'Ism va familiya', required: true, span: 'full', show: isNew }, { name: 'phone', label: 'Telefon', required: true, type: 'tel', placeholder: '+998 90 123 45 67', show: isNew },
  { name: 'birth', label: "Tug'ilgan sana", type: 'date', max: today(), show: isNew }, { name: 'gender', label: 'Jinsi', type: 'select', required: true, options: GENDERS, show: isNew },
  allergyField(isNew),
]

// Ko'chadan faqat ukol olgani kelgan odam: birinchi ukol hozir qilinadi, hamshiraga eslatma darhol boradi.
export function InjectionWalkInForm({ onClose }) {
  const isNew = (v) => v.mode === 'new'
  const services = useData('services.list'), products = useData('products.list')
  const [clock] = useState(() => hour(now()))
  if (!services.data) return null
  const injections = services.data.filter((s) => s.category === 'injection' && s.active)
  const later = (n) => [clock, ...Array.from({ length: n - 1 }, (_, i) => hour(addMinutes(now(), Math.round((i + 1) * (n === 2 ? 12 : 8) * 60))))]
  const sum = (v) => (injections.find((s) => s.id === Number(v.serviceId))?.price ?? 0) * v.times.length * (v.days || 0)
  const fields = [
    ...personFields(isNew),
    { name: 'drug', label: 'Dori nomi', required: true, span: 'wide', placeholder: 'Seftriakson', suggest: products.data?.filter((p) => p.active && p.kind === 'drug' && p.qty > 0).map((p) => p.name) }, { name: 'dose', label: 'Doza', required: true, span: 'quarter', placeholder: '1 g' },
    { name: 'route', label: 'Yuborish usuli', type: 'select', value: 'im', options: Object.entries(ROUTES) },
    { name: 'prescriber', label: 'Retseptni kim yozgan?', placeholder: 'Shifokor yoki klinika nomi' },
    { name: 'days', label: 'Necha kun', type: 'number', required: true, min: 1, max: 60, value: 1 },
    { name: 'serviceId', label: 'Hisobga yoziladigan xizmat', type: 'select', value: injections[0]?.id ?? '', options: [...injections.map((s) => [s.id, `${s.name} (${money(s.price)})`]), ['', 'Hisobga yozilmasin']] },
    { name: 'times', label: 'Ukol vaqtlari', type: 'custom', span: 'full', value: later(1), hint: "Birinchi ukol hozir. Keyingi kunlari ham shu soatlarda eslatiladi", render: (times, set) => (
      <div className="times">
        <div className="chips">{[1, 2, 3].map((n) => <button key={n} type="button" aria-pressed={times.length === n} onClick={() => set(later(n))}>Kuniga {n} mahal</button>)}</div>
        {times.length > 1 && <div className="time-row">{times.slice(1).map((t, i) => <input key={i} type="time" required aria-label={`${i + 2}-ukol vaqti`} value={t} onChange={(e) => set(times.map((x, j) => (j === i + 1 ? e.target.value : x)))} />)}</div>}
      </div>
    ) },
    { name: 'note', label: 'Hamshiraga izoh', placeholder: 'Sekin yuborilsin', span: 'full' },
  ]
  return <Modal wide title="Ukolga keldi" onClose={onClose}><Form fields={fields} submit="Hamshirani chaqirish" onCancel={onClose} onSubmit={async ({ mode, patientId, name, phone, birth, gender, allergies, ...v }) => {
    if (mode === 'old' && !patientId) throw new Error('Bemorni tanlang')
    await send('injections.walkIn', { ...v, ...(mode === 'old' ? { patientId } : { name, phone, birth, gender, allergies }) }); onClose()
  }}>{(v) => <p className="sum">Jami {num(v.times.length * (v.days || 0))} ta ukol{sum(v) > 0 && `, ${money(sum(v))}`}</p>}</Form></Modal>
}

// Oldindan yozilmay kelgan odam: kartasi va bugungi navbati bitta oynada ochiladi.
export function WalkInForm({ doctorId, onClose }) {
  const isNew = (v) => v.mode === 'new'
  const fields = [
    ...personFields(isNew),
    doctorField(doctorId, today()),
    { name: 'reason', label: 'Sabab yoki shikoyat', span: 'full' },
  ]
  return <Modal title="Bemor keldi" onClose={onClose}><Form fields={fields} submit="Navbatga qo'yish" onCancel={onClose} onSubmit={async ({ mode, patientId, ...v }) => {
    if (mode === 'old' && !patientId) throw new Error('Bemorni tanlang')
    needDoctor(v)
    await send('appointments.walkIn', mode === 'old' ? { patientId, doctorId: v.doctorId, reason: v.reason } : v); onClose()
  }} /></Modal>
}

export function RecordForm({ patientId, appointmentId, record, onClose, onSaved }) {
  const { user } = useApp()
  const own = Object.entries(SPECIALTIES).flatMap(([key, [, list]]) => list.map(([name, label, sample]) => ({
    name: `${key}.${name}`, label, show: (v) => v.department === key, value: record?.department === key ? record.extra?.[name] ?? '' : '',
    ...(Array.isArray(sample) ? { type: 'select', options: [['', '-'], ...sample.map((x) => [x, x])] } : { placeholder: sample }),
  })))
  const fields = [
    { name: 'department', label: "Yo'nalish", type: 'select', span: 'full', value: record ? '' : user.department ?? '', options: [['', 'Umumiy varaqa'], ...Object.entries(DEPARTMENTS)] },
    { name: 'complaint', label: 'Shikoyat', type: 'textarea', required: true, rows: 2, span: 'full' },
    { name: 'pressure', label: 'Bosim', placeholder: '120/80', span: 'quarter' }, { name: 'temperature', label: 'Harorat, °C', placeholder: '36.6', span: 'quarter' },
    { name: 'pulse', label: 'Puls', placeholder: '72', span: 'quarter' }, { name: 'weight', label: 'Vazn, kg', span: 'quarter' },
    ...own,
    { name: 'diagnosis', label: 'Tashxis', required: true, span: 'wide' }, { name: 'icd', label: 'MKB-10', placeholder: 'I10', span: 'quarter' },
    { name: 'treatment', label: 'Davolash va tavsiyalar', type: 'textarea', span: 'full' },
    { name: 'notes', label: "Qo'shimcha izoh", type: 'textarea', rows: 2, span: 'full' },
  ]
  const collect = (v) => Object.fromEntries(fieldsOf(v.department).map(([key]) => [key, v[`${v.department}.${key}`]]))
  return <Modal wide title={record ? 'Varaqani tahrirlash' : 'Kasallik varaqasi'} onClose={onClose}><Form fields={fields} initial={record} onCancel={onClose}
    onSubmit={async (v) => { await send(record ? 'records.update' : 'records.create', { ...v, extra: collect(v), id: record?.id, patientId, appointmentId }); onClose(); onSaved?.() }} /></Modal>
}

const PRESETS = { 1: ['09:00'], 2: ['09:00', '21:00'], 3: ['08:00', '14:00', '20:00'], 4: ['06:00', '12:00', '18:00', '23:00'] }
export function PrescriptionForm({ patient, onClose }) {
  const nurses = useData('staff.list', { role: 'nurse' })
  const services = useData('services.list'), products = useData('products.list')
  if (!nurses.data || !services.data) return null
  const injections = services.data.filter((s) => s.category === 'injection' && s.active)
  const priceOf = (v) => injections.find((s) => s.id === Number(v.serviceId))?.price ?? 0
  const fields = [
    { name: 'drug', label: 'Dori nomi', required: true, span: 'wide', placeholder: 'Seftriakson', suggest: products.data?.filter((p) => p.active && p.kind === 'drug' && p.qty > 0).map((p) => p.name) }, { name: 'dose', label: 'Doza', required: true, span: 'quarter', placeholder: '1 g' },
    { name: 'route', label: 'Yuborish usuli', type: 'select', value: 'im', options: Object.entries(ROUTES) },
    { name: 'serviceId', label: 'Hisobga yoziladigan xizmat', type: 'select', value: injections[0]?.id ?? '', options: [...injections.map((s) => [s.id, `${s.name} (${money(s.price)})`]), ['', 'Hisobga yozilmasin']] },
    { name: 'startDate', label: 'Boshlanish sanasi', type: 'date', required: true, min: today(), value: today() },
    { name: 'days', label: 'Necha kun', type: 'number', required: true, min: 1, max: 60, value: 5 },
    { name: 'times', label: 'Ukol vaqtlari', type: 'custom', span: 'full', value: PRESETS[2], render: (times, set) => (
      <div className="times">
        <div className="chips">{Object.entries(PRESETS).map(([n, t]) => <button key={n} type="button" aria-pressed={times.length === Number(n)} onClick={() => set(t)}>Kuniga {n} mahal</button>)}</div>
        <div className="time-row">{times.map((t, i) => <input key={i} type="time" required aria-label={`${i + 1}-ukol vaqti`} value={t} onChange={(e) => set(times.map((x, j) => (j === i ? e.target.value : x)))} />)}</div>
      </div>
    ) },
    { name: 'nurseId', label: 'Hamshira', type: 'select', options: [['', 'Barcha hamshiralar'], ...nurses.data.map((n) => [n.id, n.name])], hint: 'Eslatma shu hamshiraga boradi' },
    { name: 'note', label: 'Hamshiraga izoh', placeholder: 'Sekin yuborilsin' },
  ]
  return (
    <Modal wide title="Ukol tayinlash" onClose={onClose}>
      {patient.allergies && <p className="allergy">Allergiya: {patient.allergies}</p>}
      <Form fields={fields} submit="Tayinlash" onCancel={onClose} onSubmit={async (v) => { await send('prescriptions.create', { ...v, patientId: patient.id }); onClose() }}>
        {(v) => <p className="sum">Jami {num(v.times.length * (v.days || 0))} ta ukol{priceOf(v) > 0 && `, ${money(priceOf(v) * v.times.length * (v.days || 0))}`}</p>}
      </Form>
    </Modal>
  )
}

export function InvoiceForm({ patientId = '', onClose }) {
  const services = useData('services.list')
  const [items, setItems] = useState([])
  if (!services.data) return null
  const active = services.data.filter((s) => s.active)
  const total = items.reduce((s, i) => s + active.find((x) => x.id === i.serviceId).price * i.qty, 0)
  const fields = [
    { name: 'patientId', label: 'Bemor', type: 'custom', span: 'full', value: patientId, render: (v, set, all, id) => <PatientPicker id={id} value={v} onChange={set} /> },
    { name: 'add', label: "Xizmat qo'shish", type: 'custom', span: 'full', render: (v, set, all, id) => (
      <><select id={id} value="" onChange={(e) => { const sid = Number(e.target.value); setItems((x) => (x.some((i) => i.serviceId === sid) ? x : [...x, { serviceId: sid, qty: 1 }])) }}>
        <option value="">Ro'yxatdan tanlang</option>{active.map((s) => <option key={s.id} value={s.id}>{s.name} ({money(s.price)})</option>)}</select>
        <ul className="lines">{items.map((i) => { const s = active.find((x) => x.id === i.serviceId); return <li key={i.serviceId}><span>{s.name}</span><input type="number" min="1" max="1000" aria-label={`${s.name} soni`} value={i.qty} onChange={(e) => setItems(items.map((x) => (x === i ? { ...x, qty: Number(e.target.value) } : x)))} /><b>{money(s.price * i.qty)}</b><button type="button" className="link" onClick={() => setItems(items.filter((x) => x !== i))}>Olib tashlash</button></li> })}</ul></>
    ) },
  ]
  return <Modal title="Yangi hisob" onClose={onClose}><Form fields={fields} submit="Hisob ochish" onCancel={onClose} onSubmit={async (v) => { await send('invoices.create', { patientId: v.patientId, items }); onClose() }}><p className="sum">Jami: {money(total)}</p></Form></Modal>
}

export function PaymentForm({ invoice, refund, onClose, onPaid }) {
  const rest = invoice.total - invoice.paid
  const fields = [
    { name: 'amount', label: refund ? 'Qaytariladigan summa' : 'Summa', type: 'number', required: true, min: 1, max: refund ? invoice.paid : rest, value: refund ? (rest < 0 ? -rest : invoice.paid) : rest, hint: (v) => money(v.amount || 0) },
    { name: 'method', label: 'Usuli', type: 'select', value: 'cash', options: Object.entries(METHODS) },
    { name: 'note', label: refund ? 'Sabab' : 'Izoh', required: refund, span: 'full' },
  ]
  return (
    <Modal title={refund ? 'Pulni qaytarish' : "To'lov qabul qilish"} onClose={onClose}>
      <dl className="summary"><div><dt>Bemor</dt><dd>{invoice.patient}</dd></div>{invoice.items.map((i, n) => <div key={n}><dt>{i.name} × {i.qty}</dt><dd>{money(i.price * i.qty)}</dd></div>)}<div><dt>To'langan</dt><dd>{money(invoice.paid)}</dd></div><div className="total"><dt>{rest < 0 ? 'Qaytarilishi kerak' : 'Qoldi'}</dt><dd>{money(Math.abs(rest))}</dd></div></dl>
      <Form fields={fields} submit={refund ? 'Qaytarish' : 'Qabul qilish'} onCancel={onClose} onSubmit={async (v) => { const p = await send('payments.create', { ...v, invoiceId: invoice.id, refund }); onClose(); onPaid?.(p) }} />
    </Modal>
  )
}

export function MarkDose({ dose, status, onClose }) {
  const [error, setError] = useState('')
  const early = status === 'done' && dose.dueAt > addMinutes(now(), 60)
  return (
    <Modal title={status === 'done' ? 'Ukol qilindi, deb belgilash' : 'Ukol qilinmadi'} onClose={onClose}>
      <dl className="summary"><div><dt>Bemor</dt><dd>{dose.patient} ({dose.cardNo})</dd></div><div><dt>Dori</dt><dd>{dose.drug}, {dose.dose}</dd></div><div><dt>Usuli</dt><dd>{ROUTES[dose.route]}</dd></div><div><dt>Vaqti</dt><dd>{hour(dose.dueAt)}</dd></div></dl>
      {dose.allergies && <p className="allergy">Allergiya: {dose.allergies}</p>}
      {status !== 'done' && <div className="reasons">{["Bemor joyida yo'q", 'Bemor rad etdi', "Dori yo'q"].map((note) => <Button key={note} kind="light" onClick={() => send('injections.mark', { id: dose.id, status, note }).then(onClose, (e) => setError(e.message))}>{note}</Button>)}{error && <p className="form-error" role="alert">{error}</p>}</div>}
      {early && <p className="allergy">Bu ukolning vaqtiga hali bir soatdan ko'p bor.</p>}
      <Form fields={[{ name: 'note', label: status === 'done' ? 'Izoh' : 'Boshqa sabab', required: status !== 'done', span: 'full' }]} submit={status === 'done' ? 'Ha, qilindi' : 'Saqlash'} onCancel={onClose}
        onSubmit={async (v) => { await send('injections.mark', { ...v, id: dose.id, status }); onClose() }} />
    </Modal>
  )
}

export function DateRange({ value, onChange }) {
  const t = today()
  const presets = [['Bugun', t, t], ['Oxirgi 7 kun', addDays(t, -6), t], ['Oxirgi 14 kun', addDays(t, -13), t], ['Oxirgi 30 kun', addDays(t, -29), t], ['Shu oy', t.slice(0, 8) + '01', t]]
  const [custom, setCustom] = useState(false)
  const current = custom ? -1 : presets.findIndex(([, from, to]) => value.from === from && value.to === to)
  return (
    <div className="range"><span className="select"><CalendarRange size={15} aria-hidden /><select aria-label="Davr" value={current} onChange={(e) => { const p = presets[e.target.value]; setCustom(!p); if (p) onChange({ from: p[1], to: p[2] }) }}>{presets.map(([label], i) => <option key={label} value={i}>{label}</option>)}<option value={-1}>Boshqa davr</option></select><ChevronDown size={14} aria-hidden /></span>
      {current < 0 && <><input type="date" aria-label="Boshlanish sanasi" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} /><input type="date" aria-label="Tugash sanasi" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} /></>}</div>
  )
}
