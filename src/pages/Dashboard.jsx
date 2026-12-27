import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ban, Banknote, CalendarCheck, CalendarClock, CalendarHeart, CalendarPlus, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Clock, FileText, Play, Plus, Receipt, Syringe, UserPlus, UserRound, Wallet } from 'lucide-react'
import { METHODS, ROUTES } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { Bars, Donut } from '../charts.jsx'
import { useData } from '../lib/client.js'
import { currency, day, fullDay, hour, money, monthName, num, short, stamp } from '../lib/format.js'
import { Avatar, Badge, Button, Card, Empty, Kebab, Loaded, PageHead, Person, Stat, Table, Tabs, TrendCard, useApp } from '../ui.jsx'
import { Queue, useVisitActions } from './Appointments.jsx'
import Injections from './Injections.jsx'
import { InvoiceTable } from './Invoices.jsx'
import Lab from './Lab.jsx'
import Pharmacy from './Pharmacy.jsx'
import { AppointmentForm, ApptBadge, DateRange, InvoiceForm, PatientForm, WalkInForm, doseState } from './shared.jsx'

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
      <PageHead title={user.role === 'admin' ? 'Admin dashboard' : 'CEO dashboard'}><DateRange value={range} onChange={setRange} />{user.role === 'admin' ? <Button icon={Plus} onClick={() => setAdding(true)}>Yangi qabul</Button> : <Link className="btn primary" to="/cash">Kassa hisoboti</Link>}</PageHead>
      <Trends />
      <Loaded state={state}>{(s) => <>
        <div className="grid-main"><div>
          <Card title="Qabullar statistikasi">
            <div className="boxes">{[['Jami qabullar', s.visits + s.cancelled, '#2E37A4'], ['Bekor qilingan', s.cancelled, '#EF1E1E'], ['Kutilmoqda', s.status.waiting + s.status.in_progress, '#DD2590'], ['Yakunlangan', s.status.done, '#0E9384']].map(([label, value, color]) => <div key={label}><p><i style={{ background: color }} />{label}</p><b>{num(value)}</b></div>)}</div>
            <Bars data={s.daily} series={VISITS} stacked /></Card>
          <Card title="Faol doktorlar" action={<More to="/doctors" />}><div className="popular">{s.doctors.filter((d) => d.active).sort((a, b) => b.visits - a.visits).slice(0, 3).map((d) => <div key={d.id}><Person name={d.name} sub={d.specialty} /><p><b>{num(d.visits)}</b> qabul</p></div>)}</div></Card></div>
          <CalendarCard /></div>
        <div className="grid-3">
          <Card title="Eng faol 3 yo'nalish"><Donut label="Jami qabul" items={s.departments.slice(0, 3).map((d, i) => ({ label: d.name, value: d.visits, color: ['#6B73D1', '#6EA8F7', '#A54BA9'][i] }))} /></Card>
          <Card title="Doktorlar" action={<More to="/doctors" />}><ul className="people">{s.doctors.slice(0, 5).map((d) => <li key={d.id}><Person name={d.name} sub={`${d.visits} ta qabul`} /><b className="nowrap">{money(d.income)}</b></li>)}</ul></Card>
          <Card title="Xizmatlar bo'yicha daromad"><ul className="people">{s.treatments.map((t) => <li key={t.key}><span className="person"><span><b>{t.name}</b><small>{num(t.count)} ta hisob</small></span></span><b className="nowrap">{money(t.amount)}</b></li>)}</ul>
            <ul className="hbars">{s.methods.map((m) => <li key={m.key}><span>{METHODS[m.key]}</span><b>{money(m.amount)}</b><i><em style={{ width: `${(Math.max(0, m.amount) / Math.max(1, ...s.methods.map((x) => x.amount))) * 100}%` }} /></i></li>)}</ul></Card>
        </div>
        <div className="stats"><Stat icon={Wallet} tone="blue" label="Kirim" value={money(s.income)} /><Stat icon={Receipt} tone="orange" label="Chiqim" value={money(s.expense)} /><Stat icon={Banknote} tone="teal" label="Sof foyda" value={money(s.profit)} /><Stat icon={CircleAlert} tone="red" label="Bemorlar qarzi" value={money(s.debt)} /></div>
        <Card title="Kirim va chiqim" action={<Tabs value={view} onChange={setView} options={[['chart', 'Grafik'], ['table', 'Jadval']]} />}>{view === 'chart' ? <Bars data={s.daily} isMoney series={[{ key: 'income', label: 'Kirim', color: '#2E37A4' }, { key: 'expense', label: 'Chiqim', color: '#E04F16' }]} /> : <div className="scroll-y"><Table head={['Kun', { right: 'Kirim' }, { right: 'Chiqim' }, { right: 'Farq' }]}>{[...s.daily].reverse().map((d) => <tr key={d.date}><td>{day(d.date)}</td><td className="right">{money(d.income)}</td><td className="right">{money(d.expense)}</td><td className="right">{money(d.income - d.expense)}</td></tr>)}</Table></div>}</Card>
        <Card title="Bugungi qabullar" action={<More to="/appointments" />}>{visits.node}{queue.data?.length ? <div className="boxed"><Table head={['Doktor', 'Bemor', 'Sana va vaqt', 'Sabab', 'Holat', '']}>{queue.data.slice(0, 5).map((a) => <tr key={a.id}><td><Person name={a.doctor} sub={a.specialty} /></td><td><Link to={`/patients/${a.patientId}`}><Person name={a.patient} sub={a.phone} /></Link></td><td className="nowrap">{fullDay(a.date)} - {a.time}</td><td>{a.reason || '-'}</td><td><ApptBadge status={a.status} /></td><td className="right"><Kebab items={visits.menu(a)} /></td></tr>)}</Table></div> : <Empty>Bugunga qabul yozilmagan</Empty>}</Card>
        <div className="grid-3"><TopPatients rows={s.top} />
          <Card title="Oxirgi to'lovlar" action={<More to="/cash" />}>{s.latest.length ? <ul className="people">{s.latest.map((p) => <li key={p.id}><Link to={`/invoices/${p.invoiceId}`}><Person name={p.patient} sub={`${METHODS[p.method]}, ${stamp(p.createdAt)}`} /></Link><span className={`pill ${p.amount < 0 ? 'down' : 'up'}`}>{p.amount > 0 ? '+' : ''}{money(p.amount)}</span></li>)}</ul> : <Empty>To'lov yo'q</Empty>}</Card>
          <Card title="Hamshiralar"><ul className="people">{s.nurses.map((n) => <li key={n.id}><Person name={n.name} sub={n.late ? `${n.late} ta kechikib` : 'Hammasi vaqtida'} /><Badge outline tone="green">{n.done} ukol</Badge></li>)}</ul></Card></div>
      </>}</Loaded>
      {adding && <AppointmentForm onClose={() => setAdding(false)} />}
    </>
  )
}

