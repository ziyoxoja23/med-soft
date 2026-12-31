import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, Banknote, Check, CalendarCheck, CalendarClock, CalendarDays, CalendarHeart, CalendarPlus, ChevronLeft, ChevronRight, Clock, FileText, Play, Plus, Receipt, Syringe, UserPlus, UserRound, Wallet } from 'lucide-react'
import { METHODS, ROUTES } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { Bars, Donut } from '../charts.jsx'
import { webapp } from '../lib/native.js'
import { useData } from '../lib/client.js'
import { currency, day, fullDay, hour, money, monthName, num, short, stamp } from '../lib/format.js'
import { Avatar, Badge, Button, Card, Empty, Kebab, Loaded, PageHead, Person, Table, Tabs, Tile, TrendCard, useApp, usePhone } from '../ui.jsx'
import { TodayQueue, useVisitActions } from './Appointments.jsx'
import { TodayDoctors, useToday } from './Doctors.jsx'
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
import { Sections, sectionsOf } from './Sections.jsx'
import { AppointmentForm, ApptBadge, DOSE, DateRange, InjectionWalkInForm, InvoiceForm, WEEK, WalkInForm, doseState } from './shared.jsx'

const CARDS = {
  patients: ['Yangi bemorlar', UserPlus], visits: ['Qabullar', CalendarHeart], done: ['Yakunlangan qabullar', CalendarCheck], cancelled: ['Bekor qilingan', Ban],
  injections: ['Qilingan ukollar', Syringe], mine: ['Men qilgan ukollar', Syringe], courses: ['Tayinlangan ukollar', Syringe], records: ['Kasallik varaqalari', FileText],
  income: ['Daromad', Wallet], cash: ['Naqd tushum', Banknote], payments: ["To'lovlar", Receipt], expense: ['Chiqim', Wallet],
}
const TONES = ['blue', 'orange', 'cyan', 'teal']
const SETUP = [['clinic', 'Klinika nomi va telefonini yozing', 'Chek va varaqalarda chiqadi'], ['rooms', "Xona va palatalarni qo'shing", 'Doktorni xonaga biriktirish uchun kerak'], ['staff', 'Xodimlarga login bering', 'Kamida bitta doktor va bitta hamshira'], ['services', 'Xizmat narxlarini kiriting', 'Narxini yozib, holatini "Faol" qiling']]
// Yangi klinika: birinchi qadamlar bajarilguncha bosh sahifada turadi.
function Setup() {
  const { data } = useData('setup.steps')
  if (!data) return null
  return <Card title="Klinikani sozlash" className="setup"><ol>{SETUP.map(([key, title, note], i) => <li key={key}><Link to={`/settings/${key}`} className={data[key] ? 'done' : ''}><i aria-hidden>{data[key] ? <Check size={16} /> : i + 1}</i><span><b>{title}</b><small>{data[key] ? 'Bajarildi' : note}</small></span><ChevronRight size={18} aria-hidden /></Link></li>)}</ol></Card>
}

const Trends = () => {
  const { data } = useData('stats.cards')
  return <div className="stats">{(data ?? []).map((c, i) => <TrendCard key={c.key} icon={CARDS[c.key][1]} label={CARDS[c.key][0]} tone={TONES[i]} value={c.money ? `${short(c.value)}${Math.abs(c.value) < 1000 ? ` ${currency()}` : ''}` : num(c.value)} change={c.change} series={c.series} good={['cancelled', 'expense'].includes(c.key) ? -1 : 1} />)}</div>
}
const More = ({ to, children = "Barchasini ko'rish" }) => <Link className="btn light small" to={to}>{children}</Link>
const VISITS = [{ key: 'done', label: 'Yakunlangan', color: '#00D3C7' }, { key: 'waiting', label: 'Kutilmoqda', color: '#0E9FDB' }, { key: 'cancelled', label: 'Bekor qilingan', color: '#3538CD' }]
const TopPatients = ({ rows }) => <Card title="Eng ko'p kelgan bemorlar">{rows.length ? <ul className="people">{rows.map((p) => <li key={p.id}><Link to={`/patients/${p.id}`}><Person name={p.name} sub={p.phone} /></Link><Badge outline tone="blue">{p.visits} qabul</Badge></li>)}</ul> : <Empty>Hali qabul bo'lmagan</Empty>}</Card>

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
      <div className="cal-grid">{WEEK.map((d) => <b key={d}>{d}</b>)}{weeks.map((d) => <button key={d} type="button" aria-label={fullDay(d)} aria-pressed={d === date} className={`${d.slice(0, 7) === month ? '' : 'out'}${d === today() ? ' now' : ''}`} onClick={() => setDate(d)}>{Number(d.slice(8))}</button>)}</div>
      <ul className="cal-list">{next.slice(0, 3).map((a) => <li key={a.id}><Link to={`/patients/${a.patientId}`}><b>{a.patient}</b><small><CalendarClock size={12} aria-hidden /> {fullDay(a.date)}, {a.time}</small></Link><Avatar name={a.doctor} size={28} /></li>)}{list.data && !next.length && <li className="none">Bu kunga qabul yo'q</li>}</ul>
      <Link className="btn soft" to="/appointments">Barcha qabullar</Link>
    </Card>
  )
}

