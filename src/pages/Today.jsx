import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BedDouble, BellRing, Check, ClipboardList, Clock, PartyPopper, Play, Plus, Syringe, TriangleAlert, UserRound } from 'lucide-react'
import { ROUTES } from '../../core/schema.js'
import { addMinutes, diffMinutes, now, today } from '../../core/time.js'
import { useData } from '../lib/client.js'
import { fullDay, hour } from '../lib/format.js'
import { markDone, markTask } from '../lib/mark.js'
import { native, useAlertsReady, webapp } from '../lib/native.js'
import { Avatar, Badge, Button, Kebab, Loaded, Modal, PageHead, Tile, useApp, usePhone } from '../ui.jsx'
import { AppPermits } from '../Install.jsx'
import { Sections, sectionsOf } from './Sections.jsx'
import { useVisitActions } from './Appointments.jsx'
import { TaskForm } from './Tasks.jsx'
import { InjectionWalkInForm, MarkDose, PaidBadge } from './shared.jsx'

const SOON = 30, LATE = 15 // daqiqa
const SHOWN = 4 // navbatda birdaniga ko'rinadigan eslatmalar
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

function useItem(item, tone, act) {
  const go = useNavigate(), { raw, kind } = item
  const card = item.patientId && ['Bemor kartasi', () => go(`/patients/${item.patientId}${kind === 'dose' ? '/injections' : ''}`)]
  if (kind === 'visit') return { icon: Play, label: raw.status === 'waiting' ? 'Qabulni boshlash' : 'Qabulni davom ettirish', run: () => act.visits.start(raw), menu: [card] }
  if (kind === 'task') return { icon: Check, label: 'Bajarildi', run: () => markTask(raw), menu: [card] }
  // Vaqtiga hali ancha bor ukolda "Qildim" avval so'raydi.
  return { icon: Check, label: tone === 'later' ? 'Oldinroq qildim' : 'Qildim', run: () => (tone === 'later' ? act.ask(raw, 'done') : markDone(raw)), menu: [['Qilinmadi', () => act.ask(raw, 'skipped')], card] }
}

