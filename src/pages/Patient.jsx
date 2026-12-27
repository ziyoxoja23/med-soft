import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BookOpen, CalendarCheck, CalendarPlus, Cake, Check, ChevronLeft, Droplet, FileText, FlaskConical, HeartPulse, Pencil, Phone, Printer, Receipt, Syringe, Thermometer, Upload, UserRound, VenusAndMars, Weight, X } from 'lucide-react'
import { ROUTES } from '../../core/schema.js'
import { DEPARTMENTS, fieldsOf } from '../../core/specialties.js'
import { today } from '../../core/time.js'
import { EMBEDDED, send, useData } from '../lib/client.js'
import { age, day, fullDay, hour, stamp } from '../lib/format.js'
import { Avatar, Badge, Button, Card, Empty, Form, Kebab, Loaded, Modal, Person, Table, Tabs, useApp, usePrint, useTitle } from '../ui.jsx'
import History from './History.jsx'
import { FileForm, FileList } from './Files.jsx'
import { OrderForm, ResultForm, Results } from './Lab.jsx'
import { AdmitForm, DischargeForm } from './Wards.jsx'
import { InvoiceRows } from './Invoices.jsx'
import { AllergyForm, AppointmentForm, ApptBadge, DOSE, InvoiceForm, MarkDose, PatientForm, PrescriptionForm, RecordForm, doseState } from './shared.jsx'

// Kurs jadvali: har bir qator kun, har bir katak bitta ukol.
function CourseGrid({ doses, onMark }) {
  const days = Object.entries(Object.groupBy(doses, (d) => d.dueAt.slice(0, 10)))
  return (
    <div className="course-grid">{days.map(([date, list]) => (
      <div key={date} className={date === today() ? 'today' : ''}><b>{day(date)}</b><div>{list.map((d) => {
        const [tone, label] = DOSE[doseState(d)]
        const title = [label, d.doneAt && stamp(d.doneAt), d.doneByName, d.note].filter(Boolean).join(', ')
        const body = <>{d.status === 'done' ? <Check size={14} aria-hidden /> : d.status === 'pending' ? null : <X size={14} aria-hidden />}{hour(d.dueAt)}<span className="sr">{label}</span></>
        return onMark && d.status === 'pending' && date <= today()
          ? <button key={d.id} type="button" className={`dose ${tone}`} title={title} onClick={() => onMark(d)}>{body}</button>
          : <span key={d.id} className={`dose ${tone}`} title={title}>{body}</span>
      })}</div></div>))}</div>
  )
}

const Facts = ({ items, square }) => <dl className={`facts${square ? ' square' : ''}`}>{items.map(([Icon, label, value, ok]) => <div key={label}><span aria-hidden><Icon size={16} /></span><div><dt>{label}</dt><dd>{ok !== undefined && value !== '-' && <i className={ok ? 'ok' : 'bad'} title={ok ? "Me'yorda" : "Me'yordan tashqarida"} />}{value}</dd></div></div>)}</dl>
const within = (text, min, max) => { const n = parseFloat(String(text).replace(',', '.')); return Number.isNaN(n) ? undefined : n >= min && n <= max }
// Har bir ko'rsatkichning oxirgi yozilgan qiymati. Me'yor: kattalar uchun tinch holatdagi oraliq.
function vitals(records) {
  const last = (key) => records.find((r) => r[key])?.[key] ?? ''
  const pressure = last('pressure'), [high, low] = pressure.split('/')
  return [
    [Droplet, 'Qon bosimi', pressure ? `${pressure} mmHg` : '-', low ? within(high, 90, 139) && within(low, 60, 89) : undefined],
    [HeartPulse, 'Puls', last('pulse') ? `${last('pulse')} zarba/daq` : '-', within(last('pulse'), 60, 100)],
    [Thermometer, 'Harorat', last('temperature') ? `${last('temperature')} °C` : '-', within(last('temperature'), 36, 37.2)],
    [Weight, 'Vazn', last('weight') ? `${last('weight')} kg` : '-'],
  ]
}

const RecordBody = ({ r }) => (
  <dl className="record">
    <div><dt>Shikoyat</dt><dd>{r.complaint}</dd></div>
    <div className="vitals">{[['Bosim', r.pressure], ['Harorat', r.temperature && `${r.temperature} °C`], ['Puls', r.pulse], ['Vazn', r.weight && `${r.weight} kg`]].filter(([, v]) => v).map(([k, v]) => <span key={k}><small>{k}</small><b>{v}</b></span>)}</div>
    {fieldsOf(r.department).some(([key]) => r.extra?.[key]) && <div><dt>{DEPARTMENTS[r.department]}</dt><dd className="extra">{fieldsOf(r.department).filter(([key]) => r.extra?.[key]).map(([key, label]) => <span key={key}>{label}: <b>{r.extra[key]}</b></span>)}</dd></div>}
    {r.treatment && <div><dt>Davolash va tavsiyalar</dt><dd>{r.treatment}</dd></div>}
    {r.notes && <div><dt>Izoh</dt><dd>{r.notes}</dd></div>}
  </dl>
)