// Bugun kim ishda: PDFdagi "Doctors Schedule" kartasi.
function DoctorsToday({ onBook }) {
  const rows = useToday().data ?? [], here = rows.filter((d) => d.here)
  return <Card title="Doktorlar jadvali" action={<More to="/shifts">Smenalar</More>}><div className="boxes two"><div><p><i style={{ background: '#27AE60' }} />Bugun ishda</p><b>{num(here.length)}</b></div><div><p><i style={{ background: '#EF1E1E' }} />Ishda emas</p><b>{num(rows.length - here.length)}</b></div></div>
    <ul className="people">{here.slice(0, 4).map((d) => <li key={d.id}><Link to={`/doctors/${d.id}`}><Person name={d.name} sub={d.specialty} /></Link>{onBook ? <Button small onClick={() => onBook(d.id)}>Yozish</Button> : <Badge outline tone={d.waiting ? 'amber' : 'green'}>{d.waiting ? `${d.waiting} kutmoqda` : "Navbat yo'q"}</Badge>}</li>)}</ul></Card>
}

function Management() {
  const { user } = useApp(), admin = user.role === 'admin'
  const full = !usePhone() // telefonda faqat eng kerakli kartalar chiqadi, batafsili Hisobotlarda
  const [range, setRange] = useState({ from: addDays(today(), -13), to: today() })
  const [view, setView] = useState('chart')
  const [adding, setAdding] = useState(null)
  const state = useData('stats.summary', range)
  const queue = useData('appointments.list', { date: today() })
  const visits = useVisitActions()
  return (
    <>
      <PageHead title="Bosh sahifa"><DateRange value={range} onChange={setRange} />{admin && <Button icon={Plus} onClick={() => setAdding({})}>Yangi qabul</Button>}</PageHead>
      {!full && <Sections items={sectionsOf(user.role)} />}
      <Setup />
      <Trends />
      <Loaded state={state}>{(s) => <>
        <div className="grid-main"><div>
          <Card title="Qabullar statistikasi">
            <div className="boxes">{[['Jami qabullar', s.visits + s.cancelled, 'var(--primary)'], ['Bekor qilingan', s.cancelled, '#EF1E1E'], ['Kutilmoqda', s.status.waiting + s.status.in_progress, '#DD2590'], ['Yakunlangan', s.status.done, '#0E9384']].map(([label, value, color]) => <div key={label}><p><i style={{ background: color }} />{label}</p><b>{num(value)}</b></div>)}</div>
            <Bars data={s.daily} series={VISITS} stacked /></Card>
          {full && <Card title="Faol doktorlar" action={<More to="/doctors" />}><div className="popular">{s.doctors.filter((d) => d.active).sort((a, b) => b.visits - a.visits).slice(0, 3).map((d) => <Link key={d.id} to={`/doctors/${d.id}`}><Avatar name={d.name} size={52} square /><span><b>{d.name}</b><small>{d.specialty}</small><em>{num(d.visits)} qabul</em></span></Link>)}</div></Card>}</div>
          {full && <CalendarCard />}</div>
        <div className="grid-2"><Card title="Kirim va chiqim" action={<Tabs value={view} onChange={setView} options={[['chart', 'Grafik'], ['table', 'Jadval']]} />}>
          <div className="boxes">{[['Kirim', s.income, 'var(--primary)'], ['Chiqim', s.expense, '#E04F16'], ['Sof foyda', s.profit, '#27AE60'], ['Bemorlar qarzi', s.debt, '#EF1E1E']].map(([label, value, color]) => <div key={label}><p><i style={{ background: color }} />{label}</p><b className="nowrap" title={money(value)}>{short(value)}</b></div>)}</div>
          {view === 'chart' ? <Bars data={s.daily} isMoney series={[{ key: 'income', label: 'Kirim', color: 'var(--primary)' }, { key: 'expense', label: 'Chiqim', color: '#E04F16' }]} /> : <div className="scroll-y flat"><Table head={['Kun', { right: 'Kirim' }, { right: 'Chiqim' }, { right: 'Farq' }]}>{[...s.daily].reverse().map((d) => <tr key={d.date}><td>{day(d.date)}</td><td className="right">{money(d.income)}</td><td className="right">{money(d.expense)}</td><td className="right">{money(d.income - d.expense)}</td></tr>)}</Table></div>}</Card>
          <Card title="Doktorlar bo'yicha tushum" action={<More to="/reports/income">Hisobot</More>}><ul className="people">{s.doctors.slice(0, 6).map((d) => <li key={d.id}><Link to={`/doctors/${d.id}`}><Person name={d.name} sub={`${d.visits} ta qabul`} /></Link><b className="nowrap">{money(d.income)}</b></li>)}</ul></Card></div>
        <div className="grid-3">
          {full && <Card title="Eng faol 3 yo'nalish"><Donut label="Jami qabul" items={s.departments.slice(0, 3).map((d, i) => ({ label: d.name, value: d.visits, color: ['#6B73D1', '#6EA8F7', '#A54BA9'][i] }))} /></Card>}
          <DoctorsToday onBook={admin && ((doctorId) => setAdding({ doctorId }))} />
          {full && <Card title="Xizmatlar bo'yicha daromad"><ul className="people">{s.treatments.slice(0, 6).map((t) => <li key={t.key}><span className="person"><span><b>{t.name}</b><small>{num(t.count)} ta hisob</small></span></span><b className="nowrap">{money(t.amount)}</b></li>)}</ul></Card>}</div>
        <Card title="Bugungi qabullar" action={<More to="/appointments" />}>{visits.node}{queue.data?.length ? <Table head={['Doktor', 'Bemor', 'Sana va vaqt', 'Sabab', 'Holat', '']}>{queue.data.slice(0, 5).map((a) => <tr key={a.id}><td><Person name={a.doctor} sub={a.specialty} /></td><td><Link to={`/patients/${a.patientId}`}><Person name={a.patient} sub={a.phone} /></Link></td><td className="nowrap">{fullDay(a.date)} - {a.time}</td><td>{a.reason || '-'}</td><td><ApptBadge status={a.status} /></td><td className="right"><Kebab items={visits.menu(a)} /></td></tr>)}</Table> : <Empty>Bugunga qabul yozilmagan</Empty>}</Card>
        {full && <div className="grid-3"><TopPatients rows={s.top} />
          <Card title="Oxirgi to'lovlar" action={<More to="/cash" />}>{s.latest.length ? <ul className="people">{s.latest.map((p) => <li key={p.id}><Link to={`/invoices/${p.invoiceId}`}><Person name={p.patient} sub={`${METHODS[p.method]}, ${stamp(p.createdAt)}`} /></Link><span className={`pill ${p.amount < 0 ? 'down' : 'up'}`}>{p.amount > 0 ? '+' : ''}{money(p.amount)}</span></li>)}</ul> : <Empty>To'lov yo'q</Empty>}</Card>
          <Card title="Hamshiralar"><ul className="people">{s.nurses.map((n) => <li key={n.id}><Person name={n.name} sub={n.late ? `${n.late} ta kechikib` : 'Hammasi vaqtida'} /><Badge outline tone="green">{n.done} ukol</Badge></li>)}</ul></Card></div>}
      </>}</Loaded>
      {adding && <AppointmentForm {...adding} onClose={() => setAdding(null)} />}
    </>
  )
}

