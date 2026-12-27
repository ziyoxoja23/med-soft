import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, Banknote, CalendarCheck, CalendarClock, CalendarHeart, CalendarPlus, ChevronLeft, ChevronRight, CircleAlert, FileText, Play, Plus, Receipt, Syringe, UserPlus, UserRound, Wallet } from 'lucide-react'
import { METHODS, ROUTES } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { Bars, Donut } from '../charts.jsx'
import { useData } from '../lib/client.js'
import { currency, day, fullDay, hour, money, monthName, num, short, stamp } from '../lib/format.js'
import { Avatar, Badge, Button, Card, Empty, Kebab, Loaded, PageHead, Person, Stat, Table, Tabs, Tile, TrendCard, useApp, usePhone } from '../ui.jsx'
import { TodayQueue, useVisitActions } from './Appointments.jsx'
import { TodayDoctors } from './Doctors.jsx'
import { MyShift } from './Shifts.jsx'
import Tasks, { TaskNote } from './Tasks.jsx'
import WalkIns from './WalkIns.jsx'
import Injections from './Injections.jsx'
import { InvoiceTable } from './Invoices.jsx'
import Lab from './Lab.jsx'
import Pharmacy from './Pharmacy.jsx'
import Store from './Store.jsx'
import Finance from './Finance.jsx'
import { DoctorToday, NurseToday } from './Today.jsx'
import { AppointmentForm, ApptBadge, DOSE, DateRange, InjectionWalkInForm, InvoiceForm, WalkInForm, doseState } from './shared.jsx'

