import { Fragment, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, CalendarCheck, CalendarDays, CalendarX2, CircleDollarSign, Clock, FlaskConical, HandCoins, Percent, Pill, ReceiptText, Repeat2, Scale, Stethoscope, TrendingDown, TrendingUp, UserPlus, UserRound, Users } from 'lucide-react'
import { APPT, INCOMES, METHODS } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { Spark } from '../charts.jsx'
import { EMBEDDED, useData } from '../lib/client.js'
import { saveCsv } from '../lib/csv.js'
import { age, fullDay, money, monthName, num, stamp } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { Badge, Card, Empty, Kebab, Loaded, PageHead, Person, Table, Tabs, useApp, usePages, usePrint } from '../ui.jsx'
import { ApptBadge, DateRange } from './shared.jsx'
import { invoiceNo } from './Invoices.jsx'

const HUES = { blue: 'var(--primary)', green: '#27AE60', amber: '#E2B93B', red: '#EF1E1E' }
const TONES = ['blue', 'green', 'amber', 'red']
const Change = ({ value, good = 1 }) => value === null ? <small className="muted">Oldingi davr bilan solishtirib bo'lmaydi</small>
  : <small className={value * good >= 0 ? 'rise' : 'fall'}>{value >= 0 ? <TrendingUp size={13} aria-hidden /> : <TrendingDown size={13} aria-hidden />} <b>{value > 0 ? '+' : ''}{value}%</b> <span>oldingi davrga nisbatan</span></small>
// Uch xil karta: ulush chizig'i bilan, ustunchalar bilan yoki faqat raqam.
function Figure({ icon: Icon, tone, label, value, change, good, share, series, solid }) {
  return <div className={`card figure ${tone}`}>
    <div><p>{label}</p><strong>{value}</strong></div><span className={`figure-icon${solid ? ' solid' : ''}`}><Icon size={19} aria-hidden /></span>
    {share !== undefined && <i className="meter"><em style={{ width: `${Math.min(100, share)}%` }} /></i>}
    <footer>{change !== undefined && <Change value={change} good={good} />}{series && <Spark series={series} color={HUES[tone]} />}</footer></div>
}

const Export = ({ name, title, head, lines, print }) => !EMBEDDED && <Kebab text="Eksport" items={[
  ['Excel uchun (CSV)', () => saveCsv(`${name}-${today()}`, head, lines)],
  ['Chop etish', () => print(<><h1>{title}</h1><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{lines.map((r, i) => <tr key={i}>{r.map((x, n) => <td key={n}>{x}</td>)}</tr>)}</tbody></table></>)]]} />
const Pick = ({ label, value, onChange, options }) => <label className="pick"><span>{label}</span><select value={value} onChange={(e) => onChange(e.target.value)}><option value="">Hammasi</option>{options.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
const unique = (rows, key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))].sort().map((x) => [x, x])

