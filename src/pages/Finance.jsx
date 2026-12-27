import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, Banknote, Check, ChevronLeft, ChevronRight, CircleAlert, HandCoins, LockKeyhole, Minus, Percent, Plus, Printer, RotateCcw, Scale, Trash2, Truck, Users, Wallet } from 'lucide-react'
import { EXPENSES, INCOMES, METHODS, ROLES } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { Bars } from '../charts.jsx'
import { EMBEDDED, send, useData } from '../lib/client.js'
import { day, fullDay, money, monthName, stamp } from '../lib/format.js'
import { Badge, Button, Card, Empty, Form, Kebab, Loaded, Modal, PageHead, Person, Stat, Table, Tabs, useApp, useConfirm, usePages, usePhone, usePrint } from '../ui.jsx'
import { DateRange } from './shared.jsx'

const shift = (month, n) => (n > 0 ? addDays(`${month}-28`, 4) : addDays(`${month}-01`, -1)).slice(0, 7)
const title = (month) => `${monthName(`${month}-01`)} ${month.slice(0, 4)}`
const METHOD = { name: 'method', label: "To'lov turi", type: 'select', value: 'cash', options: Object.entries(METHODS) }
const writes = (user) => ['accountant', 'ceo'].includes(user.role)

export const MonthPicker = ({ value, onChange }) => (
  <div className="month-picker"><button type="button" className="icon-btn" aria-label="Oldingi oy" onClick={() => onChange(shift(value, -1))}><ChevronLeft size={18} /></button><b>{title(value)}</b><button type="button" className="icon-btn" aria-label="Keyingi oy" disabled={value >= today().slice(0, 7)} onClick={() => onChange(shift(value, 1))}><ChevronRight size={18} /></button></div>
)
const Line = ({ label, value, note, minus, total }) => <div className={total ? 'total' : ''}><dt>{label}{note && <small>{note}</small>}</dt><dd>{minus && value > 0 ? '−' : ''}{money(value)}</dd></div>
const Shares = ({ rows, names, empty }) => { const top = Math.max(1, ...rows.map((r) => r.amount)); return rows.length ? <ul className="hbars">{rows.map((r) => <li key={r.key}><span>{names?.[r.key] ?? r.key}</span><b>{money(r.amount)}</b><i><em style={{ width: `${(Math.max(0, r.amount) / top) * 100}%` }} /></i></li>)}</ul> : <Empty>{empty}</Empty> }

function Overview({ month }) {
  const state = useData('finance.month', { month })
  return <Loaded state={state}>{(r) => <>
    <div className="stats"><Stat icon={ArrowDownLeft} tone="green" label="Tushum" value={money(r.income)} /><Stat icon={ArrowUpRight} tone="orange" label="Xarajat" value={money(r.expense)} /><Stat icon={Scale} tone={r.profit < 0 ? 'red' : 'blue'} label="Sof foyda" value={money(r.profit)} /><Stat icon={CircleAlert} tone="red" label="Bemorlar qarzi" value={money(r.debt)} /></div>
    <div className="grid-2 even">
      <Card title="Foyda qanday chiqdi"><dl className="sheet-lines">
        <Line label="Bemorlardan tushum" value={r.income} />
        <Line minus label="Oyliklar" note={r.total.tax > 0 ? "Soliq ushlanmasdan oldingi summa" : undefined} value={r.total.gross} />
        {r.total.social > 0 && <Line minus label="Ijtimoiy soliq" value={r.total.social} />}
        <Line minus label="Boshqa chiqimlar" value={r.other} />
        <Line total label="Sof foyda" value={r.profit} /></dl>
        <p className="muted small-note">Oylik hali berilmagan bo'lsa ham shu oy xarajatiga kiradi.</p></Card>
      <Card title="Oylar bo'yicha"><Bars isMoney height={250} data={r.months.slice(Math.max(0, Math.min(3, r.months.findIndex((m) => m.income || m.expense)))).map((m) => ({ ...m, date: `${m.month}-01` }))} tick={(d) => monthName(d.date).slice(0, 3)} name={(d) => title(d.month)} series={[{ key: 'income', label: 'Tushum', color: '#2E37A4' }, { key: 'expense', label: 'Xarajat', color: '#E04F16' }]} /></Card>
    </div>
    <div className="grid-3">
      <Card title="Tushum qayerdan keldi"><Shares rows={r.sources} names={INCOMES} empty="Bu oyda tushum yo'q" /></Card>
      <Card title="Boshqa chiqimlar"><Shares rows={r.categories} empty="Bu oyda chiqim yo'q" /></Card>
      <Card title="To'lov turlari"><Shares rows={r.methods} names={METHODS} empty="Bu oyda tushum yo'q" /></Card>
    </div>
    <div className="quick links"><Link to="/finance/debts"><span className="stat-icon red"><Truck size={18} aria-hidden /></span><span><b>{money(r.owed)}</b><small>Yetkazib beruvchilarga qarzimiz</small></span></Link><Link to="/finance/pay"><span className="stat-icon purple"><Users size={18} aria-hidden /></span><span><b>{money(Math.max(0, r.total.left))}</b><small>Berilishi kerak oylik</small></span></Link><Link to="/finance/cash"><span className="stat-icon green"><Banknote size={18} aria-hidden /></span><span><b>{money(r.cash)}</b><small>Hozir kassadagi naqd pul</small></span></Link></div>
  </>}</Loaded>
}

