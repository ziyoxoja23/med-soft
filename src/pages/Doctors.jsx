import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Banknote, CalendarCheck, CalendarDays, CalendarPlus, ChevronLeft, Clock, DoorOpen, Phone, Stethoscope, UserCheck, UserRound, Users } from 'lucide-react'
import { today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { fullDay, money, num } from '../lib/format.js'
import { Avatar, Badge, Banner, Button, Card, Empty, Facts, Form, Loaded, Modal, PageHead, Person, Table, useApp, usePages, useTitle } from '../ui.jsx'
import { AppointmentForm, ApptBadge, WEEK, WalkInForm } from './shared.jsx'

export const useToday = () => useData('doctors.day', { date: today() })

const DoctorCard = ({ d, action, badge }) => (
  <article className="card doctor"><Avatar name={d.name} size={96} square />
    <div><h2><Link to={`/doctors/${d.id}`}>{d.name}</Link></h2><p>{d.specialty || 'Shifokor'}</p>
      <div className="tags">{badge}{d.room && <Badge><DoorOpen size={13} aria-hidden /> {d.room}</Badge>}{d.busy && <Badge tone="blue">Bemor qabulida</Badge>}<Badge tone={d.waiting ? 'amber' : 'green'}>{d.waiting ? `${d.waiting} kutmoqda` : "Navbat yo'q"}</Badge></div></div>
    <footer><b>{d.price ? money(d.price) : 'bepul'}</b>{action}</footer></article>
)

// Kim keldi, kim kelmadi: o'zgarish faqat bugungi kunga ta'sir qiladi.
export function Attendance({ onClose }) {
  const state = useToday()
  const [error, setError] = useState('')
  const set = async (d) => { setError(''); try { await send('attendance.set', { userId: d.id, date: today(), here: !d.here }) } catch (e) { setError(e.message) } }
  const toggle = (d) => <button type="button" role="switch" className="toggle" aria-checked={d.here} aria-label={d.name} onClick={() => set(d)}><i /><span>{d.here ? 'Ishda' : "Yo'q"}</span></button>
  return (
    <Modal title="Bugun qaysi doktor ishda?" onClose={onClose}>
      <p className="question">Kelmagan doktorlarni o'chiring. Ular qabulxonada ko'rinmaydi.</p>
      <Loaded state={state} empty="Hali doktor qo'shilmagan">{(rows) => <ul className="attendance">{rows.map((d) => <li key={d.id}><Person name={d.name} sub={d.specialty} />{!d.here && d.waiting > 0 && <Badge tone="red">{`${d.waiting} bemor yozilgan`}</Badge>}{toggle(d)}</li>)}</ul>}</Loaded>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Form fields={[]} submit="Yopish" onSubmit={async () => onClose()} />
    </Modal>
  )
}

// Qabulxona ekrani: faqat bugun ishda bo'lgan doktorlar.
export function TodayDoctors() {
  const state = useToday()
  const [pick, setPick] = useState(null), [edit, setEdit] = useState(false)
  return (
    <>
      <div className="queue-head"><h2 className="section">Bugun ishdagi doktorlar</h2><Button small kind="light" icon={UserCheck} onClick={() => setEdit(true)}>Kim keldi, kim kelmadi</Button></div>
      <Loaded state={state}>{(rows) => { const here = rows.filter((d) => d.here); return here.length ? <div className="grid-3">{here.map((d) => <DoctorCard key={d.id} d={d} action={<Button small onClick={() => setPick(d.id)}>Navbatga qo'yish</Button>} />)}</div> : <Card><Empty>Bugun ishda doktor yo'q</Empty></Card> }}</Loaded>
      {pick && <WalkInForm doctorId={pick} onClose={() => setPick(null)} />}
      {edit && <Attendance onClose={() => setEdit(false)} />}
    </>
  )
}

export default function Doctors() {
  const { user } = useApp()
  const state = useToday()
  const [book, setBook] = useState(null), [edit, setEdit] = useState(false)
  return (
    <>
      <PageHead title="Doktorlar" count={state.data && `Jami doktorlar: ${state.data.length}`}>{user.role === 'admin' && <Button kind="light" icon={UserCheck} onClick={() => setEdit(true)}>Kim keldi, kim kelmadi</Button>}</PageHead>
      <Loaded state={state} empty="Hali doktor qo'shilmagan">{(rows) => <div className="grid-3">{[...rows].sort((a, b) => b.here - a.here).map((d) => <DoctorCard key={d.id} d={d} badge={<Badge outline tone={d.here ? 'green' : 'gray'}>{d.here ? 'Bugun ishda' : 'Bugun ishda emas'}</Badge>}
        action={user.role === 'admin' && <Button small kind="light" icon={CalendarPlus} onClick={() => setBook(d.id)}>Qabulga yozish</Button>} />)}</div>}</Loaded>
      {book && <AppointmentForm doctorId={book} onClose={() => setBook(null)} />}
      {edit && <Attendance onClose={() => setEdit(false)} />}
    </>
  )
}

// Bitta doktor: kimligi, ish kunlari, qabullari.
export function Doctor() {
  const { user } = useApp(), { id } = useParams(), go = useNavigate()
  const state = useData('doctors.get', { id: Number(id) })
  const [book, setBook] = useState(false)
  const [shown, pager] = usePages(state.data?.visits ?? [], id)
  useTitle('Doktor')
  return <Loaded state={state}>{(d) => <>
    <button type="button" className="back" onClick={() => go(user.role === 'reception' ? '/' : '/doctors')}><ChevronLeft size={16} aria-hidden /> {user.role === 'reception' ? 'Bosh sahifa' : 'Doktorlar'}</button>
    <section className="card profile"><Banner /><Avatar name={d.name} size={118} square />
      <div className="who"><span className="ref">{d.specialty || 'Shifokor'}</span><h1>{d.name}</h1>
        <div className="tags"><Badge outline tone={d.here ? 'green' : 'gray'}>{d.here ? 'Bugun ishda' : 'Bugun ishda emas'}</Badge>{d.waiting > 0 && <Badge outline tone="amber">{`${d.waiting} kutmoqda`}</Badge>}</div>
        <p className="contact">{d.phone && <><Phone size={14} aria-hidden /> Telefon: <b>{d.phone}</b></>}<DoorOpen size={14} aria-hidden /> Xona: <b>{d.room || '-'}</b></p></div>
      <div className="actions">{['reception', 'admin'].includes(user.role) && d.active && <Button icon={CalendarPlus} onClick={() => setBook(true)}>Qabulga yozish</Button>}</div></section>
    <div className="grid-about">
      <Card title={<><UserRound size={16} aria-hidden /> Doktor haqida</>}><Facts items={[[Stethoscope, 'Mutaxassislik', d.specialty || '-'], [Banknote, 'Qabul narxi', d.price ? money(d.price) : 'bepul'], [CalendarCheck, 'Yakunlangan qabullar', num(d.done)], [Users, "Ko'rgan bemorlari", num(d.people)]]} /></Card>
      <Card title={<><Clock size={16} aria-hidden /> Ish kunlari</>}><div className="week">{WEEK.map((name, i) => <span key={name} className={d.workDays.includes(i + 1) ? 'on' : ''}>{name}</span>)}</div>
        <h3 className="group">Eng ko'p kelgan bemorlar</h3>{d.top.length ? <ul className="people compact">{d.top.slice(0, 3).map((p) => <li key={p.id}><Link to={`/patients/${p.id}`}><Person name={p.name} sub={p.phone} /></Link><Badge outline tone="blue">{p.visits} qabul</Badge></li>)}</ul> : <p className="muted">Hali qabul bo'lmagan</p>}</Card></div>
    <Card title={<><CalendarDays size={16} aria-hidden /> Qabullari</>}>{d.visits.length ? <Table head={['Sana va vaqt', 'Bemor', 'Sabab', 'Holat']}>{shown.map((a) => <tr key={a.id}><td className="nowrap">{fullDay(a.date)} - {a.time}</td><td><Link to={`/patients/${a.patientId}`}><Person name={a.patient} sub={a.phone} /></Link></td><td>{a.reason || '-'}</td><td><ApptBadge status={a.status} /></td></tr>)}</Table> : <Empty>Hali qabul bo'lmagan</Empty>}</Card>{pager}
    {book && <AppointmentForm doctorId={d.id} onClose={() => setBook(false)} />}
  </>}</Loaded>
}
