import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BedDouble, BellRing, Check, ChevronDown, ClipboardList, PartyPopper, Play, Plus, Syringe, TriangleAlert, UserRound, X } from 'lucide-react'
import { ROUTES } from '../../core/schema.js'
import { addMinutes, diffMinutes, now, today } from '../../core/time.js'
import { useData } from '../lib/client.js'
import { hour } from '../lib/format.js'
import { markDone, markTask } from '../lib/mark.js'
import { native, useAlertsReady } from '../lib/native.js'
import { Badge, Button, Loaded, Modal, PageHead, Tile, useApp } from '../ui.jsx'
import { useVisitActions } from './Appointments.jsx'
import { TaskForm } from './Tasks.jsx'
import { InjectionWalkInForm, MarkDose, PaidBadge } from './shared.jsx'

const SOON = 30, LATE = 15 // daqiqa
const away = (m) => (m < 60 ? `${m} daqiqadan keyin` : m % 60 ? `${Math.floor(m / 60)} soat ${m % 60} daqiqadan keyin` : `${m / 60} soatdan keyin`)
const behind = (m) => (m < 60 ? `${m} daqiqa kechikdi` : `${Math.floor(m / 60)} soat kechikdi`)

// Ukol, ish va qabul bitta ko'rinishga keltiriladi: vaqti, kim, nima.
const doseItem = (d) => ({ key: `d${d.id}`, kind: 'dose', at: d.dueAt, title: d.patient, text: `${d.drug}, ${d.dose}`, hint: ROUTES[d.route], note: d.courseNote, place: d.place, allergies: d.allergies, patientId: d.patientId, raw: d })
const taskItem = (x) => ({ key: `t${x.id}`, kind: 'task', at: `${x.date}T${x.time || '23:59'}:00`, untimed: !x.time, title: x.title, text: x.patient ?? '', patientId: x.patientId, raw: x })
const visitItem = (a) => ({ key: `v${a.id}`, kind: 'visit', at: `${a.date}T${a.time}:00`, title: a.patient, text: a.reason || 'Umumiy qabul', patientId: a.patientId, raw: a })
const ICONS = { dose: Syringe, task: ClipboardList, visit: UserRound }

function status(item, time) {
  if (item.raw.status === 'in_progress') return ['due', 'Hozir qabulda']
  const left = diffMinutes(item.at, time)
  if (item.untimed) return item.at.slice(0, 10) < time.slice(0, 10) ? ['late', 'Kechikdi'] : ['later', 'Bugun']
  if (item.kind === 'visit') return left <= 0 ? ['due', 'Navbati keldi'] : [left <= SOON ? 'due' : 'later', away(left)]
  return left < -LATE ? ['late', behind(-left)] : left <= 0 ? ['due', 'Hozir'] : [left <= SOON ? 'due' : 'later', away(left)]
}

function Actions({ item, tone, act }) {
  const { raw, kind } = item
  const card = item.patientId && <Link className="btn light" to={`/patients/${item.patientId}${kind === 'dose' ? '/injections' : ''}`}><UserRound size={18} aria-hidden />Bemor kartasi</Link>
  if (kind === 'visit') return <div className="do"><Button icon={Play} onClick={() => act.visits.start(raw)}>{raw.status === 'waiting' ? 'Qabulni boshlash' : 'Qabulni davom ettirish'}</Button><div>{card}</div></div>
  if (kind === 'task') return <div className="do"><Button icon={Check} onClick={() => markTask(raw)}>Bajarildi</Button>{card && <div>{card}</div>}</div>
  // Vaqtiga hali ancha bor ukolda "Qildim" avval so'raydi.
  return <div className="do">{tone === 'later' ? <Button kind="light" icon={Check} onClick={() => act.ask(raw, 'done')}>Oldinroq qildim</Button> : <Button icon={Check} onClick={() => markDone(raw)}>Qildim</Button>}<div><Button kind="light" icon={X} onClick={() => act.ask(raw, 'skipped')}>Qilinmadi</Button>{card}</div></div>
}