// Bitta eslatma: hozir qilinadigani ko'k kartada, navbatdagisi oq kartada chiqadi.
function Item({ as: Box = 'li', item, time, act }) {
  const [tone, label] = status(item, time), Icon = ICONS[item.kind]
  const { icon, label: name, run, menu } = useItem(item, tone, act)
  return (
    <Box className={tone}>
      <header>{item.kind === 'task' ? <span className="avatar" aria-hidden><Icon size={21} /></span> : <Avatar name={item.title} size={44} />}
        <div><h3>{item.title}</h3>{item.text && <p className="what">{item.text}</p>}{item.hint && <p>{item.hint}{item.note && <>. {item.note}</>}</p>}</div><Kebab items={menu} /></header>
      {(item.allergies || (item.kind === 'visit' && item.raw.paid !== 'paid')) && <div className="tags">{item.allergies && <Badge tone="red"><TriangleAlert size={14} aria-hidden /> Allergiya: {item.allergies}</Badge>}{item.kind === 'visit' && <PaidBadge status={item.raw.paid} />}</div>}
      <p className="at">{!item.untimed && <span><Clock size={18} aria-hidden /><b>{hour(item.at)}</b></span>}<span className="state">{label}</span>{item.place && <span><BedDouble size={18} aria-hidden />{item.place}</span>}</p>
      <Button icon={icon} onClick={run}>{name}</Button>
    </Box>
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
  const [mark, setMark] = useState(null), [sheet, setSheet] = useState(''), [full, setFull] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 10e3); return () => clearInterval(t) }, [])
  const time = now(), act = { visits, ask: (dose, state) => setMark({ dose, status: state }) }
  // Avval hozir qilinadigani, keyin eskidan qolgani, keyin kutilayotgani.
  const old = addMinutes(time, -12 * 60), rank = (i) => { const [tone] = status(i, time); return tone === 'later' ? 2 : i.at < old ? 1 : 0 }
  const items = [...all].sort((a, b) => rank(a) - rank(b) || (a.kind === 'visit' && b.kind === 'visit' ? (a.raw.status === 'waiting') - (b.raw.status === 'waiting') : 0) || a.at.localeCompare(b.at))
  // Hozir qilinadigan ish bo'lmasa, ko'k kartada eng yaqin eslatma turadi.
  const due = items.filter((i) => status(i, time)[0] !== 'later'), near = due.length ? due : items.slice(0, 1), rest = items.slice(near.length), total = items.length + done.length
  const sections = [user.role === 'nurse' && ['/injections', Syringe, 'Ukollar'], ...sectionsOf(user.role)].filter(Boolean)
  const board = webapp && !usePhone(), shown = board ? 8 : SHOWN, nurse = user.role === 'nurse', add = () => setSheet(nurse ? 'menu' : 'task')
  const parts = {
    now: <><div className="head-row"><h2>Eslatmalar{due.length > 1 && <i>{due.length}</i>}</h2>{!board && <button type="button" className="link" onClick={add}><Plus size={18} aria-hidden />Qo'shish</button>}</div>
      {near.length ? <div className="upnext">{near.map((i) => <Item key={i.key} as="article" item={i} time={time} act={act} />)}</div> : <section className="all-done"><PartyPopper size={40} aria-hidden /><h2>Hammasi bajarilgan</h2><p>{quiet ?? "Yangi ish chiqsa, shu yerda ko'rinadi"}</p></section>}</>,
    next: rest.length > 0 && <><div className="head-row"><h2>Navbatda</h2>{rest.length > shown && <button type="button" className="link" onClick={() => setFull(!full)}>{full ? 'Kamroq' : 'Barchasi'}</button>}</div><ul className="lineup">{(full ? rest : rest.slice(0, shown)).map((i) => <Item key={i.key} item={i} time={time} act={act} />)}</ul></>,
    done: done.length > 0 && <details className="finished" open={board || undefined}><summary>{`Bajarilgan: ${done.length}`}</summary><ul>{done.map((i) => <li key={i.key}><Check size={18} aria-hidden /><span><b>{i.title}</b><small>{i.text}</small></span><time>{hour(i.raw.doneAt ?? i.at)}</time></li>)}</ul></details>,
  }
  return (
    <>
      <PageHead title="Eslatma" />
      <Permission /><AppPermits />{visits.node}
      {board ? <div className="board">
        <div>{parts.now}{parts.next}</div>
        <aside><DayRing total={total} done={done.length} sub={sub} />{extra}<div className="board-adds">{nurse && <Button kind="light" icon={Syringe} onClick={() => setSheet('walkin')}>Ukolga keldi</Button>}<Button kind="light" icon={Plus} onClick={() => setSheet('task')}>Eslatma qo'shish</Button></div>{parts.done}</aside>
      </div> : <>
        {parts.now}
        {(total > 0 || sub) && <div className="day-line"><span>{[sub, total > 0 && `Bugun ${total} tadan ${done.length} tasi bajarildi`].filter(Boolean).map((x) => <b key={x}>{x}</b>)}</span>{total > 0 && <progress max={total} value={done.length} aria-label="Bugungi ishlar" />}</div>}
        {extra}
        <Sections items={sections} />
        {parts.next}{parts.done}
      </>}
      {sheet === 'menu' && <Modal title="Nima qo'shamiz?" onClose={() => setSheet('')}><div className="adds"><button type="button" onClick={() => setSheet('walkin')}><Tile icon={Syringe} tone="purple" size={23} big /><span><b>Ukolga keldi</b><small>Ko'chadan kelgan bemorga ukol</small></span></button><button type="button" onClick={() => setSheet('task')}><Tile icon={ClipboardList} tone="green" size={23} big /><span><b>Eslatma qo'shish</b><small>O'zim uchun ish va vaqti</small></span></button></div></Modal>}
      {sheet === 'walkin' && <InjectionWalkInForm onClose={() => setSheet('')} />}
      {sheet === 'task' && <TaskForm onClose={() => setSheet('')} />}
      {mark && <MarkDose {...mark} onClose={() => setMark(null)} />}
    </>
  )
}

// Ilova saytida o'ngda turadigan kunlik natija: bajarilgani halqada.
function DayRing({ total, done, sub }) {
  const share = total ? done / total : 0, length = 2 * Math.PI * 52
  return (
    <section className="card day-ring"><h2>{fullDay(today())}</h2>
      <div><svg viewBox="0 0 120 120" aria-hidden><circle cx="60" cy="60" r="52" />{done > 0 && <circle cx="60" cy="60" r="52" strokeDasharray={`${share * length} ${length}`} />}</svg><strong>{`${done}/${total}`}</strong></div>
      <p>{`Bugun ${total} tadan ${done} tasi bajarildi`}</p>{sub && <small>{sub}</small>}</section>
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