function Doctor() {
  const { user } = useApp()
  const stats = useData('stats.doctor'), queue = useData('appointments.list', { date: today() }), doses = useData('injections.list', { date: today() })
  const act = useVisitActions()
  const next = queue.data?.find((a) => a.status === 'in_progress') ?? queue.data?.find((a) => a.status === 'waiting')
  const mine = doses.data?.filter((d) => d.doctorId === user.id) ?? []
  return (
    <>
      <PageHead title="Doktor dashboard"><Link className="btn primary" to="/appointments"><CalendarCheck size={16} aria-hidden />Qabullarim</Link><Link className="btn light" to="/injections"><Syringe size={16} aria-hidden />Ukollar jadvali</Link></PageHead>
      <Trends />{act.node}
      <Loaded state={stats}>{(s) => <>
        <div className="grid-next">
          <Card title="Keyingi qabul">{next ? <div className="next"><Person name={next.patient} sub={next.cardNo} /><h3>{next.reason || 'Umumiy qabul'}</h3><p><CalendarHeart size={14} aria-hidden /> {fullDay(next.date)} <Clock size={14} aria-hidden /> {next.time}</p>
            <dl><div><dt>Yo'nalish</dt><dd>{next.specialty || '-'}</dd></div><div><dt>Telefon</dt><dd>{next.phone}</dd></div></dl>
            <Button icon={Play} onClick={() => act.start(next)}>{next.status === 'waiting' ? 'Qabulni boshlash' : 'Qabulni davom ettirish'}</Button><Link className="btn dark" to={`/patients/${next.patientId}`}><UserRound size={16} aria-hidden />Bemor kartasi</Link></div> : <Empty>Bugun kutayotgan bemor yo'q</Empty>}</Card>
          <Card title="Qabullar"><Bars data={s.daily} series={[{ key: 'all', label: 'Jami qabullar', color: '#2E37A4' }]} line={{ key: 'done', label: 'Yakunlangan', color: '#27AE60' }} /></Card></div>
        <div className="stats six"><Stat icon={UserRound} tone="blue" label="Bemorlarim" value={num(s.totals.patients)} /><Stat icon={ClipboardCheck} tone="cyan" label="Ko'rilgan" value={num(s.totals.visits)} /><Stat icon={CalendarPlus} tone="green" label="Kelgusi qabul" value={num(s.totals.upcoming)} /><Stat icon={FileText} tone="purple" label="Varaqalar" value={num(s.totals.records)} /><Stat icon={Syringe} tone="info" label="Faol ukol kursi" value={num(s.totals.activeCourses)} /><Stat icon={CircleAlert} tone="red" label="Kechikkan ukol" value={num(mine.filter((d) => doseState(d) === 'late').length)} /></div>
        <h2 className="section">Bugungi qabullar</h2><Queue date={today()} />
        <div className="grid-3">
          <Card title="Bugungi ukollar" action={<More to="/injections" />}>{mine.length ? <ul className="people">{mine.slice(0, 5).map((d) => <li key={d.id}><Link to={`/patients/${d.patientId}/injections`}><Person name={d.patient} sub={`${d.drug}, ${ROUTES[d.route].toLowerCase()}`} /></Link><Badge outline tone={{ done: 'green', late: 'red', due: 'amber', skipped: 'gray' }[doseState(d)] ?? 'blue'}>{hour(d.dueAt)}</Badge></li>)}</ul> : <Empty>Bugun ukol yo'q</Empty>}</Card>
          <Card title="Qabullar holati"><Donut label="14 kunda" items={[{ label: 'Yakunlangan', value: s.status.done, color: '#27AE60' }, { label: 'Kutilmoqda', value: s.status.waiting + s.status.in_progress, color: '#E2B93B' }, { label: 'Bekor', value: s.status.cancelled, color: '#EF1E1E' }]} /></Card>
          <TopPatients rows={s.top} /></div>
      </>}</Loaded>
    </>
  )
}

function Reception() {
  const [modal, setModal] = useState(null)
  const go = useNavigate()
  return (
    <>
      <PageHead title="Reception dashboard"><Button kind="light" icon={UserPlus} onClick={() => setModal('patient')}>Yangi bemor</Button><Button kind="light" icon={CalendarPlus} onClick={() => setModal('visit')}>Qabulga yozish</Button><Button icon={Plus} onClick={() => setModal('walkin')}>Ko'rikka keldi</Button></PageHead>
      <Trends />
      <div className="grid-main"><div><h2 className="section">Bugungi navbat</h2><Queue date={today()} compact /></div><CalendarCard /></div>
      {modal === 'patient' && <PatientForm onClose={() => setModal(null)} onSaved={(p) => go(`/patients/${p.id}`)} />}
      {modal === 'walkin' && <WalkInForm onClose={() => setModal(null)} />}
      {modal === 'visit' && <AppointmentForm onClose={() => setModal(null)} />}
    </>
  )
}

function Cashier() {
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHead title="Kassa dashboard"><Button icon={Plus} onClick={() => setAdding(true)}>Yangi hisob</Button><Link className="btn light" to="/cash"><Wallet size={16} aria-hidden />Kassa hisoboti</Link></PageHead>
      <Trends />
      <h2 className="section">To'lov kutayotgan hisoblar</h2><InvoiceTable params={{ status: 'open' }} empty="To'lanmagan hisob yo'q" />
      {adding && <InvoiceForm onClose={() => setAdding(false)} />}
    </>
  )
}

export default function Dashboard() {
  const { user } = useApp()
  const Page = { reception: Reception, doctor: Doctor, nurse: Injections, cashier: Cashier, pharmacist: Pharmacy, lab: Lab, ceo: Management, admin: Management }[user.role]
  return <Page />
}