const Facts = ({ item }) => <>
  {item.hint && <p>{item.hint}{item.note && <>. {item.note}</>}</p>}
  {(item.place || item.allergies) && <div className="tags">{item.place && <Badge tone="blue"><BedDouble size={14} aria-hidden /> {item.place}</Badge>}{item.allergies && <Badge tone="red">Allergiya: {item.allergies}</Badge>}</div>}
  {item.kind === 'visit' && item.raw.paid !== 'paid' && <div className="tags"><PaidBadge status={item.raw.paid} /></div>}
</>

function Dial({ item, time, tone }) {
  const Icon = ICONS[item.kind], left = Math.max(0, Math.min(60, diffMinutes(item.at, time)))
  const share = tone === 'later' || left > 0 ? 1 - left / 60 : 1
  return <span className="dial" aria-hidden><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" /><circle cx="32" cy="32" r="28" pathLength="100" strokeDasharray={`${share * 100} 100`} /></svg><Icon size={24} /></span>
}

function Next({ item, time, act, more }) {
  const [tone, label] = status(item, time)
  return (
    <section className={`upnext ${tone}`} key={item.key} aria-label="Keyingi ish">
      <header><Dial item={item} time={time} tone={tone} /><div><b>{label}</b>{!item.untimed && <span>{hour(item.at)}</span>}</div></header>
      <h2>{item.title}</h2>{item.text && <p className="what">{item.text}</p>}
      <Facts item={item} /><Actions item={item} tone={tone} act={act} />
      {more > 0 && <small>{`Yana ${more} ta ish kutmoqda`}</small>}
    </section>
  )
}

