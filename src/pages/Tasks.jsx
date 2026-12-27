import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ClipboardList, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { now, today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { day, stamp } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Loaded, Modal, PageHead, PatientPicker, Tabs, useApp } from '../ui.jsx'

const isLate = (x) => x.date + (x.time || '99') < today() + now().slice(11, 16)

export function TaskForm({ onClose }) {
  const { user } = useApp()
  const staff = useData('staff.list')
  if (!staff.data) return null
  const nurses = staff.data.filter((s) => s.role === 'nurse'), doctors = staff.data.filter((s) => s.role === 'doctor' && user.role !== 'doctor')
  const who = [['nurses', 'Barcha hamshiralar'], ...[...nurses, ...doctors].map((s) => [s.id, s.specialty ? `${s.name}, ${s.specialty}` : s.name]), user.role === 'doctor' && [user.id, "O'zim"]].filter(Boolean)
  const fields = [
    { name: 'title', label: 'Nima qilish kerak?', required: true, span: 'full', type: 'textarea', rows: 2, placeholder: "Masalan: bosimini o'lchash" },
    user.role !== 'nurse' && { name: 'userId', label: 'Kim qiladi?', type: 'select', span: 'full', value: who[0][0], options: who },
    { name: 'patientId', label: 'Bemor', type: 'custom', span: 'full', render: (v, set, all, id) => <PatientPicker id={id} value={v} onChange={set} />, hint: "Ish bemorga tegishli bo'lmasa, bo'sh qoldiring" },
    { name: 'date', label: 'Kuni', type: 'date', min: today(), required: true, value: today() }, { name: 'time', label: 'Soati', type: 'time', hint: 'Shu vaqtda eslatiladi' },
  ].filter(Boolean)
  return <Modal title="Yangi ish" onClose={onClose}><Form fields={fields} submit="Qo'shish" onCancel={onClose} onSubmit={async (v) => { await send('tasks.add', v); onClose() }} /></Modal>
}

// Bosh sahifadagi eslatma: nechta ish kutib turibdi.
export function TaskNote() {
  const { data } = useData('tasks.list', {}, 30e3)
  const open = data?.filter((x) => x.mine && x.status === 'open') ?? []
  if (!open.length) return null
  const late = open.filter(isLate).length
  return <Link to="/tasks" className="card task-note"><ClipboardList size={18} aria-hidden /><b>{`Qilinadigan ishlar: ${open.length}`}</b>{late > 0 && <Badge tone="red">{`Kechikkan: ${late}`}</Badge>}</Link>
}

export default function Tasks() {
  const { user } = useApp()
  const boss = ['manager', 'ceo', 'admin'].includes(user.role)
  const state = useData('tasks.list', {}, 30e3)
  const [tab, setTab] = useState('open'), [adding, setAdding] = useState(false), [error, setError] = useState('')
  const act = async (name, params) => { setError(''); try { await send(name, params) } catch (e) { setError(e.message) } }
  return (
    <>
      <PageHead title="Ishlar ro'yxati" sub="Kim nima qilishi kerakligi"><Button icon={Plus} onClick={() => setAdding(true)}>Ish qo'shish</Button></PageHead>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Loaded state={state}>{(all) => {
        const open = all.filter((x) => x.status === 'open'), lists = { open: open.filter((x) => boss || x.mine), given: open.filter((x) => !x.mine), done: all.filter((x) => x.status === 'done').reverse() }
        const tabs = [['open', 'Qilinadigan', lists.open.length], user.role === 'doctor' && ['given', 'Men bergan', lists.given.length], ['done', 'Bajarilgan']].filter(Boolean)
        return <>
          <div className="toolbar"><Tabs value={tab} onChange={setTab} options={tabs} /></div>
          {!lists[tab].length && <Card><Empty>{tab === 'done' ? "Oxirgi 7 kunda bajarilgan ish yo'q" : "Qilinadigan ish yo'q"}</Empty></Card>}
          <ul className="tasks">{lists[tab].map((x) => {
            const late = x.status === 'open' && isLate(x)
            return <li key={x.id} className={`card${late ? ' late' : ''}${x.status === 'done' ? ' done' : ''}`}>
              <div className="what"><b>{x.title}</b>
                {x.patient && <Link to={`/patients/${x.patientId}`}>{x.patient}</Link>}
                <small>{x.assignee ?? 'Barcha hamshiralar'}</small>{x.createdBy !== x.userId && <small>{`Topshirdi: ${x.author}`}</small>}
                {x.status === 'done' && <small>{`Bajardi: ${x.doneByName}`}, {stamp(x.doneAt)}</small>}</div>
              {x.status === 'open' && <Badge tone={late ? 'red' : x.date === today() ? 'amber' : 'gray'}>{late ? 'Kechikkan' : x.date === today() ? 'Bugun' : day(x.date)}{late && x.date !== today() && <>, {day(x.date)}</>}{x.time && <>, {x.time}</>}</Badge>}
              <div className="actions">
                {(x.mine || boss) && (x.status === 'open' ? <Button small icon={Check} onClick={() => act('tasks.mark', { id: x.id, done: true })}>Bajarildi</Button> : <Button small kind="light" icon={RotateCcw} onClick={() => act('tasks.mark', { id: x.id, done: false })}>Qaytarish</Button>)}
                {x.status === 'open' && (x.createdBy === user.id || boss) && <button type="button" className="icon-btn" aria-label="Ishni o'chirish" onClick={() => act('tasks.remove', { id: x.id })}><Trash2 size={16} /></button>}
              </div>
            </li>
          })}</ul>
        </>
      }}</Loaded>
      {adding && <TaskForm onClose={() => setAdding(false)} />}
    </>
  )
}
