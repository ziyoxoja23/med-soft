import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Plus, Printer, Search, Undo2, Wallet } from 'lucide-react'
import { METHODS } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { EMBEDDED, send, useData } from '../lib/client.js'
import { fullDay, money, stamp } from '../lib/format.js'
import { Button, Card, Empty, Kebab, Loaded, PageHead, Person, Table, Tabs, useApp, useConfirm, usePages, usePrint, useTitle } from '../ui.jsx'
import { DateRange, InvoiceBadge, InvoiceForm, PaymentForm } from './shared.jsx'

export const invoiceNo = (id) => `HS-${String(id).padStart(5, '0')}`

export function InvoiceRows({ rows, reset }) {
  const { user } = useApp()
  const [shown, pager] = usePages(rows, reset)
  const [pay, setPay] = useState(null)
  const [ask, dialog] = useConfirm()
  const go = useNavigate()
  const cashier = user.role === 'cashier'
  const cancel = (i) => ask(`${i.patient}: ${money(i.total)} hisob bekor qilinsinmi?`, 'Ha, bekor qilinsin', () => send('invoices.void', { id: i.id }))
  return (
    <>{dialog}<Card><Table head={['Hisob', 'Bemor', 'Xizmat', 'Sana', { right: 'Summa' }, { right: 'Qoldi' }, 'Holat', '']}>{shown.map((i) => (
      <tr key={i.id}><td><Link className="ref" to={`/invoices/${i.id}`}>{invoiceNo(i.id)}</Link></td><td><Link to={`/patients/${i.patientId}/invoices`}><Person name={i.patient} sub={i.cardNo} /></Link></td><td>{i.items.map((x) => `${x.name} × ${x.qty}`).join(', ')}</td><td className="nowrap">{fullDay(i.createdAt)}</td>
        <td className="right nowrap">{money(i.total)}</td><td className="right nowrap">{i.status === 'void' ? '-' : money(i.total - i.paid)}</td><td><InvoiceBadge invoice={i} /></td>
        <td className="right"><div className="actions">{cashier && ['unpaid', 'partial'].includes(i.status) && <Button small onClick={() => setPay({ invoice: i })}>To'lov</Button>}
          <Kebab items={[['Hisobni ochish', () => go(`/invoices/${i.id}`)], cashier && i.paid > 0 && ['Pulni qaytarish', () => setPay({ invoice: i, refund: true })], cashier && i.status === 'unpaid' && ['Bekor qilish', () => cancel(i), true]]} /></div></td></tr>))}</Table></Card>{pager}
      {pay && <PaymentForm {...pay} onClose={() => setPay(null)} onPaid={() => go(`/invoices/${pay.invoice.id}`)} />}</>
  )
}

export function InvoiceTable({ params, empty, q = '' }) {
  const list = useData('invoices.list', params)
  return <Loaded state={list}>{(rows) => { const found = rows.filter((i) => !q || `${i.patient} ${i.cardNo} ${invoiceNo(i.id)}`.toLowerCase().includes(q.toLowerCase())); return found.length ? <InvoiceRows rows={found} reset={q + JSON.stringify(params)} /> : <Card><Empty>{q ? 'Hisob topilmadi' : empty}</Empty></Card> }}</Loaded>
}

export default function Invoices() {
  const { user } = useApp()
  const [tab, setTab] = useState('open')
  const [q, setQ] = useState('')
  const [range, setRange] = useState({ from: addDays(today(), -29), to: today() })
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHead title="Hisoblar">{['cashier', 'reception', 'admin'].includes(user.role) && <Button icon={Plus} onClick={() => setAdding(true)}>Yangi hisob</Button>}</PageHead>
      <Tabs value={tab} onChange={setTab} options={[['open', "To'lov kutilmoqda"], ['all', 'Barcha hisoblar']]} />
      <div className="toolbar"><div className="search"><Search size={15} aria-hidden /><input aria-label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish" /></div>{tab === 'all' && <DateRange value={range} onChange={setRange} />}</div>
      <InvoiceTable q={q} params={tab === 'open' ? { status: 'open' } : range} empty={tab === 'open' ? "To'lanmagan hisob yo'q" : 'Bu davrda hisob ochilmagan'} />
      {adding && <InvoiceForm onClose={() => setAdding(false)} />}
    </>
  )
}