function Row({ item, time, act }) {
  const [open, setOpen] = useState(false), [tone, label] = status(item, time)
  return (
    <li className={`${tone}${open ? ' open' : ''}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><time>{item.untimed ? <ClipboardList size={20} aria-hidden /> : hour(item.at)}</time><span><b>{item.title}</b><small>{tone === 'later' && item.text ? item.text : label}</small></span>{item.allergies && !open && <TriangleAlert size={17} aria-label="Allergiyasi bor" />}<ChevronDown size={20} aria-hidden /></button>
      {open && <div className="more">{item.text && <p className="what">{item.text}</p>}<Facts item={item} /><Actions item={item} tone={tone} act={act} /></div>}
    </li>
  )
}

function Permission() {
  const ready = useAlertsReady()
  if (ready) return null
  return <button type="button" className="permit" onClick={() => native.allowAlerts()}><BellRing size={22} aria-hidden /><span><b>Eslatma hali yoqilmagan</b><small>Yoqish uchun shu yerni bosing</small></span></button>
}

function Screen({ all, done, sub, extra, quiet }) {
  const { user } = useApp()
  const visits = useVisitActions()
  const [mark, setMark] = useState(null), [sheet, setSheet] = useState('')
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 10e3); return () => clearInterval(t) }, [])
  const time = now(), act = { visits, ask: (dose, state) => setMark({ dose, status: state }) }
  // Avval hozir qilinadigani, keyin eskidan qolgani, keyin kutilayotgani.
  const old = addMinutes(time, -12 * 60), rank = (i) => { const [tone] = status(i, time); return tone === 'later' ? 2 : i.at < old ? 1 : 0 }
  const items = [...all].sort((a, b) => rank(a) - rank(b) || (a.kind === 'visit' && b.kind === 'visit' ? (a.raw.status === 'waiting') - (b.raw.status === 'waiting') : 0) || a.at.localeCompare(b.at))
  const [first, ...rest] = items, total = items.length + done.length, waiting = rest.filter((i) => status(i, time)[0] !== 'later').length
  return (
    <>
      <PageHead title="Eslatma" sub={sub} />
      {total > 0 && <div className="day-line"><span>{`Bugun ${total} tadan ${done.length} tasi bajarildi`}</span><progress max={total} value={done.length} aria-label="Bugungi ishlar" /></div>}
      <Permission />{visits.node}
      {first ? <Next key={first.key} item={first} time={time} act={act} more={waiting} /> : <section className="upnext empty"><PartyPopper size={40} aria-hidden /><h2>Hammasi bajarilgan</h2><p>{quiet ?? "Yangi ish chiqsa, shu yerda ko'rinadi"}</p></section>}
      {extra}
      {rest.length > 0 && <><h2 className="section">Navbatda</h2><ul className="lineup">{rest.map((i) => <Row key={i.key} item={i} time={time} act={act} />)}</ul></>}
      {done.length > 0 && <details className="finished"><summary>{`Bajarilgan: ${done.length}`}</summary><ul>{done.map((i) => <li key={i.key}><Check size={18} aria-hidden /><span><b>{i.title}</b><small>{i.text}</small></span><time>{hour(i.raw.doneAt ?? i.at)}</time></li>)}</ul></details>}
      {user.role === 'nurse' && <Link className="link all" to="/injections">Boshqa kunlar jadvali</Link>}
      <button type="button" className="fab" aria-label="Qo'shish" onClick={() => setSheet(user.role === 'nurse' ? 'menu' : 'task')}><Plus size={28} aria-hidden /></button>
      {sheet === 'menu' && <Modal title="Nima qo'shamiz?" onClose={() => setSheet('')}><div className="adds"><button type="button" onClick={() => setSheet('walkin')}><Tile icon={Syringe} tone="purple" size={23} big /><span><b>Ukolga keldi</b><small>Ko'chadan kelgan bemorga ukol</small></span></button><button type="button" onClick={() => setSheet('task')}><Tile icon={ClipboardList} tone="green" size={23} big /><span><b>Eslatma qo'shish</b><small>O'zim uchun ish va vaqti</small></span></button></div></Modal>}
      {sheet === 'walkin' && <InjectionWalkInForm onClose={() => setSheet('')} />}
      {sheet === 'task' && <TaskForm onClose={() => setSheet('')} />}
      {mark && <MarkDose {...mark} onClose={() => setMark(null)} />}
    </>
  )
}

const split = (tasks) => ({ open: (tasks ?? []).filter((x) => x.mine && x.status === 'open' && x.date <= today()).map(taskItem), done: (tasks ?? []).filter((x) => x.status === 'done' && x.mine && x.doneAt.slice(0, 10) === today()).map(taskItem) })
const latest = (list) => list.sort((a, b) => (b.raw.doneAt ?? b.at).localeCompare(a.raw.doneAt ?? a.at))

export function NurseToday() {
  const { user } = useApp()
  const list = useData('injections.list', { date: today() }), alarm = useData('injections.alarm', {}, 5e3, true), tasks = useData('tasks.list', {}, 30e3), mine = useData('shifts.mine', {}, 30e3)
  const rings = alarm.data?.rings, places = new Map((mine.data ?? []).map((p) => [p.id, p.place]))
  for (const d of alarm.data?.doses ?? []) if (d.ward) places.set(d.patientId, `${d.ward}, ${d.bed}-joy`)
  const duty = !alarm.data ? '' : alarm.data.duty ? 'Bugun smenadasiz' : 'Bugun smenada emassiz'
  return <Loaded state={list}>{(rows) => {
    const own = rows.filter((d) => rings || d.nurseId === user.id).map((d) => ({ ...d, place: places.get(d.patientId) })), work = split(tasks.data)
    return <Screen sub={duty} quiet={alarm.data && !rings ? "Smenada bo'lgan kuningiz ukollar shu yerda chiqadi" : undefined} all={[...own.filter((d) => d.status === 'pending').map(doseItem), ...work.open]} done={latest([...own.filter((d) => d.status !== 'pending').map(doseItem), ...work.done])} />
  }}</Loaded>
}

export function DoctorToday() {
  const { user } = useApp()
  const queue = useData('appointments.list', { date: today() }), tasks = useData('tasks.list', {}, 30e3), doses = useData('injections.list', { date: today() })
  const late = (doses.data ?? []).filter((d) => d.doctorId === user.id && d.status === 'pending' && d.dueAt < addMinutes(now(), -LATE)).length
  return <Loaded state={queue}>{(rows) => {
    const work = split(tasks.data)
    return <Screen all={[...rows.filter((a) => ['waiting', 'in_progress'].includes(a.status)).map(visitItem), ...work.open]} done={latest([...rows.filter((a) => a.status === 'done').map(visitItem), ...work.done])}
      extra={late > 0 && <Link to="/injections" className="permit red"><Syringe size={22} aria-hidden /><span><b>{`Kechikkan ukollar: ${late}`}</b><small>Hamshira hali belgilamagan</small></span></Link>} />
  }}</Loaded>
}
