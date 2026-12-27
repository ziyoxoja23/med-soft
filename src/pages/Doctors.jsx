import { useState } from 'react'
import { CalendarPlus, DoorOpen, UserCheck } from 'lucide-react'
import { today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { money } from '../lib/format.js'
import { Avatar, Badge, Button, Card, Empty, Form, Loaded, Modal, PageHead, Person, useApp } from '../ui.jsx'
import { AppointmentForm, WalkInForm } from './shared.jsx'

export const useToday = () => useData('doctors.day', { date: today() })

const DoctorCard = ({ d, action, badge }) => (
  <article className="card doctor"><Avatar name={d.name} size={56} square />
    <div><h2>{d.name}</h2><p>{d.specialty || 'Shifokor'}</p>
      <div className="tags">{badge}{d.room && <Badge><DoorOpen size={13} aria-hidden /> {`${d.room}-xona`}</Badge>}{d.busy && <Badge tone="blue">Bemor qabulida</Badge>}<Badge tone={d.waiting ? 'amber' : 'green'}>{d.waiting ? `${d.waiting} kutmoqda` : "Navbat yo'q"}</Badge></div>
      <footer><b>{d.price ? money(d.price) : 'bepul'}</b>{action}</footer></div></article>
)

// Kim keldi, kim kelmadi: o'zgarish faqat bugungi kunga ta'sir qiladi.
export function Attendance({ onClose }) {
  const state = useToday(), nurses = useData('nurses.day', { date: today() })
  const [error, setError] = useState('')
  const set = async (d) => { setError(''); try { await send('attendance.set', { userId: d.id, date: today(), here: !d.here }) } catch (e) { setError(e.message) } }
  const toggle = (d) => <button type="button" role="switch" className="toggle" aria-checked={d.here} aria-label={d.name} onClick={() => set(d)}><i /><span>{d.here ? 'Ishda' : "Yo'q"}</span></button>
  return (
    <Modal title="Bugun kim ishda?" onClose={onClose}>
      <p className="question">Kelmaganlarni o'chiring. Doktor qabulxonada ko'rinmaydi, hamshiraga ukol eslatmasi bormaydi.</p>
      <h3 className="group">Doktorlar</h3>
      <Loaded state={state} empty="Hali doktor qo'shilmagan">{(rows) => <ul className="attendance">{rows.map((d) => <li key={d.id}><Person name={d.name} sub={d.specialty} />{!d.here && d.waiting > 0 && <Badge tone="red">{`${d.waiting} bemor yozilgan`}</Badge>}{toggle(d)}</li>)}</ul>}</Loaded>
      {nurses.data?.length > 0 && <><h3 className="group">Hamshiralar</h3><ul className="attendance">{nurses.data.map((n) => <li key={n.id}><Person name={n.name} sub={n.specialty} />{toggle(n)}</li>)}</ul></>}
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