// Oylik qatorlari so'z bilan: nimadan qancha chiqqani.
const PARTS = { salary: ['Belgilangan oylik'], share: ['Qabullardan', '%'], shareOrders: ['Tayinlagan ukol va tahlillardan', '%'], perShift: ['Smenalar'], perDose: ['Qilingan ukollar'] }
const partNote = (p) => (p.key === 'salary' ? (p.base < p.rate ? `${p.rate} kundan ${p.base} kuni uchun` : undefined) : PARTS[p.key][1] ? `${money(p.base)} × ${p.rate}%` : `${p.base} × ${money(p.rate)}`)
const Rule = ({ rates }) => {
  const list = [rates.salary > 0 && money(rates.salary), rates.share > 0 && <>Qabuldan {rates.share}%</>, rates.shareOrders > 0 && <>Ukol va tahlildan {rates.shareOrders}%</>, rates.perShift > 0 && <>Smena {money(rates.perShift)}</>, rates.perDose > 0 && <>Ukol {money(rates.perDose)}</>].filter(Boolean)
  return list.length ? <span className="chips-row">{list.map((x, i) => <Badge key={i}>{x}</Badge>)}</span> : <Badge tone="amber">Belgilanmagan</Badge>
}
const PayBadge = ({ r }) => (r.left < 0 ? <Badge tone="red">Ortiqcha berilgan</Badge> : r.net > 0 && r.left === 0 ? <Badge tone="green">Berildi</Badge> : r.paid > 0 ? <Badge tone="blue">Qisman berildi</Badge> : <Badge tone="gray">Berilmagan</Badge>)

function PayLines({ row, taxes, edit }) {
  return <dl className="sheet-lines">
    {row.parts.map((p) => <Line key={p.key} label={PARTS[p.key][0]} note={partNote(p)} value={p.amount} />)}
    {!row.parts.length && <div><dt className="muted">Oylik qoidasi belgilanmagan</dt></div>}
    {row.adjusts.map((x) => <div key={`a${x.id}`}><dt>{x.kind === 'bonus' ? 'Mukofot' : 'Ushlab qolish'}<small>{x.note}</small></dt><dd>{x.kind === 'fine' && '−'}{money(x.amount)}{edit && <button type="button" className="icon-btn small" aria-label="Yozuvni o'chirish" onClick={() => edit(x)}><Trash2 size={14} /></button>}</dd></div>)}
    {row.tax > 0 && <Line minus label={`Daromad solig'i ${taxes.incomeTax}%`} value={row.tax} />}
    <Line total label="Qo'lga tegadi" value={row.net} />
    {row.payments.map((x) => <Line key={`p${x.id}`} minus label={x.note === 'Avans' ? 'Avans' : 'Berildi'} note={<>{stamp(x.createdAt)}, {METHODS[x.method] ?? METHODS.cash}</>} value={x.amount} />)}
    {row.payments.length > 0 && <Line total label={row.left < 0 ? 'Ortiqcha berilgan' : 'Qoldi'} value={Math.abs(row.left)} />}
  </dl>
}