const CARDS = {
  patients: ['Yangi bemorlar', UserPlus], visits: ['Qabullar', CalendarHeart], done: ['Yakunlangan qabullar', CalendarCheck], cancelled: ['Bekor qilingan', Ban],
  injections: ['Qilingan ukollar', Syringe], mine: ['Men qilgan ukollar', Syringe], courses: ['Tayinlangan ukollar', Syringe], records: ['Kasallik varaqalari', FileText],
  income: ['Daromad', Wallet], cash: ['Naqd tushum', Banknote], payments: ["To'lovlar", Receipt], expense: ['Chiqim', Wallet],
}
const TONES = ['blue', 'orange', 'cyan', 'teal']
const Trends = () => {
  const { data } = useData('stats.cards')
  return <div className="stats">{(data ?? []).map((c, i) => <TrendCard key={c.key} icon={CARDS[c.key][1]} label={CARDS[c.key][0]} tone={TONES[i]} value={c.money ? `${short(c.value)}${Math.abs(c.value) < 1000 ? ` ${currency()}` : ''}` : num(c.value)} change={c.change} series={c.series} good={['cancelled', 'expense'].includes(c.key) ? -1 : 1} />)}</div>
}
const More = ({ to, children = "Barchasini ko'rish" }) => <Link className="btn light small" to={to}>{children}</Link>
const VISITS = [{ key: 'done', label: 'Yakunlangan', color: '#30a14e' }, { key: 'waiting', label: 'Kutilmoqda', color: '#0071e3' }, { key: 'cancelled', label: 'Bekor qilingan', color: '#e5484d' }]
const TopPatients = ({ rows }) => <Card title="Eng ko'p kelgan bemorlar">{rows.length ? <ul className="people">{rows.map((p) => <li key={p.id}><Link to={`/patients/${p.id}`}><Person name={p.name} sub={p.phone} /></Link><Badge outline tone="blue">{p.visits} qabul</Badge></li>)}</ul> : <Empty>Hali qabul bo'lmagan</Empty>}</Card>

// Hisobotlar faqat so'ralganda ochiladi: bosh sahifada kundalik ish qoladi.
function Details({ children }) {
  const [open, setOpen] = useState(false)
  return <><button type="button" className="btn light more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Statistikani yopish' : "Statistikani ko'rish"}</button>{open && children}</>
}

function CalendarCard() {
  const [date, setDate] = useState(today())
  const [month, setMonth] = useState(today().slice(0, 7))
  const list = useData('appointments.list', { date })
  const first = `${month}-01`
  const offset = (new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i - offset))
  const weeks = cells[35].slice(0, 7) === month ? cells : cells.slice(0, 35)
  const move = (n) => setMonth(addDays(n > 0 ? addDays(first, 31) : first, n > 0 ? 0 : -1).slice(0, 7))
  const next = list.data?.filter((a) => a.status !== 'cancelled') ?? []
  return (
    <Card title="Qabullar" className="calendar">
      <div className="cal-head"><button type="button" className="icon-btn small" aria-label="Oldingi oy" onClick={() => move(-1)}><ChevronLeft size={15} /></button><b>{monthName(first)} {month.slice(0, 4)}</b><button type="button" className="icon-btn small" aria-label="Keyingi oy" onClick={() => move(1)}><ChevronRight size={15} /></button></div>
      <div className="cal-grid">{['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((d) => <b key={d}>{d}</b>)}{weeks.map((d) => <button key={d} type="button" aria-label={fullDay(d)} aria-pressed={d === date} className={`${d.slice(0, 7) === month ? '' : 'out'}${d === today() ? ' now' : ''}`} onClick={() => setDate(d)}>{Number(d.slice(8))}</button>)}</div>
      <ul className="cal-list">{next.slice(0, 3).map((a) => <li key={a.id}><Link to={`/patients/${a.patientId}`}><b>{a.patient}</b><small><CalendarClock size={12} aria-hidden /> {fullDay(a.date)}, {a.time}</small></Link><Avatar name={a.doctor} size={28} /></li>)}{list.data && !next.length && <li className="none">Bu kunga qabul yo'q</li>}</ul>
      <Link className="btn soft" to="/appointments">Barcha qabullar</Link>
    </Card>
  )
}

function Management() {
  const { user } = useApp()
  const [range, setRange] = useState({ from: addDays(today(), -13), to: today() })
  const [view, setView] = useState('chart')
  const [adding, setAdding] = useState(false)
  const state = useData('stats.summary', range)
  const queue = useData('appointments.list', { date: today() })
  const visits = useVisitActions()
  return (
    <>
      <PageHead title="Bosh sahifa"><DateRange value={range} onChange={setRange} />{user.role === 'admin' && <Button icon={Plus} onClick={() => setAdding(true)}>Yangi qabul</Button>}</PageHead>
      <Loaded state={state}>{(s) => <>
        <div className="stats"><Stat icon={Wallet} tone="blue" label="Kirim" value={money(s.income)} /><Stat icon={Receipt} tone="orange" label="Chiqim" value={money(s.expense)} /><Stat icon={Banknote} tone="teal" label="Sof foyda" value={money(s.profit)} /><Stat icon={CircleAlert} tone="red" label="Bemorlar qarzi" value={money(s.debt)} /></div>
        <div className="grid-2"><Card title="Kirim va chiqim" action={<Tabs value={view} onChange={setView} options={[['chart', 'Grafik'], ['table', 'Jadval']]} />}>{view === 'chart' ? <Bars data={s.daily} isMoney series={[{ key: 'income', label: 'Kirim', color: '#0071e3' }, { key: 'expense', label: 'Chiqim', color: '#e86f00' }]} /> : <div className="scroll-y"><Table head={['Kun', { right: 'Kirim' }, { right: 'Chiqim' }, { right: 'Farq' }]}>{[...s.daily].reverse().map((d) => <tr key={d.date}><td>{day(d.date)}</td><td className="right">{money(d.income)}</td><td className="right">{money(d.expense)}</td><td className="right">{money(d.income - d.expense)}</td></tr>)}</Table></div>}</Card>
          <Card title="Doktorlar bo'yicha tushum" action={<More to="/doctors" />}><ul className="people">{s.doctors.slice(0, 5).map((d) => <li key={d.id}><Person name={d.name} sub={`${d.visits} ta qabul`} /><b className="nowrap">{money(d.income)}</b></li>)}</ul></Card></div>
        <Card title="Bugungi qabullar" action={<More to="/appointments" />}>{visits.node}{queue.data?.length ? <div className="boxed"><Table head={['Doktor', 'Bemor', 'Sana va vaqt', 'Sabab', 'Holat', '']}>{queue.data.slice(0, 5).map((a) => <tr key={a.id}><td><Person name={a.doctor} sub={a.specialty} /></td><td><Link to={`/patients/${a.patientId}`}><Person name={a.patient} sub={a.phone} /></Link></td><td className="nowrap">{fullDay(a.date)} - {a.time}</td><td>{a.reason || '-'}</td><td><ApptBadge status={a.status} /></td><td className="right"><Kebab items={visits.menu(a)} /></td></tr>)}</Table></div> : <Empty>Bugunga qabul yozilmagan</Empty>}</Card>
        <Details><Trends />
        <div className="grid-main"><div>
          <Card title="Qabullar statistikasi">
            <div className="boxes">{[['Jami qabullar', s.visits + s.cancelled, '#8e8e93'], ['Bekor qilingan', s.cancelled, '#e5484d'], ['Kutilmoqda', s.status.waiting + s.status.in_progress, '#0071e3'], ['Yakunlangan', s.status.done, '#30a14e']].map(([label, value, color]) => <div key={label}><p><i style={{ background: color }} />{label}</p><b>{num(value)}</b></div>)}</div>
            <Bars data={s.daily} series={VISITS} stacked /></Card>
          <Card title="Faol doktorlar" action={<More to="/doctors" />}><div className="popular">{s.doctors.filter((d) => d.active).sort((a, b) => b.visits - a.visits).slice(0, 3).map((d) => <div key={d.id}><Person name={d.name} sub={d.specialty} /><p><b>{num(d.visits)}</b> qabul</p></div>)}</div></Card></div>
          <CalendarCard /></div>
        <div className="grid-2 even">
          <Card title="Eng faol 3 yo'nalish"><Donut label="Jami qabul" items={s.departments.slice(0, 3).map((d, i) => ({ label: d.name, value: d.visits, color: ['#0071e3', '#e86f00', '#30a14e'][i] }))} /></Card>
          <Card title="Xizmatlar bo'yicha daromad"><ul className="people">{s.treatments.map((t) => <li key={t.key}><span className="person"><span><b>{t.name}</b><small>{num(t.count)} ta hisob</small></span></span><b className="nowrap">{money(t.amount)}</b></li>)}</ul>
            <ul className="hbars">{s.methods.map((m) => <li key={m.key}><span>{METHODS[m.key]}</span><b>{money(m.amount)}</b><i><em style={{ width: `${(Math.max(0, m.amount) / Math.max(1, ...s.methods.map((x) => x.amount))) * 100}%` }} /></i></li>)}</ul></Card>
        </div>
        <div className="grid-3"><TopPatients rows={s.top} />
          <Card title="Oxirgi to'lovlar" action={<More to="/cash" />}>{s.latest.length ? <ul className="people">{s.latest.map((p) => <li key={p.id}><Link to={`/invoices/${p.invoiceId}`}><Person name={p.patient} sub={`${METHODS[p.method]}, ${stamp(p.createdAt)}`} /></Link><span className={`pill ${p.amount < 0 ? 'down' : 'up'}`}>{p.amount > 0 ? '+' : ''}{money(p.amount)}</span></li>)}</ul> : <Empty>To'lov yo'q</Empty>}</Card>
          <Card title="Hamshiralar"><ul className="people">{s.nurses.map((n) => <li key={n.id}><Person name={n.name} sub={n.late ? `${n.late} ta kechikib` : 'Hammasi vaqtida'} /><Badge outline tone="green">{n.done} ukol</Badge></li>)}</ul></Card></div>
        </Details>
      </>}</Loaded>
      {adding && <AppointmentForm onClose={() => setAdding(false)} />}
    </>
  )
}

function Doctor() {
  const { user } = useApp()
  const queue = useData('appointments.list', { date: today() }), doses = useData('injections.list', { date: today() })
  const act = useVisitActions()
  const next = queue.data?.find((a) => a.status === 'in_progress') ?? queue.data?.find((a) => a.status === 'waiting')
  const mine = doses.data?.filter((d) => d.doctorId === user.id) ?? []
  return (
    <>
      <PageHead title="Bugungi ishim" sub={fullDay(today())} />{act.node}
      <TaskNote />
      <MyShift />
      {queue.data && <Card className="now">{next ? <><div><small>{next.status === 'waiting' ? 'Keyingi bemor' : 'Hozir qabulda'}</small><Person name={next.patient} sub={`${next.time}, ${next.reason || 'Umumiy qabul'}`} /></div>
        <div className="actions"><Link className="btn light" to={`/patients/${next.patientId}`}><UserRound size={16} aria-hidden />Bemor kartasi</Link><Button icon={Play} onClick={() => act.start(next)}>{next.status === 'waiting' ? 'Qabulni boshlash' : 'Qabulni davom ettirish'}</Button></div></> : <Empty>Bugun kutayotgan bemor yo'q</Empty>}</Card>}
      <TodayQueue />
      <Card title="Bugungi ukollar" action={<More to="/injections" />}>{mine.length ? <ul className="people">{mine.slice(0, 5).map((d) => <li key={d.id}><Link to={`/patients/${d.patientId}/injections`}><Person name={d.patient} sub={`${d.drug}, ${ROUTES[d.route].toLowerCase()}`} /></Link><Badge outline tone={{ done: 'green', late: 'red', due: 'amber', skipped: 'gray' }[doseState(d)] ?? 'blue'}>{hour(d.dueAt)} {DOSE[doseState(d)][1]}</Badge></li>)}</ul> : <Empty>Bugun ukol yo'q</Empty>}</Card>
      <Details><DoctorStats /></Details>
    </>
  )
}

function DoctorStats() {
  return <><Trends /><Loaded state={useData('stats.doctor')}>{(s) => <div className="grid-2"><Card title="Qabullar"><Bars data={s.daily} series={[{ key: 'all', label: 'Jami qabullar', color: '#0071e3' }]} line={{ key: 'done', label: 'Yakunlangan', color: '#e86f00' }} /></Card><TopPatients rows={s.top} /></div>}</Loaded></>
}

function Reception() {
  const [modal, setModal] = useState(null)
  return (
    <>
      <PageHead title="Qabulxona" sub={fullDay(today())} />
      <div className="quick">{[['walkin', UserPlus, 'blue', 'Bemor keldi', "Doktor navbatiga qo'yish"], ['injection', Syringe, 'purple', 'Ukolga keldi', "Ko'chadan kelgan bemorga ukol"], ['visit', CalendarPlus, 'orange', 'Oldindan yozish', 'Boshqa kun yoki soatga']].map(([key, icon, tone, name, about]) => <button key={key} type="button" onClick={() => setModal(key)}><Tile icon={icon} tone={tone} size={23} big /><span><b>{name}</b><small>{about}</small></span></button>)}</div>
      <TodayDoctors />
      <TodayQueue />
      <WalkIns />
      {modal === 'injection' && <InjectionWalkInForm onClose={() => setModal(null)} />}
      {modal === 'walkin' && <WalkInForm onClose={() => setModal(null)} />}
      {modal === 'visit' && <AppointmentForm onClose={() => setModal(null)} />}
    </>
  )
}

function Cashier() {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHead title="Kassa" sub={fullDay(today())}><Button icon={Plus} onClick={() => setAdding(true)}>Yangi hisob</Button></PageHead>
      <h2 className="section">To'lov kutayotgan hisoblar</h2><InvoiceTable params={{ status: 'open' }} empty="To'lanmagan hisob yo'q" />
      {adding && <InvoiceForm onClose={() => setAdding(false)} />}
    </>
  )
}

export default function Dashboard() {
  const { user } = useApp(), phone = usePhone()
  if (phone && user.role === 'nurse') return <NurseToday />
  if (phone && user.role === 'doctor') return <DoctorToday />
  const Page = { manager: Tasks, reception: Reception, doctor: Doctor, nurse: Injections, cashier: Cashier, accountant: Finance, pharmacist: Pharmacy, storekeeper: Store, lab: Lab, ceo: Management, admin: Management }[user.role]
  return <Page />
}
