import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarPlus, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { addDays, today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { fullDay } from '../lib/format.js'
import { Button, Card, Loaded, PageHead, Person, Table, useApp, useConfirm } from '../ui.jsx'
import { ApptBadge, AppointmentForm, PaidBadge } from './shared.jsx'

export const DayPicker = ({ value, onChange }) => (
  <div className="day-picker"><button type="button" className="icon-btn" aria-label="Oldingi kun" onClick={() => onChange(addDays(value, -1))}><ChevronLeft size={18} /></button><input type="date" aria-label="Sana" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} /><button type="button" className="icon-btn" aria-label="Keyingi kun" onClick={() => onChange(addDays(value, 1))}><ChevronRight size={18} /></button>{value !== today() && <button type="button" className="link" onClick={() => onChange(today())}>Bugun</button>}</div>
)

export function Queue({ date, limit }) {
  const { user } = useApp()
  const list = useData('appointments.list', { date })
  const [error, setError] = useState('')
  const [ask, dialog] = useConfirm()
  const go = useNavigate()
  const set = async (a, status) => {
    setError('')
    try {
      await send('appointments.setStatus', { id: a.id, status })
      if (status === 'in_progress' && user.role === 'doctor') go(`/patients/${a.patientId}/records?visit=${a.id}`)
    } catch (e) { setError(e.message) }
  }
  const act = ['doctor', 'reception', 'admin'].includes(user.role)
  return (
    <>{dialog}{error && <p className="form-error" role="alert">{error}</p>}
      <Loaded state={list} empty="Bu kunga qabul yozilmagan">{(rows) => (
        <Table head={['Vaqt', 'Bemor', ...(user.role === 'doctor' ? [] : ['Doktor']), 'Sabab', "To'lov", 'Holat', ...(act ? [''] : [])]}>{rows.slice(0, limit).map((a) => (
          <tr key={a.id}><td><b>{a.time}</b></td><td><Link to={`/patients/${a.patientId}`}><Person name={a.patient} sub={a.cardNo} /></Link></td>{user.role !== 'doctor' && <td>{a.doctor}</td>}<td>{a.reason || '-'}</td><td><PaidBadge status={a.paid} /></td><td><ApptBadge status={a.status} /></td>
            {act && <td className="right"><div className="actions">
              {a.status === 'waiting' && user.role === 'doctor' && <Button small icon={Play} onClick={() => set(a, 'in_progress')}>Boshlash</Button>}
              {a.status === 'in_progress' && user.role === 'doctor' && <Button small onClick={() => go(`/patients/${a.patientId}/records?visit=${a.id}`)}>Varaqa yozish</Button>}
              {a.status === 'waiting' && user.role !== 'doctor' && <Button small kind="light" onClick={() => ask(`${a.patient}: soat ${a.time} dagi qabul bekor qilinsinmi?`, 'Ha, bekor qilinsin', () => set(a, 'cancelled'))}>Bekor qilish</Button>}
            </div></td>}</tr>))}</Table>)}</Loaded></>
  )
}

export default function Appointments() {
  const { user } = useApp()
  const [date, setDate] = useState(today())
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHead title="Qabullar" sub={fullDay(date)}><DayPicker value={date} onChange={setDate} />{['reception', 'admin'].includes(user.role) && <Button icon={CalendarPlus} onClick={() => setAdding(true)}>Qabulga yozish</Button>}</PageHead>
      <Card><Queue date={date} /></Card>
      {adding && <AppointmentForm onClose={() => setAdding(false)} />}
    </>
  )
}