function RatesForm({ row, onClose }) {
  const num = (name, label, hint, more) => ({ name, label, type: 'number', min: 0, value: 0, hint, ...more })
  const see = (v) => money(v || 0)
  const fields = [num('salary', "Belgilangan oylik, so'm", (v) => see(v.salary), { span: 'full' }),
    ...(row.role === 'doctor' ? [num('share', 'Qabuldan foiz, %', "Bemor to'lagan qabul pulidan", { max: 100 }), num('shareOrders', 'Ukol va tahlildan foiz, %', "Doktor tayinlagan ishlarning to'langan pulidan", { max: 100 })] : []),
    ...(['doctor', 'nurse'].includes(row.role) ? [num('perShift', "Har bir ish kuni uchun, so'm", 'Smena jadvali va davomat bo\'yicha'), num('perDose', "Har bir ukol uchun, so'm", "O'zi qilgan ukollar bo'yicha")] : [])]
  return <Modal title={`${row.name}: oylik qoidasi`} onClose={onClose}><p className="question">Keraklisini to'ldiring. Bir nechtasi bo'lsa, qo'shib hisoblanadi.</p><Form fields={fields} initial={row.rates} onCancel={onClose} onSubmit={async (v) => { await send('payroll.rates', { ...row.rates, ...v, userId: row.id }); onClose() }} /></Modal>
}

function Person1({ row, data, onClose }) {
  const { user, settings } = useApp()
  const [form, setForm] = useState('')
  const [print, sheet] = usePrint()
  const back = () => setForm(''), { month, approved } = data, can = writes(user)
  if (form === 'rates') return <RatesForm row={row} onClose={back} />
  if (form === 'pay') return <Modal title={`${row.name}: ${approved ? 'oylik berish' : 'avans berish'}`} onClose={back}><Form submit="Berildi deb yozish" onCancel={back} fields={[{ name: 'amount', label: "Summa, so'm", type: 'number', min: 1, required: true, value: Math.max(0, row.left) || '', hint: (v) => money(v.amount || 0) }, METHOD, { name: 'note', label: 'Izoh', span: 'full' }]}
    onSubmit={async (v) => { await send('payroll.pay', { ...v, userId: row.id, month }); back() }} /></Modal>
  if (form) return <Modal title={`${row.name}: ${form === 'bonus' ? 'mukofot' : 'ushlab qolish'}`} onClose={back}><Form onCancel={back} fields={[{ name: 'amount', label: "Summa, so'm", type: 'number', min: 1, required: true, hint: (v) => money(v.amount || 0) }, { name: 'note', label: 'Sabab', required: true, span: 'full' }]}
    onSubmit={async (v) => { await send('payroll.adjust', { ...v, kind: form, userId: row.id, month }); back() }} /></Modal>
  const slip = () => print(<div><div className="print-head"><b>{settings.clinicName}</b><span>{title(month)}</span></div><h1>Oylik varaqasi</h1><p><b>{row.name}</b>, {ROLES[row.role]}</p><table><tbody>
    {row.parts.map((p) => <tr key={p.key}><td>{PARTS[p.key][0]}</td><td>{partNote(p)}</td><td className="right">{money(p.amount)}</td></tr>)}{row.adjusts.map((x) => <tr key={x.id}><td>{x.kind === 'bonus' ? 'Mukofot' : 'Ushlab qolish'}</td><td>{x.note}</td><td className="right">{x.kind === 'fine' && '−'}{money(x.amount)}</td></tr>)}
    <tr><td>Daromad solig'i</td><td /><td className="right">{money(row.tax)}</td></tr><tr><td><b>Qo'lga tegadi</b></td><td /><td className="right"><b>{money(row.net)}</b></td></tr><tr><td>Berildi</td><td /><td className="right">{money(row.paid)}</td></tr><tr><td>Qoldi</td><td /><td className="right">{money(row.left)}</td></tr></tbody></table><p className="sign">Imzo: ____________________</p></div>)
  return (
    <Modal title={row.name} onClose={onClose}>
      <p className="muted">{ROLES[row.role]}{row.specialty && row.specialty !== ROLES[row.role] && <>, {row.specialty}</>}. {title(month)}</p>
      <PayLines row={row} taxes={data.taxes} edit={can && !approved ? (x) => send('payroll.unadjust', { id: x.id }) : null} />
      <div className="pay-actions">
        {can && (approved ? row.left > 0 : true) && <Button icon={HandCoins} onClick={() => setForm('pay')}>{approved ? 'Oylikni berish' : 'Avans berish'}</Button>}
        {can && !approved && <><Button kind="light" icon={Plus} onClick={() => setForm('bonus')}>Mukofot</Button><Button kind="light" icon={Minus} onClick={() => setForm('fine')}>Ushlab qolish</Button></>}
        {user.role === 'ceo' && <Button kind="light" icon={Percent} onClick={() => setForm('rates')}>Oylik qoidasi</Button>}
        {!EMBEDDED && <Button kind="light" icon={Printer} onClick={slip}>Chop etish</Button>}
      </div>{sheet}
    </Modal>
  )
}

