import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, Check, CircleAlert, Clock, Plus, Syringe, Timer, X } from 'lucide-react'
import { ROUTES } from '../../core/schema.js'
import { now, today } from '../../core/time.js'
import { useData } from '../lib/client.js'
import { day, fullDay, hour } from '../lib/format.js'
import { ShiftBar } from '../Alarm.jsx'
import { Badge, Button, Card, Empty, Loaded, PageHead, Person, Stat, Table, Tabs, useApp } from '../ui.jsx'
import { DayPicker } from './Appointments.jsx'
import { MyShift } from './Shifts.jsx'
import { TaskNote } from './Tasks.jsx'
import { DOSE, InjectionWalkInForm, MarkDose, doseState } from './shared.jsx'

const GROUPS = [['late', 'Kechikkan'], ['due', 'Hozir qilinadi'], ['later', 'Keyinroq'], ['closed', 'Bajarilgan']]

const DoseCard = ({ d, state, onMark }) => (
  <article className={`dose-card ${DOSE[state][0]}`}>
    <div className="when"><strong>{hour(d.dueAt)}</strong>{d.dueAt.slice(0, 10) !== today() && <small>{day(d.dueAt)}</small>}<Badge tone={DOSE[state][0]}>{DOSE[state][1]}</Badge></div>
    <div className="what"><Link to={`/patients/${d.patientId}/injections`}>{d.patient}</Link>{d.walkIn && <> <Badge tone="blue">Ko'chadan</Badge></>}<p><b>{d.drug}, {d.dose}</b> {ROUTES[d.route]}</p>
      {d.courseNote && <p className="muted">{d.courseNote}</p>}{d.allergies && <p className="allergy">Allergiya: {d.allergies}</p>}
      <small>Doktor {d.doctor}{d.nurse && `, hamshira ${d.nurse}`}{d.doneAt && `. ${d.doneByName}, soat ${hour(d.doneAt)}${d.note ? `: ${d.note}` : ''}`}</small></div>
    {onMark && d.status === 'pending' && <div className="actions"><Button icon={Check} onClick={() => onMark(d, 'done')}>Qildim</Button><Button kind="light" icon={X} onClick={() => onMark(d, 'skipped')}>Qilinmadi</Button></div>}
  </article>
)

// Telefonda bajarilgan ukollar yig'ilgan holda turadi, ro'yxat qisqa bo'ladi.
const phone = () => matchMedia('(max-width: 640px)').matches
const Group = ({ title, count, closed, children }) => <details className="dose-group" open={!closed}><summary><h2>{title} <span>{count}</span></h2></summary>{children}</details>

function Counts({ rows }) {
  const time = now(), count = (state) => rows.filter((d) => doseState(d, time) === state).length
  return <div className="stats"><Stat icon={Syringe} tone="blue" label="Jami ukollar" value={rows.length} /><Stat icon={CircleAlert} tone="red" label="Kechikkan" value={count('late')} /><Stat icon={Clock} tone="orange" label="Hozir qilinadi" value={count('due')} /><Stat icon={Timer} tone="teal" label="Bajarilgan" value={count('done')} /></div>
}

function AllowAlerts() {
  const [permission, setPermission] = useState(globalThis.Notification?.permission)
  if (permission !== 'default') return null
  return <Button kind="light" icon={BellRing} onClick={async () => setPermission(await Notification.requestPermission())}>Bildirishnomani yoqish</Button>
}

export default function Injections() {
  const { user } = useApp()
  const nurse = user.role === 'nurse'
  const [date, setDate] = useState(today())
  const [scope, setScope] = useState('all')
  const [view, setView] = useState('list')
  const [mark, setMark] = useState(null), [adding, setAdding] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 15e3); return () => clearInterval(t) }, [])
  const list = useData('injections.list', { date })
  const onMark = nurse && date <= today() ? (dose, status) => setMark({ dose, status }) : null
  return (
    <>
      <PageHead title={'Ukollar jadvali'} sub={`${fullDay(date)}, soat ${hour(now())}`}>{nurse && <AllowAlerts />}{['nurse', 'admin'].includes(user.role) && <Button icon={Plus} onClick={() => setAdding(true)}>Ukolga keldi</Button>}<DayPicker value={date} onChange={setDate} /></PageHead>
      {nurse && <><TaskNote /><ShiftBar /><MyShift /></>}
      {!nurse && list.data && <Counts rows={list.data.filter((d) => scope === 'all' || !d.nurseId || d.nurseId === user.id)} />}
      <div className="toolbar">
        {nurse && <Tabs value={scope} onChange={setScope} options={[['all', 'Hamma bemorlar'], ['mine', 'Menga biriktirilgan']]} />}
        <Tabs value={view} onChange={setView} options={[['list', "Navbat bo'yicha"], ['table', "Bemorlar bo'yicha"]]} />
      </div>
      <Loaded state={list}>{(rows) => {
        const own = rows.filter((d) => scope === 'all' || !d.nurseId || d.nurseId === user.id)
        if (!own.length) return <Card><Empty>Bu kunga ukol yo'q</Empty></Card>
        const time = now()
        if (view === 'table') {
          const courses = Object.values(Object.groupBy(own, (d) => d.prescriptionId))
          return <Card><Table head={['Bemor', 'Dori', 'Usuli', 'Shu kungi ukollar', 'Hamshira']}>{courses.map((c) => <tr key={c[0].prescriptionId}><td><Link to={`/patients/${c[0].patientId}/injections`}><Person name={c[0].patient} sub={c[0].cardNo} /></Link></td><td><b>{c[0].drug}</b>, {c[0].dose}</td><td>{ROUTES[c[0].route]}</td>
            <td><div className="chips-row">{c.map((d) => { const [tone, label] = DOSE[doseState(d, time)]; return <Badge key={d.id} tone={tone}>{hour(d.dueAt)} {label}</Badge> })}</div></td><td>{c[0].nurse ?? 'Barchasi'}</td></tr>)}</Table></Card>
        }
        const groups = Object.groupBy(own, (d) => (d.status === 'pending' ? doseState(d, time) : 'closed'))
        return GROUPS.map(([key, title]) => groups[key] && <Group key={key} title={title} count={groups[key].length} closed={key === 'closed' && phone()}>{groups[key].map((d) => <DoseCard key={d.id} d={d} state={doseState(d, time)} onMark={onMark} />)}</Group>)
      }}</Loaded>
      {adding && <InjectionWalkInForm onClose={() => setAdding(false)} />}
      {mark && <MarkDose {...mark} onClose={() => setMark(null)} />}
    </>
  )
}
