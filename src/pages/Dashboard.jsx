import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, CalendarCheck, CalendarPlus, CircleAlert, Clock, Receipt, Syringe, TrendingUp, UserPlus, Users, Wallet } from 'lucide-react'
import { METHODS } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { useData } from '../lib/client.js'
import { day, fullDay, money, num, short } from '../lib/format.js'
import { Button, Card, Loaded, PageHead, Person, Stat, Table, Tabs, useApp } from '../ui.jsx'
import { Queue } from './Appointments.jsx'
import Injections from './Injections.jsx'
import { InvoiceTable } from './Invoices.jsx'
import { AppointmentForm, DateRange, PatientForm, doseState } from './shared.jsx'
import { System } from './Developer.jsx'

const Hello = ({ children }) => { const { user } = useApp(); return <PageHead title={`Xush kelibsiz, ${user.name.split(' ')[0]}`} sub={fullDay(today())}>{children}</PageHead> }
const countOf = (state, fn) => (state.data ? num(state.data.filter(fn).length) : '…')

function Reception() {
  const [modal, setModal] = useState(null)
  const list = useData('appointments.list', { date: today() }), open = useData('invoices.list', { status: 'open' })
  const go = useNavigate()
  return (
    <>
      <Hello><Button kind="light" icon={UserPlus} onClick={() => setModal('patient')}>Yangi bemor</Button><Button icon={CalendarPlus} onClick={() => setModal('appointment')}>Qabulga yozish</Button></Hello>
      <div className="stats"><Stat icon={Clock} tone="amber" label="Navbatda" value={countOf(list, (a) => a.status === 'waiting')} /><Stat icon={Users} label="Qabulda" value={countOf(list, (a) => a.status === 'in_progress')} /><Stat icon={CalendarCheck} tone="green" label="Yakunlangan" value={countOf(list, (a) => a.status === 'done')} /><Stat icon={Receipt} tone="red" label="To'lanmagan hisoblar" value={countOf(open, () => true)} /></div>
      <Card title="Bugungi navbat"><Queue date={today()} /></Card>
      {modal === 'patient' && <PatientForm onClose={() => setModal(null)} onSaved={(p) => go(`/patients/${p.id}`)} />}
      {modal === 'appointment' && <AppointmentForm onClose={() => setModal(null)} />}
    </>
  )
}

function Doctor() {
  const { user } = useApp()
  const list = useData('appointments.list', { date: today() }), doses = useData('injections.list', { date: today() })
  const mine = { ...doses, data: doses.data?.filter((d) => d.doctorId === user.id) }
  return (
    <>
      <Hello />
      <div className="stats"><Stat icon={Clock} tone="amber" label="Meni kutmoqda" value={countOf(list, (a) => a.status === 'waiting')} /><Stat icon={CalendarCheck} tone="green" label="Bugun ko'rildi" value={countOf(list, (a) => a.status === 'done')} /><Stat icon={Syringe} label="Bugungi ukollar" value={mine.data ? `${mine.data.filter((d) => d.status === 'done').length} / ${mine.data.length}` : '…'} note="men tayinlaganlar" /><Stat icon={CircleAlert} tone="red" label="Kechikkan ukollar" value={countOf(mine, (d) => doseState(d) === 'late')} /></div>
      <Card title="Bugungi qabullarim"><Queue date={today()} /></Card>
    </>
  )
}

function Cashier() {
  const open = useData('invoices.list', { status: 'open' }), paid = useData('payments.list', { from: today(), to: today() })
  const total = (rows) => rows?.reduce((s, p) => s + p.amount, 0) ?? 0
  return (
    <>
      <Hello />
      <div className="stats"><Stat icon={Wallet} tone="green" label="Bugungi kirim" value={money(total(paid.data))} note={paid.data && `${paid.data.length} ta amal`} /><Stat icon={Receipt} label="Bugun naqd" value={money(total(paid.data?.filter((p) => p.method === 'cash')))} /><Stat icon={Clock} tone="amber" label="To'lov kutilmoqda" value={countOf(open, (i) => i.paid < i.total)} /><Stat icon={CircleAlert} tone="red" label="Jami qarz" value={money(open.data?.reduce((s, i) => s + Math.max(0, i.total - i.paid), 0))} /></div>
      <Card title="To'lov kutayotgan hisoblar"><InvoiceTable params={{ status: 'open' }} empty="To'lanmagan hisob yo'q" /></Card>
    </>
  )
}