function TaxForm({ taxes, onClose }) {
  return <Modal title="Soliq foizlari" onClose={onClose}><p className="question">O'zbekistonda daromad solig'i ham, ijtimoiy soliq ham odatda 12%. Klinikangizda boshqacha bo'lsa, shu yerda o'zgartiring.</p><Form initial={taxes} onCancel={onClose} fields={[{ name: 'incomeTax', label: "Daromad solig'i, %", type: 'number', min: 0, max: 50, required: true, hint: 'Xodim oyligidan ushlanadi' }, { name: 'socialTax', label: 'Ijtimoiy soliq, %', type: 'number', min: 0, max: 50, required: true, hint: "Klinika ustiga to'laydi" }]}
    onSubmit={async (v) => { await send('finance.taxes', v); onClose() }} /></Modal>
}

function Payroll({ month }) {
  const { user, settings } = useApp()
  const state = useData('payroll.list', { month })
  const [open, setOpen] = useState(null), [tax, setTax] = useState(false)
  const [ask, dialog] = useConfirm(), [print, sheet] = usePrint()
  const ceo = user.role === 'ceo', phone = usePhone()
  return <Loaded state={state}>{(data) => {
    const { rows, total, approved } = data, row = rows.find((r) => r.id === open)
    const paper = () => print(<><div className="print-head"><b>{settings.clinicName}</b><span>{title(month)}</span></div><h1>Oylik vedomosti</h1><table><thead><tr><th>Xodim</th><th>Hisoblandi</th><th>Soliq</th><th>Qo'lga tegadi</th><th>Berildi</th><th>Qoldi</th><th>Imzo</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{money(r.gross)}</td><td>{money(r.tax)}</td><td>{money(r.net)}</td><td>{money(r.paid)}</td><td>{money(r.left)}</td><td /></tr>)}<tr><td><b>Jami</b></td><td>{money(total.gross)}</td><td>{money(total.tax)}</td><td>{money(total.net)}</td><td>{money(total.paid)}</td><td>{money(total.left)}</td><td /></tr></tbody></table></>)
    return <>{dialog}
      <div className="stats"><Stat icon={Wallet} tone="purple" label="Hisoblandi" value={money(total.gross)} /><Stat icon={HandCoins} tone="blue" label="Qo'lga tegadi" value={money(total.net)} /><Stat icon={Check} tone="green" label="Berildi" value={money(total.paid)} /><Stat icon={CircleAlert} tone="orange" label="Qoldi" value={money(total.left)} /></div>
      <section className={`card month-state${approved ? ' ok' : ''}`}><span className={`stat-icon ${approved ? 'green' : 'orange'}`}>{approved ? <LockKeyhole size={18} aria-hidden /> : <RotateCcw size={18} aria-hidden />}</span>
        <div><b>{approved ? 'Oy tasdiqlangan' : 'Oy hali ochiq'}</b><small>{approved ? <>{data.approvedBy}, {stamp(data.approvedAt)}. Endi oylik berish mumkin</> : data.closable ? "Raqamlarni tekshiring. CEO tasdiqlagach, oylik beriladi" : "Summalar har kuni o'zi yangilanadi. Hozircha faqat avans beriladi"}</small></div>
        <div className="actions">{ceo && data.closable && <Button icon={Check} onClick={() => ask(`${title(month)}: oyliklar tasdiqlansinmi?`, 'Tasdiqlash', () => send('payroll.approve', { month }))}>Tasdiqlash</Button>}<Kebab text="Yana" items={[ceo && approved && ['Oyni qayta ochish', () => ask("Oy qayta ochilsa, oyliklar yangi raqamlar bilan boshqatdan hisoblanadi. Davom etilsinmi?", 'Qayta ochish', () => send('payroll.reopen', { month }))], ceo && ['Soliq foizlari', () => setTax(true)], !EMBEDDED && ['Vedomostni chop etish', paper]]} /></div></section>
      {phone ? <ul className="card pay-list">{rows.map((r) => <li key={r.id}><button type="button" onClick={() => setOpen(r.id)}><Person name={r.name} sub={ROLES[r.role]} /><span><b>{money(r.net)}</b><PayBadge r={r} /></span><ChevronRight size={18} aria-hidden /></button></li>)}</ul> : <Card><Table head={['Xodim', 'Oylik qoidasi', { right: 'Hisoblandi' }, { right: "Qo'lga tegadi" }, { right: 'Qoldi' }, 'Holat', '']}>{rows.map((r) => <tr key={r.id} className="click" onClick={() => setOpen(r.id)}><td><Person name={r.name} sub={ROLES[r.role]} /></td><td><Rule rates={r.rates} /></td><td className="right nowrap">{money(r.gross)}</td><td className="right nowrap"><b>{money(r.net)}</b></td><td className="right nowrap">{money(r.left)}</td><td><PayBadge r={r} /></td><td className="right"><Button small kind="light" onClick={() => setOpen(r.id)}>Ochish</Button></td></tr>)}</Table></Card>}
      {row && <Person1 row={row} data={data} onClose={() => setOpen(null)} />}{tax && <TaxForm taxes={data.taxes} onClose={() => setTax(false)} />}{sheet}</>
  }}</Loaded>
}

export function ExpenseForm({ onClose }) {
  return <Modal title="Chiqim yozish" onClose={onClose}><Form onCancel={onClose} fields={[{ name: 'category', label: 'Nimaga?', type: 'select', value: 'Kommunal', options: Object.entries(EXPENSES) }, METHOD, { name: 'amount', label: "Summa, so'm", type: 'number', min: 1, required: true, span: 'full', hint: (v) => money(v.amount || 0) }, { name: 'note', label: 'Izoh', span: 'full' }]}
    onSubmit={async (v) => { await send('expenses.create', v); onClose() }} /></Modal>
}

export function ExpenseTable({ range }) {
  const { user } = useApp()
  const list = useData('expenses.list', range), [ask, dialog] = useConfirm()
  const Rows = ({ rows }) => {
    const [shown, pager] = usePages(rows)
    return <><Table head={['Sana', 'Turi', 'Izoh', "To'lov turi", 'Kim yozgan', { right: 'Summa' }, '']}>{shown.map((x) => <tr key={x.id}><td className="nowrap">{stamp(x.createdAt)}</td><td><b>{x.category}</b></td><td>{[x.person, x.note].filter(Boolean).join(', ') || '-'}</td><td>{METHODS[x.method]}</td><td>{x.author}</td><td className="right nowrap">{money(x.amount)}</td><td className="right">{writes(user) && <Kebab items={[["O'chirish", () => ask(`${x.category}, ${money(x.amount)}: chiqim o'chirilsinmi?`, "Ha, o'chirilsin", () => send('expenses.remove', { id: x.id })), true]]} />}</td></tr>)}</Table>{pager}</>
  }
  return <>{dialog}<Loaded state={list} empty="Bu oraliqda chiqim yo'q">{(rows) => <Rows rows={rows} />}</Loaded></>
}

function Spending({ month }) {
  const { user } = useApp()
  const [adding, setAdding] = useState(false)
  return <><Card title="Chiqimlar" action={writes(user) && <Button small icon={Plus} onClick={() => setAdding(true)}>Chiqim yozish</Button>}><ExpenseTable range={{ from: `${month}-01`, to: addDays(`${shift(month, 1)}-01`, -1) }} /></Card>{adding && <ExpenseForm onClose={() => setAdding(false)} />}</>
}

function Debts() {
  const { user } = useApp()
  const state = useData('finance.debts'), [pay, setPay] = useState(null), [ask, dialog] = useConfirm()
  return <Loaded state={state}>{({ patients, bills }) => <>{dialog}
    <div className="stats two"><Stat icon={ArrowDownLeft} tone="orange" label="Bemorlar bizga qarz" value={money(patients.reduce((n, p) => n + p.debt, 0))} /><Stat icon={Truck} tone="red" label="Biz yetkazib beruvchilarga qarzmiz" value={money(bills.reduce((n, b) => n + b.left, 0))} /></div>
    <Card title="Qarzdor bemorlar">{patients.length ? <Table head={['Bemor', 'Telefon', 'Qachondan', 'Hisoblar', { right: 'Qarzi' }]}>{patients.map((p) => <tr key={p.id}><td><Link to={`/patients/${p.id}/invoices`}><Person name={p.name} /></Link></td><td className="nowrap"><a href={`tel:${p.phone.replace(/[^+\d]/g, '')}`}>{p.phone}</a></td><td className="nowrap">{fullDay(p.since)}</td><td>{p.count}</td><td className="right nowrap"><b>{money(p.debt)}</b></td></tr>)}</Table> : <Empty>Qarzdor bemor yo'q</Empty>}</Card>
    <Card title="Yetkazib beruvchilar">{bills.length ? <Table head={['Kimga', 'Qachon kelgan', { right: 'Summa' }, { right: "To'langan" }, { right: 'Qoldi' }, '']}>{bills.map((b) => <tr key={b.id}><td><b>{b.supplier}</b>{b.note && <small className="muted block">{b.note}</small>}</td><td className="nowrap">{fullDay(b.createdAt)}</td><td className="right nowrap">{money(b.amount)}</td><td className="right nowrap">{money(b.paid)}</td><td className="right nowrap"><b>{money(b.left)}</b></td><td className="right">{writes(user) && <div className="actions"><Button small onClick={() => setPay(b)}>To'lash</Button>{!b.paid && <Kebab items={[['Bekor qilish', () => ask(`${b.supplier}, ${money(b.amount)}: qarz bekor qilinsinmi?`, 'Ha, bekor qilinsin', () => send('bills.cancel', { id: b.id })), true]]} />}</div>}</td></tr>)}</Table> : <Empty>Yetkazib beruvchilarga qarz yo'q</Empty>}
      <p className="muted small-note">Omborga narxi bilan kirim yozilsa, puli shu yerda qarz bo'lib chiqadi.</p></Card>
    {pay && <Modal title={`${pay.supplier}: to'lash`} onClose={() => setPay(null)}><Form submit="To'landi deb yozish" onCancel={() => setPay(null)} fields={[{ name: 'amount', label: "Summa, so'm", type: 'number', min: 1, max: pay.left, required: true, value: pay.left, hint: (v) => money(v.amount || 0) }, { ...METHOD, value: 'transfer' }]} onSubmit={async (v) => { await send('bills.pay', { ...v, id: pay.id }); setPay(null) }} /></Modal>}
  </>}</Loaded>
}

// Kun oxirida kassir pulni sanaydi: tizimdagi va qo'ldagi pul solishtiriladi.
export function CashDrawer() {
  const { user } = useApp()
  const state = useData('cash.state', {}, 15e3), [open, setOpen] = useState(false)
  return <Loaded state={state}>{(c) => <>
    <Card title="Kassadagi naqd pul" action={['cashier', 'accountant', 'ceo'].includes(user.role) && <Button small icon={HandCoins} onClick={() => setOpen(true)}>Kassani topshirish</Button>}>
      <dl className="sheet-lines">{!c.first && <Line label="Oldingi topshirishdan qolgan" note={stamp(c.since)} value={c.start} />}<Line label="Naqd tushum" value={c.income} /><Line minus label="Naqd chiqim" value={c.out} /><Line total label="Kassada bo'lishi kerak" value={c.expected} /></dl></Card>
    <Card title="Topshirishlar tarixi">{c.counts.length ? <Table head={['Vaqt', 'Kim', { right: "Bo'lishi kerak edi" }, { right: 'Sanaldi' }, { right: 'Topshirildi' }, 'Farq', 'Izoh']}>{c.counts.map((x) => <tr key={x.id}><td className="nowrap">{stamp(x.createdAt)}</td><td>{x.author}</td><td className="right nowrap">{money(x.expected)}</td><td className="right nowrap">{money(x.counted)}</td><td className="right nowrap">{money(x.handed)}</td><td>{x.diff ? <Badge tone="red">{x.diff > 0 ? '+' : ''}{money(x.diff)}</Badge> : <Badge tone="green">Farq yo'q</Badge>}</td><td>{x.note || '-'}</td></tr>)}</Table> : <Empty>Kassa hali topshirilmagan</Empty>}</Card>
    {open && <Modal title="Kassani topshirish" onClose={() => setOpen(false)}><p className="question">Kassadagi pulni sanang va yozing. Tizim farqini o'zi hisoblaydi.</p>
      <Form submit="Topshirish" onCancel={() => setOpen(false)} fields={[{ name: 'counted', label: "Sanalgan pul, so'm", type: 'number', min: 0, required: true, hint: (v) => (v.counted === '' ? '' : money(v.counted)) }, { name: 'handed', label: "Shundan topshiriladi, so'm", type: 'number', min: 0, required: true, hint: (v) => (v.counted === '' || v.handed === '' ? 'Qolgani ertaga mayda pulga qoladi' : `Kassada qoladi: ${money(v.counted - v.handed)}`) },
        { name: 'note', label: 'Farq sababi', span: 'full', required: true, show: (v) => !c.first && v.counted !== '' && Number(v.counted) !== c.expected }]} onSubmit={async (v) => { await send('cash.count', v); setOpen(false) }}>
        {(v) => !c.first && v.counted !== '' && <p className={`form-note${Number(v.counted) === c.expected ? ' ok' : ''}`}>{Number(v.counted) === c.expected ? "Hammasi to'g'ri" : `Farq: ${money(v.counted - c.expected)}. Bo'lishi kerak: ${money(c.expected)}`}</p>}</Form></Modal>}
  </>}</Loaded>
}

const TABS = { overview: ['Umumiy', Overview, true, 'Moliya hisoboti'], pay: ['Oyliklar', Payroll, true], expenses: ['Chiqimlar', Spending, true], debts: ['Qarzlar', Debts], cash: ['Kassa', CashDrawer, false, 'Kassa nazorati'] }
export default function Finance() {
  const { tab } = useParams(), go = useNavigate()
  const [month, setMonth] = useState(today().slice(0, 7))
  const current = Object.hasOwn(TABS, tab ?? '') ? tab : 'overview', [label, Section, monthly, title = label] = TABS[current]
  return <><PageHead title={title}>{monthly && <MonthPicker value={month} onChange={setMonth} />}</PageHead>
    <Tabs sub value={current} onChange={(k) => go(k === 'overview' ? '/finance' : `/finance/${k}`)} options={Object.entries(TABS).map(([k, [label]]) => [k, label])} /><Section month={month} /></>
}

// Har bir xodim faqat o'zinikini ko'radi.
export function MyPay() {
  const [month, setMonth] = useState(today().slice(0, 7))
  const state = useData('payroll.mine', { month })
  return <><PageHead title="Mening oyligim"><MonthPicker value={month} onChange={setMonth} /></PageHead>
    <Loaded state={state}>{(d) => (d.row ? <div className="my-pay"><section className="card pay-hero"><small>{d.approved ? "Qo'lga tegadi" : "Hozirgacha hisoblandi"}</small><strong>{money(d.row.net)}</strong><PayBadge r={d.row} />{!d.approved && <p className="muted">Oy tugaguncha summa o'zgarib boradi</p>}</section><Card title="Qanday hisoblandi"><PayLines row={d.row} taxes={d.taxes} /></Card></div> : <Card><Empty>Bu oyda siz uchun oylik hisoblanmagan</Empty></Card>)}</Loaded></>
}