export default function Patient() {
  const { id, tab } = useParams()
  const { user } = useApp()
  const [search, setSearch] = useSearchParams()
  const state = useData('patients.get', { id: Number(id) })
  useTitle('Bemor kartasi')
  const [modal, setModal] = useState(null)
  const [print, sheet] = usePrint()
  const go = useNavigate()
  const visit = Number(search.get('visit')) || null
  useEffect(() => { if (visit && user.role === 'doctor') setModal({ type: 'record', appointmentId: visit }) }, [visit])
  const close = () => { setModal(null); if (visit) setSearch({}, { replace: true }) }

  return (
    <Loaded state={state}>{(data) => {
      const { patient: p, records, prescriptions, injections, appointments, invoices, stay, orders } = data
      const tabs = [
        data.past && ['history', 'Kasallik tarixi'],
        prescriptions && ['injections', 'Ukol jadvali', prescriptions.filter((c) => c.status === 'active').length],
        records && ['records', 'Kasallik varaqalari', records.length],
        orders && ['labs', 'Tahlillar', orders.filter((o) => o.status !== 'cancelled').length],
        data.files && ['files', 'Hujjatlar', data.files.length],
        appointments && ['visits', 'Qabullar', appointments.length],
        invoices && ['invoices', 'Hisoblar', invoices.length],
      ].filter(Boolean)
      const current = tabs.some(([k]) => k === tab) ? tab : { doctor: 'history', nurse: 'injections', admin: 'history' }[user.role] ?? tabs[0]?.[0]
      const dosesOf = (c) => injections.filter((d) => d.prescriptionId === c.id)
      const who = <p><b>{p.name}</b>, {p.cardNo}{p.birth && `, ${fullDay(p.birth)}`}</p>
      const printCourses = () => print(<><h1>Ukol olish jadvali</h1>{who}{p.allergies && <p>Allergiya: <b>{p.allergies}</b></p>}
        {prescriptions.filter((c) => c.status !== 'cancelled').map((c) => <section key={c.id}><h2>{c.drug}, {c.dose} ({ROUTES[c.route]})</h2><p>Doktor: {c.doctor}{c.note && `. ${c.note}`}</p>
          <table><thead><tr><th>Sana</th><th>Vaqt</th><th>Holat</th><th>Hamshira</th></tr></thead><tbody>{dosesOf(c).map((d) => <tr key={d.id}><td>{day(d.dueAt)}</td><td>{hour(d.dueAt)}</td><td>{d.status === 'pending' ? '' : DOSE[d.status][1]}</td><td>{d.doneByName}</td></tr>)}</tbody></table></section>)}</>)
      const printRecord = (r) => print(<><h1>Kasallik varaqasi</h1>{who}<p>{stamp(r.createdAt)}, doktor {r.doctor}</p><h2>{r.diagnosis}{r.icd && ` (${r.icd})`}</h2><RecordBody r={r} /><p className="sign">Imzo: ____________________</p></>)
      return (
        <>
          <button type="button" className="back" onClick={() => go('/patients')}><ChevronLeft size={16} aria-hidden /> Bemorlar</button>
          <section className="card profile">
            <svg className="banner" viewBox="0 0 330 160" preserveAspectRatio="xMidYMid slice" aria-hidden><defs><linearGradient id="b1" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2E37A4" /><stop offset="1" stopColor="#2E37A4" stopOpacity=".08" /></linearGradient><linearGradient id="b2" x1="1" y1="0" x2="0" y2="1"><stop stopColor="#00D3C7" /><stop offset="1" stopColor="#00D3C7" stopOpacity=".08" /></linearGradient></defs><path d="M0 0H110L190 105 160 130z" fill="url(#b1)" /><path d="M215 0H300L210 160H120z" fill="url(#b2)" /></svg>
            <Avatar name={p.name} size={118} square />
            <div className="who"><span className="ref">#{p.cardNo}</span><h1>{p.name}</h1>{p.address && <p>{p.address}</p>}
              <div className="tags">{stay && <Badge outline tone="blue">Palatada: {stay.ward}, {stay.bed}-joy</Badge>}{p.allergies && <Badge outline tone="red">Allergiya: {p.allergies}</Badge>}{['reception', 'doctor', 'nurse', 'admin'].includes(user.role) && <button type="button" className="link" onClick={() => setModal({ type: 'allergy' })}>{p.allergies ? "Allergiyani o'zgartirish" : "Allergiya qo'shish"}</button>}{p.chronic && <Badge outline tone="amber">{p.chronic}</Badge>}</div>
              <p className="contact"><Phone size={14} aria-hidden /> Telefon: <b>{p.phone}</b>{appointments && <><CalendarCheck size={14} aria-hidden /> Oxirgi qabul: <b>{fullDay(appointments.find((a) => a.status === 'done')?.date)}</b></>}</p></div>
            <div className="actions">
              {user.role === 'doctor' && <><Button icon={FileText} onClick={() => setModal({ type: 'record' })}>Varaqa yozish</Button><Button kind="light" icon={Syringe} onClick={() => setModal({ type: 'course' })}>Ukol tayinlash</Button><Button kind="light" icon={FlaskConical} onClick={() => setModal({ type: 'order' })}>Tahlil buyurish</Button></>}
              {['reception', 'admin'].includes(user.role) && <Button icon={CalendarPlus} onClick={() => setModal({ type: 'appointment' })}>Qabulga yozish</Button>}
              {['reception', 'cashier', 'admin'].includes(user.role) && <Button kind="light" icon={Receipt} onClick={() => setModal({ type: 'invoice' })}>Hisob ochish</Button>}
              {['reception', 'doctor', 'admin'].includes(user.role) && <Kebab text="Yana" items={[['Tahrirlash', () => setModal({ type: 'edit' })], stay !== undefined && (stay ? ['Palatadan chiqarish', () => setModal({ type: 'discharge' })] : user.role !== 'doctor' && ['Palataga yotqizish', () => setModal({ type: 'admit' })])]} />}
            </div>
          </section>
          {user.role !== 'cashier' && <div className={records ? 'grid-about' : ''}>
            <Card title={<><UserRound size={16} aria-hidden /> Bemor haqida</>}><Facts items={[[Cake, "Tug'ilgan sana", p.birth ? `${fullDay(p.birth)} (${age(p.birth, today())} yosh)` : '-'], [Droplet, 'Qon guruhi', p.blood || '-'], [VenusAndMars, 'Jinsi', p.gender === 'male' ? 'Erkak' : 'Ayol'], [CalendarCheck, "Ro'yxatga olingan", fullDay(p.createdAt)]]} /></Card>
            {records && <Card title={<><BookOpen size={16} aria-hidden /> Oxirgi ko'rsatkichlar</>}><Facts square items={vitals(records)} /></Card>}</div>}
          <Tabs value={current} onChange={(k) => go(`/patients/${id}/${k}`, { replace: true })} options={tabs} />

          {current === 'history' && <History data={data} print={print} who={who} />}
          {current === 'labs' && (orders.some((o) => o.status !== 'cancelled') ? orders.filter((o) => o.status !== 'cancelled').map((o) => (
            <Card key={o.id} title={<>{o.name} <Badge outline tone={o.status === 'done' ? 'green' : 'amber'}>{o.status === 'done' ? 'Tayyor' : 'Kutilmoqda'}</Badge></>} action={o.doctorId === user.id && o.status === 'new' && <Button small kind="light" onClick={() => setModal({ type: 'result', order: { ...o, patient: p.name } })}>Natija kiritish</Button>}>
              <p className="muted ward-info">{stamp(o.doneAt ?? o.createdAt)}, doktor {o.doctor}{o.doneByName && <>, laborant {o.doneByName}</>}</p><Results order={o} /><FileList bare files={data.files.filter((f) => f.orderId === o.id)} /></Card>)) : <Card><Empty>Tahlil buyurilmagan</Empty></Card>)}

          {current === 'files' && <><div className="right-row"><Button icon={Upload} onClick={() => setModal({ type: 'file' })}>Hujjat yuklash</Button></div><FileList files={data.files} empty="Rentgen, tahlil va boshqa hujjatlar hali yuklanmagan" /></>}
          {current === 'injections' && (prescriptions.length ? <>
            {!EMBEDDED && <div className="right-row"><Button kind="light" small icon={Printer} onClick={printCourses}>Jadvalni chop etish</Button></div>}
            {prescriptions.map((c) => { const doses = dosesOf(c), done = doses.filter((d) => d.status === 'done').length; return (
              <Card key={c.id} className="course" title={<>{c.drug}, {c.dose} <Badge tone={{ active: 'blue', done: 'green', cancelled: 'gray' }[c.status]}>{{ active: 'Davom etmoqda', done: 'Tugagan', cancelled: "To'xtatilgan" }[c.status]}</Badge></>}
                action={c.status === 'active' && (user.role === 'admin' || c.doctorId === user.id) && <Button kind="light" small onClick={() => setModal({ type: 'cancel', course: c })}>To'xtatish</Button>}>
                <p className="muted">{ROUTES[c.route]}, {c.days} kun, soat {c.times.join(', ')}. Doktor {c.doctor}. {c.nurse ? `Hamshira ${c.nurse}` : 'Barcha hamshiralar'}{c.note && `. ${c.note}`}</p>
                <div className="progress"><i style={{ width: `${(done / doses.length) * 100}%` }} /><span>{done} / {doses.length} ta qilindi</span></div>
                <CourseGrid doses={doses} onMark={user.role === 'nurse' && c.status === 'active' ? (dose) => setModal({ type: 'mark', dose }) : null} />
              </Card>) })}
          </> : <Card><Empty>Bu bemorga hali ukol tayinlanmagan</Empty></Card>)}

          {current === 'records' && (records.length ? records.map((r) => (
            <Card key={r.id} title={<>{r.diagnosis} {r.icd && <Badge tone="blue">{r.icd}</Badge>}</>} action={<div className="actions">{!EMBEDDED && <Button kind="light" small icon={Printer} onClick={() => printRecord(r)}>Chop etish</Button>}{r.doctorId === user.id && <Button kind="light" small icon={Pencil} onClick={() => setModal({ type: 'record', record: r })}>Tahrirlash</Button>}</div>}>
              <p className="muted">{stamp(r.createdAt)}, doktor {r.doctor}{r.updatedAt && `. Tahrirlangan: ${stamp(r.updatedAt)}`}</p><RecordBody r={r} />
            </Card>)) : <Card><Empty>Kasallik varaqasi hali yozilmagan</Empty></Card>)}

          {current === 'visits' && <Card>{appointments.length ? <Table head={['Sana va vaqt', 'Doktor', 'Sabab', 'Holat']}>{appointments.map((a) => <tr key={a.id}><td className="nowrap">{fullDay(a.date)} - {a.time}</td><td><Person name={a.doctor} sub={a.specialty} /></td><td>{a.reason || '-'}</td><td><ApptBadge status={a.status} /></td></tr>)}</Table> : <Empty>Qabullar yo'q</Empty>}</Card>}
          {current === 'invoices' && (invoices.length ? <InvoiceRows rows={invoices} /> : <Card><Empty>Hisoblar yo'q</Empty></Card>)}

          {modal?.type === 'file' && <FileForm patientId={p.id} orders={orders} onClose={close} />}
          {modal?.type === 'order' && <OrderForm patientId={p.id} onClose={close} />}
          {modal?.type === 'result' && <ResultForm order={modal.order} onClose={close} />}
          {modal?.type === 'admit' && <AdmitForm patientId={p.id} onClose={close} />}
          {modal?.type === 'discharge' && <DischargeForm stay={{ ...stay, patient: p.name }} onClose={close} />}
          {modal?.type === 'edit' && <PatientForm patient={p} onClose={close} />}
          {modal?.type === 'allergy' && <AllergyForm patient={p} onClose={close} />}
          {modal?.type === 'appointment' && <AppointmentForm patientId={p.id} onClose={close} />}
          {modal?.type === 'invoice' && <InvoiceForm patientId={p.id} onClose={close} />}
          {modal?.type === 'course' && <PrescriptionForm patient={p} onClose={close} />}
          {modal?.type === 'record' && <RecordForm patientId={p.id} appointmentId={modal.appointmentId} record={modal.record} onClose={close} />}
          {modal?.type === 'mark' && <MarkDose dose={modal.dose} status="done" onClose={close} />}
          {modal?.type === 'cancel' && <Modal title={`${modal.course.drug}: kursni to'xtatish`} onClose={close}><p className="muted">Qolgan ukollar bekor bo'ladi, hisob qilingan ukollar bo'yicha qayta hisoblanadi va hamshiraga xabar boradi.</p>
            <Form fields={[{ name: 'reason', label: 'Sabab', required: true, span: 'full' }]} submit="To'xtatish" onCancel={close} onSubmit={async (v) => { await send('prescriptions.cancel', { id: modal.course.id, ...v }); close() }} /></Modal>}
          {sheet}
        </>
      )
    }}</Loaded>
  )
}
