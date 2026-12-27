import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Shuffle } from 'lucide-react'
import { addDays, today, weekday } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { day } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Loaded, Modal, PageHead, PatientPicker, Person, Table, Tabs } from '../ui.jsx'
import { DayPicker } from './Appointments.jsx'

const NAMES = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
const monday = (date) => addDays(date, 1 - weekday(date))

function AddPatient({ date, data, onClose }) {
  const pick = (name, label, team) => ({ name, label, type: 'select', span: 'full', options: [['', 'Biriktirilmagan'], ...team.filter((x) => x.here).map((x) => [x.id, x.name])] })
  const fields = [{ name: 'patientId', label: 'Bemor', required: true, type: 'custom', span: 'full', render: (v, set, all, id) => <PatientPicker id={id} value={v} onChange={set} /> }, pick('doctorId', 'Doktor', data.doctors), pick('nurseId', 'Hamshira', data.nurses)]
  return <Modal title="Smenaga bemor qo'shish" onClose={onClose}><Form fields={fields} submit="Qo'shish" onCancel={onClose} onSubmit={async (v) => { await send('shifts.assign', { ...v, date }); onClose() }} /></Modal>
}

// Kunlik smena: har bir bemorga doktor va hamshira biriktiriladi.
function DayShift() {
  const [date, setDate] = useState(today()), [adding, setAdding] = useState(false), [error, setError] = useState('')
  const state = useData('shifts.day', { date }), past = date < today()
  const act = async (name, params) => { setError(''); try { await send(name, { date, ...params }) } catch (e) { setError(e.message) } }
  const select = (p, key, team, label) => <span className="select"><select aria-label={`${p.name}, ${label}`} value={p[key] ?? ''} disabled={past} onChange={(e) => act('shifts.assign', { patientId: p.id, nurseId: p.nurseId, doctorId: p.doctorId, [key]: e.target.value })}>
    <option value="">Biriktirilmagan</option>{team.filter((x) => x.here || x.id === p[key]).map((x) => <option key={x.id} value={x.id}>{x.here ? x.name : `${x.name} (ishda emas)`}</option>)}</select></span>
  const crew = (title, team, rows, key) => <Card title={title}>{team.some((x) => x.here) ? <ul className="crew">{team.filter((x) => x.here).map((x) => <li key={x.id}><Person name={x.name} sub={x.specialty} /><Badge tone="blue">{`${rows.filter((r) => r[key] === x.id).length} bemor`}</Badge></li>)}</ul> : <Empty>Bu kuni ishda hech kim yo'q</Empty>}</Card>
  return (
    <>
      <div className="toolbar"><DayPicker value={date} onChange={setDate} />{!past && <div className="push actions"><Button kind="light" icon={Shuffle} onClick={() => act('shifts.split')}>Teng bo'lish</Button><Button icon={Plus} onClick={() => setAdding(true)}>Bemor qo'shish</Button></div>}</div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Loaded state={state}>{(d) => <>
        <div className="grid-2">{crew('Ishdagi doktorlar', d.doctors, d.patients, 'doctorId')}{crew('Ishdagi hamshiralar', d.nurses, d.patients, 'nurseId')}</div>
        <Card title="Smenadagi bemorlar">{d.patients.length ? <Table head={['Bemor', 'Joyi', 'Shu kungi ukollar', 'Doktor', 'Hamshira']}>{d.patients.map((p) => <tr key={p.id}><td><Link to={`/patients/${p.id}`}><Person name={p.name} sub={p.cardNo} /></Link></td><td>{p.place || 'Palatada emas'}</td><td>{p.doses || '-'}</td><td>{select(p, 'doctorId', d.doctors, 'Doktor')}</td><td>{select(p, 'nurseId', d.nurses, 'Hamshira')}</td></tr>)}</Table> : <Empty>Bu kunga bemor yo'q</Empty>}</Card>
        {adding && <AddPatient date={date} data={d} onClose={() => setAdding(false)} />}
      </>}</Loaded>
    </>
  )
}

// Doktor va hamshiraning bosh sahifasida: smenasidagi bemorlari.
export function MyShift() {
  const { data } = useData('shifts.mine', {}, 30e3)
  if (!data?.length) return null
  return <Card title="Smenamdagi bemorlar" className="my-shift"><ul className="people">{data.map((p) => <li key={p.id}><Link to={`/patients/${p.id}`}><Person name={p.name} sub={[p.place, p.partner].filter(Boolean).join(', ')} /></Link>{p.allergies ? <Badge outline tone="red">{p.allergies}</Badge> : p.doses > 0 && <Badge tone="blue">{`${p.doses} ukol`}</Badge>}</li>)}</ul></Card>
}

export default function Shifts() {
  const [tab, setTab] = useState('week')
  return <><PageHead title="Smenalar" sub="Kim qachon ishlaydi va qaysi bemorga qaraydi" /><div className="toolbar"><Tabs value={tab} onChange={setTab} options={[['week', 'Haftalik jadval'], ['day', 'Doktor va bemorlar']]} /></div>{tab === 'week' ? <Week /> : <DayShift />}</>
}

// Smenani CEO qo'yadi: katak bosilsa, xodim shu kuni ishda yoki dam oladi.
function Week() {
  const [from, setFrom] = useState(monday(today()))
  const [error, setError] = useState('')
  const state = useData('shifts.week', { from })
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i))
  const set = async (person, i) => { setError(''); try { await send('attendance.set', { userId: person.id, date: days[i], here: !person.days[i] }) } catch (e) { setError(e.message) } }
  const grid = (title, rows, empty) => (
    <Card title={title} className="shifts">{rows.length ? <Table head={['Xodim', ...days.map((d, i) => <span key={d} className={d === today() ? 'now-day' : ''}>{NAMES[i]}, {Number(d.slice(8))}</span>)]}>
      {rows.map((p) => <tr key={p.id}><td><Person name={p.name} sub={p.specialty} /></td>{p.days.map((here, i) => <td key={days[i]}><button type="button" className={`shift-cell${here ? ' on' : ''}`} aria-pressed={here} aria-label={`${p.name}, ${day(days[i])}`} disabled={days[i] < today()} onClick={() => set(p, i)}>{here ? 'Ishda' : 'Dam'}</button></td>)}</tr>)}</Table> : <Empty>{empty}</Empty>}</Card>
  )
  return (
    <>
      <div className="toolbar"><div className="day-picker"><button type="button" className="icon-btn" aria-label="Oldingi hafta" onClick={() => setFrom(addDays(from, -7))}><ChevronLeft size={16} /></button><button type="button" className="btn light" onClick={() => setFrom(monday(today()))}>Shu hafta</button><button type="button" className="icon-btn" aria-label="Keyingi hafta" onClick={() => setFrom(addDays(from, 7))}><ChevronRight size={16} /></button><b>{`${day(days[0])} - ${day(days[6])}`}</b></div></div>
      <p className="muted intro">Katakni bosing: xodim shu kuni ishda yoki dam oladi. Ukol eslatmasi faqat o'sha kuni ishda bo'lgan hamshiralarga boradi.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Loaded state={state}>{(rows) => {
        const nurses = rows.filter((p) => p.role === 'nurse'), bare = days.filter((d, i) => d >= today() && nurses.length && !nurses.some((n) => n.days[i]))
        return <>
          {bare.length > 0 && <p className="form-error"><Badge tone="red">Hamshira yo'q</Badge> {bare.map((d) => day(d)).join(', ')}</p>}
          {grid('Hamshiralar', nurses, "Hali hamshira qo'shilmagan")}
          {grid('Doktorlar', rows.filter((p) => p.role === 'doctor'), "Hali doktor qo'shilmagan")}
        </>
      }}</Loaded>
    </>
  )
}
