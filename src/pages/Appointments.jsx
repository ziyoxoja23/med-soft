import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Play, Plus, Search } from 'lucide-react'
import { APPT } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { fullDay, money } from '../lib/format.js'
import { Badge, Button, Card, Empty, Kebab, Loaded, PageHead, Person, Table, useApp, useConfirm, usePages } from '../ui.jsx'
import { ApptBadge, AppointmentForm, PaidBadge, WalkInForm } from './shared.jsx'

export const DayPicker = ({ value, onChange }) => (
  <div className="day-picker"><button type="button" className="icon-btn" aria-label="Oldingi kun" onClick={() => onChange(addDays(value, -1))}><ChevronLeft size={16} /></button><input type="date" aria-label="Sana" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} /><button type="button" className="icon-btn" aria-label="Keyingi kun" onClick={() => onChange(addDays(value, 1))}><ChevronRight size={16} /></button>{value !== today() && <button type="button" className="link" onClick={() => onChange(today())}>Bugun</button>}</div>
)

export function useVisitActions() {
  const { user } = useApp()
  const [error, setError] = useState('')
  const [ask, dialog] = useConfirm()
  const go = useNavigate()
  const open = (a) => go(`/patients/${a.patientId}/records?visit=${a.id}`)
  const start = async (a) => {
    setError('')
    try { if (a.status === 'waiting') await send('appointments.setStatus', { id: a.id, status: 'in_progress' }); open(a) } catch (e) { setError(e.message) }
  }
  const cancel = (a) => ask(`${a.patient}: soat ${a.time} dagi qabul bekor qilinsinmi?`, 'Ha, bekor qilinsin', () => send('appointments.setStatus', { id: a.id, status: 'cancelled' }))
  const active = (a) => ['waiting', 'in_progress'].includes(a.status)
  const menu = (a) => [['Bemor kartasi', () => go(`/patients/${a.patientId}`)], active(a) && ['doctor', 'reception', 'admin'].includes(user.role) && ['Bekor qilish', () => cancel(a), true]]
  return { start, active, menu, node: <>{dialog}{error && <p className="form-error" role="alert">{error}</p>}</> }
}

function Rows({ rows, reset, compact }) {
  const { user } = useApp()
  const [shown, pager] = usePages(rows, reset)
  const act = useVisitActions()
  const doctor = user.role === 'doctor'
  if (!rows.length) return <Card><Empty>Qabul topilmadi</Empty></Card>
  return (
    <>{act.node}<Card><Table head={[compact ? 'Vaqt' : 'Sana va vaqt', 'Bemor', ...(doctor ? [] : ['Doktor']), ...(compact ? [] : ['Sabab']), "To'lov", 'Holat', '']}>{shown.map((a) => (
      <tr key={a.id}><td className="nowrap">{compact ? <b>{a.time}</b> : `${fullDay(a.date)} - ${a.time}`}</td><td><Link to={`/patients/${a.patientId}`}><Person name={a.patient} sub={a.phone} /></Link></td>{!doctor && <td><Person name={a.doctor} sub={a.specialty} />{!a.doctorHere && act.active(a) && <Badge tone="red">Doktor ishda emas</Badge>}</td>}
        {!compact && <td>{a.reason || '-'}</td>}<td><PaidBadge status={a.paid} />{doctor && a.fee > 0 && <small className="muted block">{money(a.fee)}</small>}</td><td><ApptBadge status={a.status} /></td>
        <td className="right"><div className="actions">{doctor && act.active(a) && <Button small icon={Play} onClick={() => act.start(a)}>{a.status === 'waiting' ? 'Boshlash' : 'Davom etish'}</Button>}<Kebab items={act.menu(a)} /></div></td></tr>))}</Table></Card>{pager}</>
  )
}

export function Queue({ date, q = '', status = '', compact }) {
  const list = useData('appointments.list', { date })
  return <Loaded state={list} empty="Bu kunga qabul yozilmagan">{(rows) => <Rows rows={rows.filter((a) => (!status || a.status === status || (status === 'open' && ['waiting', 'in_progress'].includes(a.status))) && (!q || `${a.patient} ${a.phone} ${a.doctor}`.toLowerCase().includes(q.toLowerCase())))} reset={date + q + status} compact={compact} />}</Loaded>
}

// Bosh sahifadagi navbat: avval faqat kutayotganlar, qolgani bitta bosishda.
export function TodayQueue() {
  const [status, setStatus] = useState('open')
  return <><div className="queue-head"><h2 className="section">Bugungi navbat</h2><div className="chips">{[['open', 'Kutayotganlar'], ['done', 'Yakunlangan'], ['', 'Hammasi']].map(([k, label]) => <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}>{label}</button>)}</div></div><Queue date={today()} status={status} compact /></>
}

export default function Appointments() {
  const { user } = useApp()
  const [date, setDate] = useState(today())
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHead title="Qabullar">{['reception', 'admin'].includes(user.role) && <><Button kind="light" icon={Plus} onClick={() => setAdding('visit')}>Qabulga yozish</Button><Button icon={Plus} onClick={() => setAdding('walkin')}>Ko'rikka keldi</Button></>}</PageHead>
      <div className="toolbar line"><div className="search"><Search size={15} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish" /></div><DayPicker value={date} onChange={setDate} />
        <select className="push" aria-label="Holat" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Barcha holatlar</option>{Object.entries(APPT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <Queue date={date} q={q} status={status} />
      {adding === 'walkin' && <WalkInForm onClose={() => setAdding(false)} />}
      {adding === 'visit' && <AppointmentForm onClose={() => setAdding(false)} />}
    </>
  )
}