export function Invoice() {
  const { id } = useParams()
  const { user, settings } = useApp()
  const state = useData('invoices.get', { id: Number(id) })
  useTitle('Hisob')
  const [pay, setPay] = useState(null)
  const [print, sheet] = usePrint()
  const go = useNavigate()
  const cashier = user.role === 'cashier'
  return (
    <Loaded state={state}>{(i) => {
      const last = i.payments.at(-1), rest = i.total - i.paid
      const items = <table><thead><tr><th>#</th><th>Xizmat</th><th className="right">Narxi</th><th className="right">Soni</th><th className="right">Summa</th></tr></thead><tbody>{i.items.map((x, n) => <tr key={n}><td>{n + 1}</td><td>{x.name}</td><td className="right nowrap">{money(x.price)}</td><td className="right">{x.qty}</td><td className="right nowrap">{money(x.price * x.qty)}</td></tr>)}</tbody></table>
      const receipt = () => print(<div className="receipt"><h1>{last ? `To'lov cheki № ${last.id}` : 'Hisob'}</h1><p>{invoiceNo(i.id)}, {stamp(last?.createdAt ?? i.createdAt)}</p><p>Bemor: {i.patient} ({i.cardNo})</p>{items}<p>Jami: <b>{money(i.total)}</b></p>{i.payments.map((p) => <p key={p.id}>{stamp(p.createdAt)}, {METHODS[p.method]}: <b>{money(p.amount)}</b></p>)}<p>To'langan: <b>{money(i.paid)}</b></p>{last && <p>Kassir: {last.cashier}</p>}</div>)
      return (
        <div className="invoice-page"><button type="button" className="back" onClick={() => go('/invoices')}><ChevronLeft size={16} aria-hidden /> Hisoblar</button>
          <section className="card invoice">
            <header><span className="logo"><img src="./favicon.svg" alt="" width="26" height="26" />{settings.clinicName}</span><InvoiceBadge invoice={i} /></header>
            <div className="parties"><div><h2>Hisob tafsiloti</h2><p>Hisob raqami: <b>{invoiceNo(i.id)}</b></p><p>Ochilgan: <b>{stamp(i.createdAt)}</b></p><p>Kim ochgan: <b>{i.author}</b></p>{i.doctor && <p>Doktor: <b>{i.doctor}</b></p>}</div>
              <div><h2>Klinika</h2><b>{settings.clinicName}</b><p>{settings.address}</p><p>{settings.phone}</p></div>
              <div><h2>Bemor</h2><Link to={`/patients/${i.patientId}`}><b>{i.patient}</b></Link><p>{i.cardNo}</p><p>{i.phone}</p></div></div>
            <h2>Xizmatlar</h2><div className="boxed">{items}</div>
            <div className="totals"><div><h2>To'lovlar</h2>{i.payments.length ? i.payments.map((p) => <p key={p.id}>{stamp(p.createdAt)}, {METHODS[p.method]}, {p.cashier}: <b className={p.amount < 0 ? 'neg' : ''}>{money(p.amount)}</b>{p.note && ` (${p.note})`}</p>) : <p>Hali to'lov qilinmagan</p>}</div>
              <dl><div><dt>Summa</dt><dd>{money(i.total)}</dd></div><div><dt>To'langan</dt><dd>{money(i.paid)}</dd></div><div className="total"><dt>{rest < 0 ? 'Qaytarilsin' : 'Qoldi'}</dt><dd>{i.status === 'void' ? money(0) : money(Math.abs(rest))}</dd></div></dl></div>
            <footer>{!EMBEDDED && <Button kind="dark" small icon={Printer} onClick={receipt}>Chop etish</Button>}{cashier && i.paid > 0 && <Button kind="light" small icon={Undo2} onClick={() => setPay({ invoice: i, refund: true })}>Pulni qaytarish</Button>}{cashier && ['unpaid', 'partial'].includes(i.status) && <Button small icon={Wallet} onClick={() => setPay({ invoice: i })}>To'lov qabul qilish</Button>}</footer>
          </section>
          {pay && <PaymentForm {...pay} onClose={() => setPay(null)} />}{sheet}</div>
      )
    }}</Loaded>
  )
}
