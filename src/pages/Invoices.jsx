import { useState } from 'react'
import { Plus, Printer } from 'lucide-react'
import { METHODS } from '../../core/schema.js'
import { addDays, today } from '../../core/time.js'
import { send, useData } from '../lib/client.js'
import { day, money, stamp } from '../lib/format.js'
import { Button, Card, Loaded, PageHead, Person, Table, Tabs, useApp, usePrint } from '../ui.jsx'
import { DateRange, InvoiceBadge, InvoiceForm, PaymentForm } from './shared.jsx'

export function InvoiceTable({ params, empty, limit }) {
  const { user } = useApp()
  const list = useData('invoices.list', params)
  const [pay, setPay] = useState(null)
  const [error, setError] = useState('')
  const [print, sheet] = usePrint()
  const cashier = user.role === 'cashier'
  const receipt = (invoice, p) => print(<div className="receipt"><h1>{p.amount < 0 ? 'Pul qaytarish cheki' : "To'lov cheki"} № {p.id}</h1><p>{stamp(p.createdAt)}</p><p>Bemor: {invoice.patient} ({invoice.cardNo})</p>
    <table><tbody>{invoice.items.map((i, n) => <tr key={n}><td>{i.name} × {i.qty}</td><td>{money(i.price * i.qty)}</td></tr>)}<tr><td>Hisob jami</td><td>{money(invoice.total)}</td></tr><tr><th>{METHODS[p.method]}</th><th>{money(p.amount)}</th></tr></tbody></table><p>Kassir: {user.name}</p></div>)
  const cancel = async (i) => { setError(''); if (confirm(`${i.patient}: ${money(i.total)} hisob bekor qilinsinmi?`)) try { await send('invoices.void', { id: i.id }) } catch (e) { setError(e.message) } }
  return (
    <>{error && <p className="form-error" role="alert">{error}</p>}
      <Loaded state={list} empty={empty}>{(rows) => (
        <Table head={['Bemor', 'Xizmat', 'Sana', { right: 'Summa' }, { right: 'Qoldi' }, 'Holat', ...(cashier ? [''] : [])]}>{rows.slice(0, limit).map((i) => (
          <tr key={i.id}><td><a href={`#/patients/${i.patientId}/invoices`}><Person name={i.patient} sub={i.cardNo} /></a></td><td>{i.items.map((x) => `${x.name} × ${x.qty}`).join(', ')}</td><td className="nowrap">{day(i.createdAt)}</td><td className="right nowrap">{money(i.total)}</td><td className="right nowrap">{i.status === 'void' ? '-' : money(i.total - i.paid)}</td><td><InvoiceBadge invoice={i} /></td>
            {cashier && <td className="right"><div className="actions">
              {['unpaid', 'partial'].includes(i.status) && <Button small onClick={() => setPay({ invoice: i })}>To'lov</Button>}
              {i.paid > 0 && <Button small kind="light" onClick={() => setPay({ invoice: i, refund: true })}>Qaytarish</Button>}
              {i.status === 'unpaid' && <Button small kind="light" onClick={() => cancel(i)}>Bekor qilish</Button>}</div></td>}</tr>))}</Table>)}</Loaded>
      {pay && !pay.done && <PaymentForm {...pay} onClose={() => setPay((x) => (x?.done ? x : null))} onPaid={(p) => setPay({ ...pay, done: p })} />}
      {pay?.done && <div className="paid-bar" role="status"><span>{pay.refund ? 'Qaytarildi' : 'Qabul qilindi'}: <b>{money(Math.abs(pay.done.amount))}</b>, {pay.invoice.patient}</span><Button small kind="light" icon={Printer} onClick={() => receipt(pay.invoice, pay.done)}>Chek chiqarish</Button><button type="button" className="link" onClick={() => setPay(null)}>Yopish</button></div>}
      {sheet}</>
  )
}

export default function Invoices() {
  const { user } = useApp()
  const [tab, setTab] = useState('open')
  const [range, setRange] = useState({ from: addDays(today(), -29), to: today() })
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHead title="Hisoblar">{['cashier', 'reception', 'admin'].includes(user.role) && <Button icon={Plus} onClick={() => setAdding(true)}>Yangi hisob</Button>}</PageHead>
      <div className="toolbar"><Tabs value={tab} onChange={setTab} options={[['open', "To'lov kutilmoqda"], ['all', 'Barchasi']]} />{tab === 'all' && <DateRange value={range} onChange={setRange} />}</div>
      <Card><InvoiceTable params={tab === 'open' ? { status: 'open' } : range} empty={tab === 'open' ? "To'lanmagan hisob yo'q" : 'Bu oraliqda hisob ochilmagan'} /></Card>
      {adding && <InvoiceForm onClose={() => setAdding(false)} />}
    </>
  )
}