const TOTALS = [['patients', 'Bemorlarim', UserRound, 'blue'], ['visits', "Ko'riklar", CalendarCheck, 'teal'], ['upcoming', 'Oldinda', CalendarClock, 'orange'], ['records', 'Varaqalar', FileText, 'purple'], ['activeCourses', 'Faol kurslar', Syringe, 'info'], ['finishedCourses', 'Tugagan kurslar', CalendarHeart, 'green']]
function Doctor() {
  const { user } = useApp()
  const queue = useData('appointments.list', { date: today() }), doses = useData('injections.list', { date: today() }), { data: stats } = useData('stats.doctor')
  const act = useVisitActions()
  const next = queue.data?.find((a) => a.status === 'in_progress') ?? queue.data?.find((a) => a.status === 'waiting')
  const mine = doses.data?.filter((d) => d.doctorId === user.id) ?? []
  return (
    <>
      <PageHead title="Bugungi ishim" sub={fullDay(today())} />{act.node}
      <TaskNote />
      <Trends />
      <div className="grid-next">
        <Card title={next?.status === 'in_progress' ? 'Hozir qabulda' : 'Keyingi bemor'} className="now next">{next ? <><Person name={next.patient} sub={next.phone} />
          <div><h3>{next.reason || 'Umumiy qabul'}</h3><p><CalendarDays size={14} aria-hidden /> {fullDay(next.date)} <Clock size={14} aria-hidden /> {next.time}</p></div>
          <dl><div><dt>Xona</dt><dd>{user.room || '-'}</dd></div><div><dt>Qabul narxi</dt><dd>{next.fee ? money(next.fee) : 'bepul'}</dd></div></dl>
          <div className="actions"><Button icon={Play} onClick={() => act.start(next)}>{next.status === 'waiting' ? 'Qabulni boshlash' : 'Qabulni davom ettirish'}</Button><Link className="btn light" to={`/patients/${next.patientId}`}><UserRound size={16} aria-hidden />Bemor kartasi</Link></div></> : <Empty>Bugun kutayotgan bemor yo'q</Empty>}</Card>
        <Card title="Qabullar">{stats && <Bars data={stats.daily} series={[{ key: 'all', label: 'Jami qabullar', color: 'var(--primary)' }]} line={{ key: 'done', label: 'Yakunlangan', color: '#27AE60' }} />}</Card></div>
      {stats && <div className="mini-stats">{TOTALS.map(([key, label, Icon, tone]) => <div key={key} className="card"><span className={`stat-icon ${tone}`}><Icon size={17} aria-hidden /></span><p>{label}</p><b>{num(stats.totals[key])}</b></div>)}</div>}
      <TodayQueue />
      <MyShift />
      <div className="grid-2 even"><Card title="Bugungi ukollar" action={<More to="/injections" />}>{mine.length ? <ul className="people">{mine.slice(0, 5).map((d) => <li key={d.id}><Link to={`/patients/${d.patientId}/injections`}><Person name={d.patient} sub={`${d.drug}, ${ROUTES[d.route].toLowerCase()}`} /></Link><Badge outline tone={{ done: 'green', late: 'red', due: 'amber', skipped: 'gray' }[doseState(d)] ?? 'blue'}>{hour(d.dueAt)} {DOSE[doseState(d)][1]}</Badge></li>)}</ul> : <Empty>Bugun ukol yo'q</Empty>}</Card>
        {stats && <TopPatients rows={stats.top} />}</div>
    </>
  )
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
  const { user } = useApp(), phone = usePhone() || webapp
  if (phone && user.role === 'nurse') return <NurseToday />
  if (phone && user.role === 'doctor') return <DoctorToday />
  const Page = { manager: Tasks, reception: Reception, doctor: Doctor, nurse: Injections, cashier: Cashier, accountant: Finance, pharmacist: Pharmacy, storekeeper: Store, lab: Lab, ceo: Management, admin: Management }[user.role]
  return <Page />
}