// Bitta hisobotning umumiy ko'rinishi: kartalar, filtrlar, jadval. spec: nimalar chiqishini aytadi.
function Report({ spec, title, tabs }) {
  const [range, setRange] = useState({ from: addDays(today(), -29), to: today() })
  const [pick, setPick] = useState({})
  const state = useData(`reports.${spec.key}`, range, 30e3)
  const [print, sheet] = usePrint()
  const rows = (state.data?.rows ?? []).filter((r) => spec.filters.every(([key]) => !pick[key] || r[key] === pick[key]))
  const [shown, pager] = usePages(rows, spec.key + JSON.stringify([range, pick]))
  return <>
    <PageHead title={title}><Export name={spec.key} title={title} head={spec.cells} lines={rows.map(spec.line)} print={print} /></PageHead>{tabs}{sheet}
    <Loaded state={state}>{(data) => <>
      <div className="stats">{data.cards.map((c, i) => <Figure key={c.key} tone={TONES[i]} {...spec.card(c, i)} />)}</div>
      <Card className="filters"><div className="pick"><span>Davr</span><DateRange value={range} onChange={setRange} /></div>{spec.filters.map(([key, label, options]) => <Pick key={key} label={label} value={pick[key] ?? ''} onChange={(v) => setPick({ ...pick, [key]: v })} options={options(data.rows)} />)}</Card>
      {rows.length ? <><Card><Table head={spec.head}>{shown.map(spec.row)}</Table></Card>{pager}</> : <Card><Empty>Bu davrda yozuv yo'q</Empty></Card>}
    </>}</Loaded></>
}

const PAID = { paid: ["To'langan", 'green'], waiting: ['Kutilmoqda', 'amber'], back: ['Qaytarilgan', 'red'] }
const INCOME = { total: ['Jami tushum', CircleDollarSign], appointment: ['Doktor qabuli', Stethoscope], pharmacy: ['Dori va ukollar', Pill], lab: ['Laboratoriya', FlaskConical] }
const VISIT = { all: ['Jami qabullar', CalendarDays], done: ['Yakunlangan', CalendarCheck], cancelled: ['Bekor qilingan', CalendarX2], waiting: ['Kutilmoqda', Clock] }
const PEOPLE = { total: ['Jami bemorlar', Users], new: ['Yangi bemorlar', UserPlus], seen: ['Davrda kelganlar', UserRound], again: ['Qayta kelganlar', Repeat2] }
const bio = (p) => [p.birth && `${age(p.birth, today())} yosh`, p.gender === 'male' ? 'Erkak' : 'Ayol'].filter(Boolean).join(', ')

const SPECS = {
  income: {
    key: 'income', card: (c) => ({ icon: INCOME[c.key][1], label: INCOME[c.key][0], value: money(c.amount), share: c.share, change: c.change }),
    filters: [['patient', 'Kimdan', (rows) => unique(rows, 'patient')], ['method', "To'lov turi", () => Object.entries(METHODS)], ['source', 'Nima uchun', () => Object.entries(INCOMES)], ['status', 'Holat', () => Object.entries(PAID).map(([k, [name]]) => [k, name])]],
    head: ['Xizmat', { right: 'Summa' }, 'Sana', 'Kimdan', "To'lov turi", 'Holat'],
    row: (r) => <tr key={r.id}><td><Link to={`/invoices/${r.invoiceId}`}>{r.name}</Link></td><td className="right nowrap"><b>{money(r.amount)}</b></td><td className="nowrap">{fullDay(r.at)}</td><td><Link to={`/patients/${r.patientId}`}><b>{r.patient}</b></Link></td><td>{METHODS[r.method] ?? '-'}</td><td><Badge outline tone={PAID[r.status][1]}>{PAID[r.status][0]}</Badge></td></tr>,
    cells: ['Xizmat', 'Summa', 'Sana', 'Kimdan', "To'lov turi", 'Holat'], line: (r) => [t(r.name), r.amount, r.at.slice(0, 10), r.patient, t(METHODS[r.method] ?? ''), t(PAID[r.status][0])],
  },
  expenses: {
    key: 'expenses', card: (c, i) => ({ icon: [CircleDollarSign, ReceiptText, HandCoins, ArrowUpRight][i], label: c.key === 'total' ? 'Jami chiqim' : c.key, value: money(c.amount), share: c.share, change: c.change, good: -1 }),
    filters: [['category', 'Turi', (rows) => unique(rows, 'category')], ['method', "To'lov turi", () => Object.entries(METHODS)], ['author', 'Kim yozgan', (rows) => unique(rows, 'author')]],
    head: ['Turi', { right: 'Summa' }, 'Sana', 'Izoh', "To'lov turi", 'Kim yozgan'],
    row: (r) => <tr key={r.id}><td><b>{r.category}</b></td><td className="right nowrap"><b>{money(r.amount)}</b></td><td className="nowrap">{stamp(r.at)}</td><td>{[r.person, r.note].filter(Boolean).join(', ') || '-'}</td><td>{METHODS[r.method]}</td><td>{r.author}</td></tr>,
    cells: ['Turi', 'Summa', 'Sana', 'Izoh', "To'lov turi", 'Kim yozgan'], line: (r) => [t(r.category), r.amount, r.at.slice(0, 10), [r.person, t(r.note)].filter(Boolean).join(', '), t(METHODS[r.method]), r.author],
  },
  appointments: {
    key: 'appointments', card: (c) => ({ icon: VISIT[c.key][1], label: VISIT[c.key][0], value: num(c.count), change: c.change, series: c.series, good: c.key === 'cancelled' ? -1 : 1 }),
    filters: [['patient', 'Bemor', (rows) => unique(rows, 'patient')], ['doctor', 'Doktor', (rows) => unique(rows, 'doctor')], ['specialty', 'Mutaxassislik', (rows) => unique(rows, 'specialty')], ['room', 'Xona', (rows) => unique(rows, 'room')], ['status', 'Holat', () => Object.entries(APPT)]],
    head: ['Bemor', 'Sana va vaqt', 'Hisob', 'Doktor', 'Xona', 'Holat'],
    row: (r) => <tr key={r.id}><td><Link to={`/patients/${r.patientId}`}>{r.patient}</Link></td><td className="nowrap">{fullDay(r.date)} - {r.time}</td><td>{r.invoiceId ? <Link className="ref" to={`/invoices/${r.invoiceId}`}>{invoiceNo(r.invoiceId)}</Link> : '-'}</td><td><Link to={`/doctors/${r.doctorId}`}><Person name={r.doctor} sub={r.specialty} /></Link></td><td>{r.room || '-'}</td><td><ApptBadge status={r.status} /></td></tr>,
    cells: ['Bemor', 'Sana', 'Vaqt', 'Doktor', 'Mutaxassislik', 'Xona', 'Holat'], line: (r) => [r.patient, r.date, r.time, r.doctor, t(r.specialty), r.room, t(APPT[r.status])],
  },
  patients: {
    key: 'patients', card: (c) => ({ icon: PEOPLE[c.key][1], label: PEOPLE[c.key][0], value: num(c.count), change: c.key === 'total' ? undefined : c.change }),
    filters: [['doctor', 'Doktor', (rows) => unique(rows, 'doctor')], ['gender', 'Jinsi', () => [['male', 'Erkak'], ['female', 'Ayol']]]],
    head: ['Bemor', 'Yoshi va jinsi', 'Telefon', 'Oxirgi doktor', 'Oxirgi qabul', { right: 'Qabullar' }, { right: 'Qarzi' }],
    row: (r) => <tr key={r.id}><td><Link to={`/patients/${r.id}`}><Person name={r.name} sub={r.cardNo} /></Link></td><td>{bio(r)}</td><td className="nowrap">{r.phone}</td><td>{r.doctor ?? '-'}</td><td className="nowrap">{r.last ? fullDay(r.last) : '-'}</td><td className="right">{num(r.visits)}</td><td className="right nowrap">{r.debt > 0 ? <b className="neg">{money(r.debt)}</b> : '-'}</td></tr>,
    cells: ['Karta', 'Bemor', "Tug'ilgan sana", 'Telefon', 'Oxirgi doktor', 'Oxirgi qabul', 'Qabullar', 'Qarzi'], line: (r) => [r.cardNo, r.name, r.birth, r.phone, r.doctor, r.last, r.visits, r.debt],
  },
}

const COSTS = { salary: 'Xodimlar oyligi', social: 'Ijtimoiy soliq' }
function Profit({ title, tabs }) {
  const state = useData('reports.profit', {}, 60e3)
  const [print, sheet] = usePrint()
  const month = (m) => `${monthName(`${m}-01`).slice(0, 3)} ${m.slice(0, 4)}`
  return <Loaded state={state}>{(r) => {
    const first = Math.max(0, Math.min(r.months.length - 1, r.months.findIndex((_, i) => r.totals.income.cells[i] || r.totals.expense.cells[i])))
    const cut = (l) => l.cells.slice(first), months = r.months.slice(first), { income, expense, profit } = r.totals
    const change = (l) => { const [before, now] = l.cells.slice(-2); return before > 0 ? Math.round(((now - before) / before) * 100) : null }
    const margin = income.total > 0 ? Math.round((profit.total / income.total) * 100) : 0
    const sum = (v) => (v ? num(v) : '-')
    const line = (l, name, strong) => <tr key={l.key} className={strong ? 'sum-row' : undefined}><td>{strong ? <b>{name}</b> : name}</td>{cut(l).map((v, i) => <td key={i} className="right nowrap">{strong ? <b>{sum(v)}</b> : sum(v)}</td>)}<td className="right nowrap"><b>{sum(l.total)}</b></td></tr>
    const parts = [['Kirim', r.income, (k) => INCOMES[k], income, 'Jami kirim'], ['Xarajat', r.expense, (k) => COSTS[k] ?? k, expense, 'Jami xarajat']]
    const lines = [...parts.flatMap(([, list, name, all, label]) => [...list.map((l) => [t(name(l.key)), ...cut(l), l.total]), [t(label), ...cut(all), all.total]]), [t('Sof foyda'), ...cut(profit), profit.total]]
    return <>
      <PageHead title={title}><Export name="foyda" title={title} head={['Nomi', ...months.map(month), 'Jami']} lines={lines} print={print} /></PageHead>{tabs}{sheet}
      <div className="stats"><Figure solid icon={ArrowDownLeft} tone="blue" label="Jami kirim" value={money(income.total)} change={change(income)} /><Figure solid icon={ArrowUpRight} tone="green" label="Jami xarajat" value={money(expense.total)} change={change(expense)} good={-1} /><Figure solid icon={Scale} tone="amber" label="Sof foyda" value={money(profit.total)} change={change(profit)} /><Figure solid icon={Percent} tone="red" label="Foyda ulushi" value={`${margin}%`} /></div>
      <Card className="ledger"><Table head={['Nomi', ...months.map((m) => ({ right: month(m) })), { right: 'Jami' }]}>
        {parts.map(([head, list, name, all, label]) => <Fragment key={head}><tr className="part"><td colSpan={months.length + 2}><b>{head}</b></td></tr>{list.map((l) => line(l, name(l.key)))}{line(all, label, true)}</Fragment>)}
        {line(profit, 'Sof foyda', true)}</Table></Card>
      <p className="muted small-note">Summalar so'mda. Foizlar joriy oyni o'tgan oy bilan solishtiradi. Joriy oy hali tugamagan bo'lishi mumkin.</p></>
  }}</Loaded>
}

const TITLES = { income: ['Tushum', 'Tushum hisoboti'], expenses: ['Chiqim', 'Chiqim hisoboti'], profit: ['Foyda va zarar', 'Foyda va zarar hisoboti'], appointments: ['Qabullar', 'Qabullar hisoboti'], patients: ['Bemorlar', 'Bemorlar hisoboti'] }
export default function Reports() {
  const { user } = useApp(), { tab } = useParams(), go = useNavigate()
  const keys = Object.keys(TITLES).filter((k) => user.role !== 'accountant' || !['appointments', 'patients'].includes(k)), current = keys.includes(tab) ? tab : 'income'
  const tabs = <Tabs sub value={current} onChange={(k) => go(`/reports/${k}`)} options={keys.map((k) => [k, TITLES[k][0]])} />
  return current === 'profit' ? <Profit title={TITLES.profit[1]} tabs={tabs} /> : <Report key={current} spec={SPECS[current]} title={TITLES[current][1]} tabs={tabs} />
}