const niceMax = (v) => { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= v) }
function IncomeChart({ daily }) {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState(null)
  useEffect(() => { const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); ro.observe(box.current); return () => ro.disconnect() }, [])
  const H = 250, L = 66, B = 26, T = 10, W = Math.max(width - L, 0), step = W / daily.length, plot = H - B - T
  const max = niceMax(Math.max(1, ...daily.flatMap((d) => [d.income, d.expense])))
  const y = (v) => T + plot - (Math.max(0, v) / max) * plot
  const bar = Math.min(18, Math.max(1, (step - 6) / 2 - 1)), every = Math.ceil(54 / (step || 1))
  const rect = (x, v) => { const h = T + plot - y(v), r = Math.min(4, bar / 2, h); return h > 0 ? `M${x},${T + plot}v${-(h - r)}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}z` : '' }
  return (
    <div className="chart" ref={box}>
      <div className="legend"><span><i className="s1" />Kirim</span><span><i className="s2" />Chiqim</span></div>
      {width > 0 && <svg width={width} height={H} role="img" aria-label="Kunlik kirim va chiqim" onPointerLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((k) => <g key={k}><line x1={L} x2={width} y1={y(max * k)} y2={y(max * k)} className="grid" /><text x={L - 8} y={y(max * k) + 4} textAnchor="end">{short(max * k)}</text></g>)}
        {daily.map((d, i) => { const c = L + step * i + step / 2; return (
          <g key={d.date} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}><rect x={L + step * i} y={T} width={step} height={plot + B} className={hover === i ? 'hit on' : 'hit'} />
            <path d={rect(c - bar - 1, d.income)} className="s1" /><path d={rect(c + 1, d.expense)} className="s2" />{(daily.length - 1 - i) % every === 0 && <text x={Math.min(c, width - 26)} y={H - 7} textAnchor="middle">{Number(d.date.slice(8))}.{d.date.slice(5, 7)}</text>}</g>) })}
      </svg>}
      {hover !== null && daily[hover] && <div className="tip" style={{ left: Math.min(Math.max(L + step * (hover + 0.5), 95), width - 95) }}><b>{day(daily[hover].date)}</b><span><i className="s1" />{money(daily[hover].income)}</span><span><i className="s2" />{money(daily[hover].expense)}</span></div>}
    </div>
  )
}

function Ceo() {
  const [range, setRange] = useState({ from: addDays(today(), -13), to: today() })
  const [view, setView] = useState('chart')
  const state = useData('stats.summary', range)
  return (
    <>
      <Hello><DateRange value={range} onChange={setRange} /></Hello>
      <Loaded state={state}>{(s) => { const top = Math.max(1, ...s.methods.map((m) => m.amount)); return <>
        <div className="stats"><Stat icon={Wallet} tone="green" label="Kirim" value={money(s.income)} /><Stat icon={ArrowUpRight} tone="amber" label="Chiqim" value={money(s.expense)} /><Stat icon={TrendingUp} label="Sof foyda" value={money(s.profit)} /><Stat icon={CircleAlert} tone="red" label="Bemorlar qarzi" value={money(s.debt)} note="hamma vaqt uchun" /></div>
        <div className="grid-2">
          <Card title="Kunlik kirim va chiqim" action={<Tabs value={view} onChange={setView} options={[['chart', 'Grafik'], ['table', 'Jadval']]} />}>{view === 'chart' ? <IncomeChart daily={s.daily} /> : <div className="scroll-y"><Table head={['Kun', { right: 'Kirim' }, { right: 'Chiqim' }, { right: 'Farq' }]}>{[...s.daily].reverse().map((d) => <tr key={d.date}><td>{day(d.date)}</td><td className="right">{money(d.income)}</td><td className="right">{money(d.expense)}</td><td className="right">{money(d.income - d.expense)}</td></tr>)}</Table></div>}</Card>
          <Card title="To'lov usullari"><ul className="hbars">{s.methods.map((m) => <li key={m.key}><span>{METHODS[m.key]}</span><b>{money(m.amount)}</b><i><em style={{ width: `${(Math.max(0, m.amount) / top) * 100}%` }} /></i></li>)}</ul></Card>
        </div>
        <div className="stats"><Stat icon={CalendarCheck} label="Qabullar" value={num(s.visits)} note={`${s.cancelled} ta bekor qilingan`} /><Stat icon={UserPlus} tone="cyan" label="Yangi bemorlar" value={num(s.newPatients)} /><Stat icon={Syringe} tone="green" label="Qilingan ukollar" value={num(s.doses.done)} /><Stat icon={CircleAlert} tone="amber" label="Qilinmagan ukollar" value={num(s.doses.skipped)} /></div>
        <div className="grid-2 even">
          <Card title="Doktorlar"><Table head={['Doktor', { right: 'Qabullar' }, { right: 'Tushum' }]}>{s.doctors.map((d) => <tr key={d.id}><td><Person name={d.name} sub={d.specialty} /></td><td className="right">{d.visits}</td><td className="right nowrap">{money(d.income)}</td></tr>)}</Table></Card>
          <Card title="Hamshiralar"><Table head={['Hamshira', { right: 'Ukollar' }, { right: 'Kechikib' }]}>{s.nurses.map((n) => <tr key={n.id}><td><Person name={n.name} /></td><td className="right">{n.done}</td><td className="right">{n.late}</td></tr>)}</Table></Card>
        </div></> }}</Loaded>
    </>
  )
}

export default function Dashboard() {
  const { user } = useApp()
  const Page = { reception: Reception, doctor: Doctor, nurse: Injections, cashier: Cashier, ceo: Ceo, admin: System }[user.role]
  return <Page />
}
